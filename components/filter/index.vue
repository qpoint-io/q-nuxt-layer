<template>
  <!-- Embed mode: not redesigned yet — delegates to the Phase-1 embed variant -->
  <FilterOldEmbed
    v-if="embed"
    ref="embedRef"
    :filters="filters.filter(f => f.key).map(f => ({ key: f.key, operator: f.operator, val: f.val ?? '' }))"
    :availableKeyDefs="availableKeyDefs"
    :valSuggestions="valSuggestions"
    :filterKeyDefs="filterKeyDefs"
    @update:filters="onEmbedFiltersUpdate"
    @requestKeySuggestions="onRequestKeySuggestions"
    @requestValSuggestions="onRequestValSuggestions"
  />

  <!-- Filter -->
  <template v-else>
    <!-- Stuck sentinel: CSS has no cross-browser "is stuck" state, so a 1px marker
         is left at the bar's rest position and watched by an IntersectionObserver.
         Absolute with no offsets = static position (where the bar sits at rest),
         out of flow so it adds no width or flex gap, and — unlike anything inside
         the sticky box — it stays put when the bar pins. -->
    <div ref="stuckSentinel" class="absolute h-px w-px pointer-events-none" aria-hidden="true" />
    <!-- The component owns pinning: it is sticky itself, so every consumer
         gets the pinned bar for free. It needs a tall ancestor to detach
         within (a layout band, the page root) — a title-row slot is not
         tall enough. h-0 keeps it out of flow vertically so the bar can sit
         on a title row without pushing content. At rest the backing is
         transparent; once pinned it takes the page canvas tone so it reads
         opaque over scrolled content, and `_stuck` is exposed as a class
         hook (plus `stuck` emit) for consumers that want their own chrome. -->
    <!-- Disabled (the filter doesn't apply here) renders nothing: v-show drops
         the bar's padding box too. The state stays a prop in case a
         not-applicable treatment comes back. -->
    <div
      v-show="!disabled"
      ref="barRef"
      class="inline-block sticky z-40 h-0 rounded-8 px-3 py-3 transition-colors"
      :class="[filterStuck ? '_stuck bg-surface-sunken' : '', bandCompactNow ? '_compact' : '']"
      :style="{ top: `${stickyTop}px` }"
    >
      <!-- Disabled: intentionally empty -->
      <template v-if="disabled" />

      <!-- Empty state — only when there is nothing permanent to show: with a
           timeframe the table renders around the always-present `when:` pill. -->
      <div
        v-else-if="!ruleMode && filters.length === 0 && !hasTimeframe"
        role="button" tabindex="0"
        class="inline-flex items-center gap-3 rounded-[8px] rounded-bl-full rounded-tl-full border-2 border-blue bg-blue/10 cursor-pointer hover:bg-surface transition-colors"
        @click="startAdd" @keydown.enter.prevent="startAdd" @keydown.space.prevent="startAdd"
      >
        <div class="bg-surface w-8 h-8 -ml-[2px] -mt-[2px] -mb-[2px] rounded-full border-2 border-blue flex items-center justify-center text-blue shrink-0">
          <UxIcon id="plus" class="w-3.5" />
        </div>
        <div class="text-14 font-bold">Add Filter</div>
        <FilterEndcapPlaceholder />
      </div>

      <!-- Populated bar: a table — ADD sits outside it; inside, each column's label
           row is transparent and its value row carries the fill (white for a
           filter, light blue for the Filter button). Dividers use a darker tone than the
           rest of the palette for table-line contrast. No overflow-hidden (it
           would clip FilterItem's dropdown) — the first/last column instead
           round their own value fill to match the table's outer corners. -->
      <div v-else class="qf-bar inline-flex items-end gap-3">
        <!-- Rule mode (design c165 C6): the filter is one rule; its chips stand where the key columns were, several
             values under one key in one chip, whatever is too rich as one chip of its own text (which opens the builder). -->
        <RuleChips
          v-if="ruleMode"
          :model-value="rule"
          :context="ruleContext"
          :suggest="ruleSuggest"
          :format-value="ruleFormatValue"
          missing-passes
          @update:model-value="$emit('update:rule', $event)"
          @open="openRuleBuilder"
        />
        <div
          v-if="!ruleMode"
          role="button" tabindex="0"
          class="flex flex-col gap-1.5 cursor-pointer shrink-0"
          @click="startAdd" @keydown.enter.prevent="startAdd" @keydown.space.prevent="startAdd"
        >
          <div class="text-11 font-med text-grey-500">ADD</div>
          <div class="qf-plus w-6 h-6 rounded-full bg-surface border border-grey-400 flex items-center justify-center hover:bg-surface-sunken">
            <UxIcon id="plus" class="w-3.5" />
          </div>
        </div>

        <!-- Each boundary is owned by one side only (the left border of the cell
             after it) so there's a single line per divider, not two stacked. -->
        <div class="inline-flex items-stretch rounded-b-6 border-x-1 border-b-1 border-stroke-strong">
          <FilterItem
            v-for="(filter, i) in (ruleMode ? [] : filters)" :key="filter.key"
            :class="i > 0 ? 'border-l-2 border-stroke-strong' : ''"
            :roundLeft="i === 0"
            :_key="filter.key"
            :operator="filter.operator"
            :val="filter.val ?? ''"
            :isTagFilter="isTagFilter(filter.key)"
            :formatVal="formatValFor(filter.key)"
            :valSuggestions="valSuggestions?.[filter.key] ?? []"
            @update:val="updateFilterVal(filter.key, $event)"
            @delete="removeFilter(filter.key)"
          />

          <!-- Timeframe: a permanent, non-removable column — last before the Filter button
               (app.qpoint.io's "When" pill; design c92 timeframe-always). Same
               chrome as a filter pill, the value dropdown over timeframeOptions. -->
          <FilterItem
            v-if="hasTimeframe"
            _key="when"
            :val="timeframeVal"
            :valSuggestions="timeframeOptions.map((o) => o.value)"
            :formatVal="timeframeLabel"
            :removable="false"
            :roundLeft="ruleMode || filters.length === 0"
            :class="!ruleMode && filters.length ? 'border-l-2 border-stroke-strong' : ''"
            @update:val="$emit('update:timeframeValue', $event)"
          />

          <div class="flex flex-col border-l-1 border-stroke-strong">
            <div class="flex items-end pb-1 text-12 font-bold tracking-[0.07em] text-content-subtle uppercase px-3 border-b-2 border-stroke-strong h-6" aria-hidden="true" />
            <div class="qf-wash flex items-stretch rounded-br-8">
              <button type="button" class="qf-ink flex items-center gap-1 text-14 font-bold hover:text-grape px-3 " data-filter-open @click="ruleMode ? openRuleBuilder() : openFilterManager()">
                <UxIcon id="gear" class="w-3.5" filled />
                Filter
              </button>
              <!-- <FilterEndcapPlaceholder class="" /> -->
            </div>
          </div>
        </div>
      </div>

      <!-- Modal — reuses the Phase-1 manage modal (FilterOldManage) until a v2 design lands.
           Both the ADD trigger and the Filter button open it; ADD also kicks off its add-row flow. -->
      <!-- Rule mode: the rule's builder in place of the manage modal (design c165 C8) -->
      <UxModal v-if="ruleMode" v-model:open="isRuleBuilding" :close-btn="false" :at-top="true">
        <FilterRuleModal
          v-if="isRuleBuilding"
          :rule="rule"
          :context="ruleContext"
          :records="ruleRecords"
          @close="isRuleBuilding = false"
          @apply="(v) => { isRuleBuilding = false; $emit('update:rule', v) }"
        />
      </UxModal>
      <UxModal v-model:open="isManaging" :close-btn="false" :at-top="true">
        <FilterOldManage
          ref="manageRef"
          :filters="filters"
          :availableKeyDefs="availableKeyDefs"
          :filterKeyDefs="filterKeyDefs"
          :valSuggestions="valSuggestions"
          :timeframe="timeframe"
          :timeframeValue="timeframeValue"
          :timeframeOptions="timeframeOptions"
          @update:timeframeValue="$emit('update:timeframeValue', $event)"
          @close="onManageClose"
          @requestKeySuggestions="onRequestKeySuggestions"
          @requestValSuggestions="onRequestValSuggestions"
        />
      </UxModal>
    </div>
  </template>
</template>

<!-- Presentational — the timeframe value itself (route query, store, whatever
     the consumer uses) is threaded through as timeframeValue/timeframeOptions
     rather than read from a store here. The timeframe renders as a permanent
     `when:` column (a FilterItem with removable=false) last before the Filter button
     whenever `timeframe` is on and options are given — so the bar is never in
     its empty state on such a consumer (design c92 timeframe-always). Pass
     timeframe=false (or no options) to get the plain "Add Filter" empty state.
     The Config modal (FilterOldManage) still renders its own timeframe row.
     onlyTime mode stays dropped.

     The bar itself is display-only: key and operator are fixed per pill: only
     the value is editable in place (FilterItem's own dropdown). Adding a new
     filter, or changing its key/operator, happens in the Config modal — the
     ADD trigger opens it and starts that flow immediately. -->
<script setup>
const props = defineProps({
  keySuggestions: { type: Array },
  filterKeyDefs : { type: Array, default: () => [] },
  valSuggestions: { type: Object },
  keyValFilters : { type: Array },
  timeframe     : { type: Boolean, default: true },
  timeframeValue  : { default: null },
  timeframeOptions: { type: Array, default: () => [] },
  disabled      : { type: Boolean, default: false },
  embed         : { type: Boolean, default: false },
  // Pin offset in px from the top of the scroll container — a consumer with
  // its own fixed header sets this to that header's height.
  stickyTop     : { type: Number, default: 0 },
  // Join the page's sticky band (useStickyBand, design c104): the pinned bar's
  // height counts toward `--q-sticky-top`, so table headers pin below it and
  // UxStickyBand backs it. Off by default — a layout opts in once.
  band          : { type: Boolean, default: false },
  // In a band with a title (design c106), drop the label rows (and ADD) while
  // the band is compact — values only, so the band stays short.
  bandCompact   : { type: Boolean, default: true },
  // Rule mode (design c165 Phase 2): the filter's value as one rulekit rule, v-model:rule. Given, the bar draws
  // the rule's chips (RuleChips) in place of the key columns and the Filter button opens the rule's builder
  // (FilterRuleModal); keyValFilters and the manage modal are not used. Needs a rule engine from the host
  // (RULE_ENGINE, $layer/utils/rulekit/inject). ruleContext: the keys, their types and words; ruleSuggest: a
  // key's values; ruleRecords: rows as the rule reads them, for the builder's count before it applies.
  rule          : { type: String, default: undefined },
  ruleContext   : { type: Object, default: undefined },
  ruleSuggest   : { type: Function, default: undefined },
  ruleRecords   : { type: Array, default: undefined },
})

const emit = defineEmits([
  'update:keyValFilters',
  'update:rule',
  'update:timeframeValue',
  'requestKeySuggestions',
  'requestValSuggestions',
  // true once the bar has pinned, false when it returns to rest
  'stuck',
])

// Stuck state for the sticky bar — see the sentinel comment in the template.
// The observer's root is inset by the bar's pin offset plus the sentinel's own
// 1px, so the sentinel stops intersecting at exactly the pixel the bar pins.
// Re-armed when stickyTop changes (the observer's rootMargin is fixed at
// construction).
const barRef = ref(null)
const stuckSentinel = ref(null)
const filterStuck = ref(false)
let stuckObserver = null
const armStuckObserver = () => {
  stuckObserver?.disconnect()
  if (!stuckSentinel.value || typeof IntersectionObserver === 'undefined') return
  const line = props.stickyTop + 1
  stuckObserver = new IntersectionObserver(
    ([entry]) => { filterStuck.value = !entry.isIntersecting && entry.boundingClientRect.top < line },
    { rootMargin: `-${line}px 0px 0px 0px`, threshold: 0 },
  )
  stuckObserver.observe(stuckSentinel.value)
}
onMounted(armStuckObserver)
watch(() => props.stickyTop, armStuckObserver)
watch(filterStuck, (v) => emit('stuck', v))
onBeforeUnmount(() => stuckObserver?.disconnect())
// ── Sticky band membership (useStickyBand) ──────────────────────────────────
// Reports pinned-or-not, the pinned bar's height (full and compact — the box
// is h-0, so its height is what it holds) and the bar's width (the pinned page
// title stops short of it).
const stickyBand = useStickyBand()
const bandMember = ref(null)
const inBand = computed(() => props.band && !props.disabled && !props.embed && stickyBand.state.attached)
const bandCompactNow = computed(() => inBand.value && props.bandCompact && stickyBand.titleBand.value && stickyBand.look.value === 'down')
const measureForBand = () => {
  const box = barRef.value
  if (!bandMember.value || !box) return
  bandMember.value.setHeights(bandCompactNow.value ? { compact: box.scrollHeight } : { full: box.scrollHeight })
  const bar = box.firstElementChild
  if (bar) bandMember.value.setWidth(Math.ceil(bar.getBoundingClientRect().width))
}
let bandRO = null
watch(inBand, (on) => {
  if (on && !bandMember.value) {
    bandMember.value = stickyBand.registerFilter()
    bandMember.value.setPinned(filterStuck.value)
    bandRO = new ResizeObserver(measureForBand)
    if (barRef.value) { bandRO.observe(barRef.value); if (barRef.value.firstElementChild) bandRO.observe(barRef.value.firstElementChild) }
    measureForBand()
  } else if (!on && bandMember.value) {
    bandRO?.disconnect(); bandMember.value.release(); bandMember.value = null
  }
}, { flush: 'post', immediate: true })
watch(filterStuck, (v) => bandMember.value?.setPinned(v))
watch(bandCompactNow, () => nextTick(measureForBand))
onBeforeUnmount(() => { bandRO?.disconnect(); bandMember.value?.release(); bandMember.value = null })

// The permanent timeframe column: on when the consumer wants it and gave
// options. Its value falls back to the first option so the pill never reads
// blank; the label comes from the matching option.
const hasTimeframe = computed(() => props.timeframe && (props.timeframeOptions?.length ?? 0) > 0)
const timeframeVal = computed(() => String(props.timeframeValue ?? props.timeframeOptions?.[0]?.value ?? ''))
const timeframeLabel = (v) => props.timeframeOptions?.find((o) => String(o.value) === String(v))?.label ?? v

// Modal state
const isManaging = ref(false)
// rule mode (design c165)
const ruleMode = computed(() => props.rule !== undefined)
const isRuleBuilding = ref(false)
const openRuleBuilder = () => { isRuleBuilding.value = true }
// a key's formatVal (qdash's agent eid → name) reads its chip's values the same way
const ruleFormatValue = (field, v) => props.filterKeyDefs?.find((d) => d.key === field)?.formatVal?.(v) ?? v
const manageRef = ref(null)

// Embed mode ref
const embedRef = ref(null)

// keyValFilters: array of { key, val, operator? }. Internal format uses operator from utils/filter (eq, neq, ...).
const filters = computed({
  get: () => {
    return (props.keyValFilters || [])
      .filter(f => f.key)
      .map(f => ({
        key: f.key,
        operator: f.operator || FILTER_DEFAULT_OP,
        val: f.val
      }))
  },
  set: (newFilters) => {
    const keyValFilters = newFilters.map(f => ({
      key: f.key,
      operator: f.operator || FILTER_DEFAULT_OP,
      val: f.val
    }))
    emit('update:keyValFilters', keyValFilters)
  }
})

// Normalize to FilterKeyDefinition[]: from filterKeyDefs or keySuggestions (legacy)
const allKeyDefs = computed(() => {
  if (props.filterKeyDefs?.length > 0) {
    return props.filterKeyDefs
  }
  if (props.keySuggestions?.length > 0) {
    return props.keySuggestions.map((s) =>
      typeof s === 'string' ? { key: s, label: s, type: FilterType.ATTRIBUTE } : s,
    )
  }
  return []
})

// Available key defs for the modal's add row (exclude used keys)
const availableKeyDefs = computed(() => {
  const usedKeys = filters.value.map((f) => f.key)
  return allKeyDefs.value.filter((d) => !usedKeys.includes(d.key))
})

const formatValFor = (key) => allKeyDefs.value.find((d) => d.key === key)?.formatVal ?? null

const isTagFilter = (key) => {
  const def = props.filterKeyDefs?.find((d) => d.key === key)
  return !def || def.type === FilterType.TAG
}

const onRequestKeySuggestions = ({ applyExistingFilter } = {}) => {
  emit('requestKeySuggestions', { applyExistingFilter })
}

const onRequestValSuggestions = ({ key, applyExistingFilter } = {}) => {
  emit('requestValSuggestions', { key, applyExistingFilter })
}

// Opens the Config modal and immediately starts its add-row flow (embed mode
// delegates to FilterOldEmbed's own startAdd instead).
const startAdd = () => {
  if (props.embed && embedRef.value) {
    embedRef.value.startAdd()
    return
  }
  isManaging.value = true
  nextTick(() => {
    manageRef.value?.startAdd()
  })
}

const openFilterManager = () => {
  isManaging.value = true
}

const onManageClose = (updatedFilters) => {
  isManaging.value = false
  if (updatedFilters) {
    filters.value = updatedFilters
  }
}

const removeFilter = (keyToDelete) => {
  const newFilters = props.keyValFilters.filter(f => f.key !== keyToDelete)
  emit('update:keyValFilters', newFilters)
}

const updateFilterVal = (key, val) => {
  const newFilters = (props.keyValFilters || []).map(f => f.key === key ? { ...f, val } : f)
  emit('update:keyValFilters', newFilters)
}

const onEmbedFiltersUpdate = (updatedFilters) => {
  const withOperator = (updatedFilters || []).map(f => ({
    key: f.key,
    val: f.val,
    operator: f.operator || FILTER_DEFAULT_OP
  }))
  emit('update:keyValFilters', withOperator)
}

const createFilter = () => {
  startAdd()
}

defineExpose({ createFilter })
</script>

<style scoped>
/* Compact in a titled sticky band (design c106): the label rows and the ADD
   column step aside, leaving the value row; the box's padding tightens. */
._compact { padding-top: 4px; padding-bottom: 4px; }
._compact :deep(.h-6),
._compact .text-11 { display: none; }

/* Filter bar palette (design c92, 2026-09-24) — the three non-token hues from the
   reference, set here as vars so FilterItem (a child) reads them too. Plain CSS, not
   arbitrary Tailwind values: a consumer's scan doesn't reliably cover layer files. */
.qf-bar {
  --qf-accent: #4c99f8; /* ADD plus, value chevrons */
  --qf-value:  #759ac0; /* filter values */
  --qf-ink:    #2a62b2; /* Filter/Config button text */
  --qf-wash:   #e3f0fe; /* Filter/Config button fill */
}
.dark .qf-bar { /* scoping applies to the last compound only, so the .dark ancestor matches */
  --qf-value: #9bb6d6;
  --qf-ink:   #9cc3f5;
  --qf-wash:  rgba(76, 153, 248, 0.15);
}
.qf-plus   { color: var(--qf-accent); } /* grey-400 ring, accent plus */
.qf-ink    { color: var(--qf-ink); }
.qf-wash   { background: var(--qf-wash); }
</style>
