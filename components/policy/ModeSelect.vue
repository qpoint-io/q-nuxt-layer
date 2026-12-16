<template>
  <div
    class="_mode-select inline-flex items-center whitespace-nowrap"
    :class="[s.bar, s.gap, bordered ? ['rounded-8 border border-stroke bg-surface', s.pad] : '', disabled ? 'opacity-50' : '']"
    role="group"
    :aria-label="label"
  >
    <span class="_switch inline-flex rounded-full" :title="switchTitle">
      <UxToggle :size="s.toggle" :disabled="disabled">
        <input type="checkbox" role="switch" class="peer sr-only" :checked="on" :disabled="disabled" :aria-label="label" @change="flip" />
      </UxToggle>
    </span>

    <div
      v-if="on || inactive !== 'hidden'"
      class="flex items-stretch self-stretch"
      :class="selection === 'underline' ? s.gap : 'gap-0.5'"
      role="radiogroup"
      aria-label="Mode"
      :aria-disabled="!on || disabled"
    >
      <button
        v-for="(m, i) in modes"
        :key="m.value"
        ref="buttons"
        type="button"
        role="radio"
        :aria-checked="m.value === modelValue"
        :tabindex="m.value === modelValue ? 0 : -1"
        :disabled="!on || disabled"
        class="relative inline-flex items-center font-med transition-colors"
        :class="[s.mode, look(m)]"
        @click="set(m.value)"
        @keydown.right.prevent="step(i, 1)"
        @keydown.down.prevent="step(i, 1)"
        @keydown.left.prevent="step(i, -1)"
        @keydown.up.prevent="step(i, -1)"
      >
        <UxIcon :id="m.value" class="shrink-0" :class="s.icon" />
        {{ m.label }}
        <span
          v-if="selection === 'underline' && m.value === modelValue"
          class="absolute inset-x-0 bottom-0 h-0.5 rounded-full"
          :class="m.value === 'enforce' ? 'bg-content' : 'bg-primary'"
          aria-hidden="true"
        />
      </button>
    </div>
  </div>
</template>

<!-- A policy's mode in one line: a switch for on/off and, beside it, what the
     policy does while it is on, Observe or Enforce (design c185, Mark 2026-12-16).
     The value stays one of off | observe | enforce (design c118); this is only a
     different way to show and set it.
       <PolicyModeSelect v-model="mode" :label="policy.name" />
       <PolicyModeSelect v-model="mode" inactive="hidden" selection="underline" />
     Switching on brings back the mode the policy had before it was switched off,
     or `defaultMode` when there was none. Controlled: if the parent keeps the old
     value (a change that needs a reason first), the switch goes back with it.
     Observe is tinted and Enforce is ink, as in PolicyTag's status segment. -->

<script setup>
import { computed, nextTick, ref, watch } from 'vue'

const props = defineProps({
  /** 'off' | 'observe' | 'enforce' */
  modelValue: { type: String, default: 'off' },
  /** the two modes while the policy is off: 'disabled' (greyed out) | 'hidden' */
  inactive: { type: String, default: 'disabled' },
  /** how the selected mode is marked: 'pill' | 'underline' */
  selection: { type: String, default: 'pill' },
  /** 'small' (table rows) | 'medium' */
  size: { type: String, default: 'medium' },
  /** the rounded border around the whole control */
  bordered: { type: Boolean, default: true },
  /** the mode switching on brings when the policy had none before */
  defaultMode: { type: String, default: 'observe' },
  /** false when Qpoint can't enforce the policy: Observe is the only mode */
  enforceable: { type: Boolean, default: true },
  disabled: { type: Boolean, default: false },
  /** the switch's own tooltip ("Turn on: Observe"); off when the page shows its own */
  tips: { type: Boolean, default: true },
  /** names the control for a screen reader: the policy's name */
  label: { type: String, default: 'Policy' },
})
const emit = defineEmits(['update:modelValue'])

const LABEL = { observe: 'Observe', enforce: 'Enforce' }
const modes = computed(() => (props.enforceable ? ['observe', 'enforce'] : ['observe']).map((value) => ({ value, label: LABEL[value] })))
const on = computed(() => props.modelValue !== 'off')

// the mode to come back to
const last = ref('')
watch(() => props.modelValue, (m) => { if (m !== 'off') last.value = m }, { immediate: true })
const resume = computed(() => {
  const m = last.value || props.defaultMode
  return modes.value.some((x) => x.value === m) ? m : 'observe'
})
const switchTitle = computed(() => (props.disabled || !props.tips ? undefined : on.value ? 'Turn off' : `Turn on: ${LABEL[resume.value]}`))
// a page's own hint needs to know what the switch would bring
defineExpose({ resume })

const set = (m) => { if (m !== props.modelValue) emit('update:modelValue', m) }
const flip = async (e) => {
  const input = e.target
  set(on.value ? 'off' : resume.value)
  // the browser has already flipped the box; follow the value the parent kept
  await nextTick()
  input.checked = on.value
}

// the arrow keys move between the modes, as in any radio group
const buttons = ref([])
const step = async (i, d) => {
  const n = (i + d + modes.value.length) % modes.value.length
  set(modes.value[n].value)
  await nextTick()
  buttons.value.find((b) => b.getAttribute('aria-checked') === 'true')?.focus()
}

const look = (m) => {
  if (!on.value) return 'text-content-subtle opacity-70'
  if (m.value !== props.modelValue) return 'text-content-muted hover:text-content'
  if (props.selection === 'underline') return m.value === 'enforce' ? 'text-content' : 'text-primary'
  return m.value === 'enforce' ? 'bg-content text-surface' : 'bg-primary/10 text-primary'
}

const SIZES = {
  small: { bar: 'h-7', pad: 'px-1.5', gap: 'gap-2', toggle: 'micro', icon: 'h-3 w-3', pill: 'my-1 gap-1 rounded-6 px-1.5 text-12', line: 'gap-1 text-12' },
  medium: { bar: 'h-9', pad: 'px-2', gap: 'gap-3', toggle: 'tiny', icon: 'h-3.5 w-3.5', pill: 'my-1 gap-1.5 rounded-6 px-2.5 text-13', line: 'gap-1.5 text-13' },
}
const s = computed(() => {
  const z = SIZES[props.size] || SIZES.medium
  return { ...z, mode: props.selection === 'underline' ? z.line : z.pill }
})
</script>

<style scoped>
/* the switch's input is visually hidden, so its ring is drawn around the switch */
._switch:has(:focus-visible),
._mode-select button:focus-visible {
  outline: 2px solid rgb(var(--qp-primary));
  outline-offset: 2px;
}
</style>
