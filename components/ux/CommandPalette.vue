<!-- UxCommandPalette (design c177): a command palette. Mount one per app; ⌘K (Ctrl+K off a Mac) opens it from
     anywhere, you type, and Enter runs the highlighted command. Without `commands` it lists what the page has
     registered (useCommands, UxCommand) and runs them through the registry. -->
<template>
  <TransitionRoot :show="open" as="template" @after-leave="afterLeave">
    <Dialog as="div" class="relative z-50" @close="open = false">
      <TransitionChild
        as="template"
        enter="duration-150 ease-out"
        enter-from="opacity-0"
        enter-to="opacity-100"
        leave="duration-100 ease-in"
        leave-from="opacity-100"
        leave-to="opacity-0"
      >
        <div class="fixed inset-0 bg-black bg-opacity-25" aria-hidden="true" />
      </TransitionChild>

      <div class="fixed inset-0 overflow-y-auto p-4 pt-24 sm:pt-32">
        <TransitionChild
          as="template"
          enter="duration-150 ease-out"
          enter-from="opacity-0 scale-95"
          enter-to="opacity-100 scale-100"
          leave="duration-100 ease-in"
          leave-from="opacity-100 scale-100"
          leave-to="opacity-0 scale-95"
        >
          <DialogPanel
            class="mx-auto w-full max-w-xl overflow-hidden rounded-12 border border-stroke bg-surface text-left shadow-xl"
            :aria-label="label"
            data-command-palette
          >
            <UxCommandPanel
              v-model:query="query"
              :commands="list"
              :recent="recentShown"
              :placeholder="placeholder"
              label="Commands"
              @command-triggered="run"
            >
              <template v-if="$slots.command" #command="s">
                <slot name="command" v-bind="s" />
              </template>
              <template v-if="$slots.empty" #empty="s">
                <slot name="empty" v-bind="s" />
              </template>
              <template #footer>
                <slot name="footer">
                  <div class="flex items-center gap-4 border-t border-stroke px-4 py-1.5 text-11 text-content-subtle" aria-hidden="true">
                    <span class="flex items-center gap-1"><kbd :class="KBD">↑</kbd><kbd :class="KBD">↓</kbd> to move</span>
                    <span class="flex items-center gap-1"><kbd :class="KBD">↵</kbd> to run</span>
                    <span class="flex items-center gap-1"><kbd :class="KBD">esc</kbd> to close</span>
                  </div>
                </slot>
              </template>
            </UxCommandPanel>
          </DialogPanel>
        </TransitionChild>
      </div>
    </Dialog>
  </TransitionRoot>
</template>

<script setup lang="ts">
// UxCommandPalette: the command palette, in a modal over the page (design c177).
//
// Opening. `hotkey` (default 'mod+k': ⌘K on a Mac, Ctrl+K elsewhere) opens it
// from anywhere, a text field included, and closes it again. `false` for none:
// a second palette on a page (a demo) opens by v-model:open only.
//
// Commands. Without `commands`, the palette lists the registry (useCommands:
// what the pages on screen registered) and runs a command through it, so every
// listener hears it; it emits commandTriggered too. With `commands`, it shows
// only those and emits only.
//
// Running. Enter or a click runs the highlighted command: the palette closes,
// focus goes back where it was, and commandTriggered(text) fires. A command's
// own shortcut runs it while the palette is closed (`shortcuts`), but not while
// typing in a field unless it holds ⌘, Ctrl or ⌥.
//
// Recent. The last `recentCount` commands run lead the list while the box is
// empty, for as long as the palette is mounted (the visit, mounted once).
//
// A modal dialog (HeadlessUI, as UxModal): focus trapped inside, Esc and a
// click outside close it. The dialog gives the input its first focus (the
// first focusable thing in it). Focus goes back where it was as it closes,
// unless the command moved it: HeadlessUI 1.7's own restore switches off as
// the dialog starts to close, while the input still has focus, so it never
// fires here.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Dialog, DialogPanel, TransitionChild, TransitionRoot } from '@headlessui/vue'

const props = withDefaults(defineProps<{
  /** `{ text, shortcut? }[]`. Left out: the registry's commands (useCommands). */
  commands?: { text: string, shortcut?: string }[] | null
  /** The shortcut that opens and closes it, a list of them, or false for none. */
  hotkey?: string | string[] | false
  /** A command's own shortcut runs it while the palette is closed. */
  shortcuts?: boolean
  /** How many recently run commands lead the list while the box is empty; 0 for none. */
  recentCount?: number
  placeholder?: string
  /** The dialog's name for screen readers. */
  label?: string
}>(), {
  commands: null,
  hotkey: 'mod+k',
  shortcuts: true,
  recentCount: 5,
  placeholder: 'Type a command',
  label: 'Command palette',
})

const open = defineModel<boolean>('open', { default: false })

const emit = defineEmits<{
  /** A command was run, from the palette or by its shortcut: its text. */
  commandTriggered: [text: string]
}>()

const KBD = 'min-w-4 rounded-4 border border-stroke bg-surface-sunken px-1 text-center font-sans text-11 text-content-muted'

const registry = useCommands()
const list = computed(() => props.commands ?? registry.commands.value)

const query = ref('')

// where focus was when the palette opened, given back as it closes (unless the command moved focus elsewhere)
let before: HTMLElement | null = null
watch(open, (o) => {
  if (typeof document === 'undefined') return
  if (o) {
    const a = document.activeElement
    before = a instanceof HTMLElement && a !== document.body && !a.closest('[data-command-palette]') ? a : null
    return
  }
  const back = before
  before = null
  nextTick(() => {
    const a = document.activeElement
    const ours = !a || a === document.body || !!a.closest('[data-command-palette]')
    if (back?.isConnected && ours) back.focus({ preventScroll: true })
  })
})
function afterLeave() {
  query.value = ''
}

// the texts run, most recent first; the panel gets the first few still on offer
const recent = ref<string[]>([])
const recentShown = computed(() => {
  if (props.recentCount <= 0) return []
  const offered = new Set(list.value.map((c) => c.text))
  return recent.value.filter((t) => offered.has(t)).slice(0, props.recentCount)
})

function run(text: string) {
  open.value = false
  recent.value = [text, ...recent.value.filter((t) => t !== text)].slice(0, 50)
  emit('commandTriggered', text)
  if (!props.commands) registry.trigger(text)
}

const mac = ref(true)
const MODIFIED = /(^|\+)(mod|cmd|meta|command|ctrl|control|alt|option|opt)\+/i

function onKey(e: KeyboardEvent) {
  if (e.defaultPrevented || e.isComposing || e.repeat) return
  const hotkeys = props.hotkey === false ? [] : ([] as string[]).concat(props.hotkey)
  if (hotkeys.some((k) => matchShortcut(e, k, mac.value))) {
    e.preventDefault()
    open.value = !open.value
    return
  }
  if (open.value || !props.shortcuts) return
  const t = e.target as HTMLElement | null
  const typing = !!t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))
  for (const c of list.value) {
    if (!c.shortcut || (typing && !MODIFIED.test(c.shortcut))) continue
    if (matchShortcut(e, c.shortcut, mac.value)) {
      e.preventDefault()
      run(c.text)
      return
    }
  }
}

onMounted(() => {
  mac.value = isMacPlatform()
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>
