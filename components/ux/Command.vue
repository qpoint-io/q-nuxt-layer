<!-- UxCommand (design c177): one command a page offers the palette, registered from its template while the page is
     on screen. Renders nothing (its default slot, if given).

       <UxCommand :text="shown ? 'Hide Fidelity Slider' : 'Show Fidelity Slider'" @command-triggered="shown = !shown" /> -->
<template>
  <slot />
</template>

<script setup lang="ts">
// Registers { text, shortcut } with useCommands on mount and removes it on
// unmount; emits commandTriggered(text) when the palette, its shortcut or
// useCommands().trigger runs a command with this text. The text can change
// while mounted (Show → Hide): the palette lists the new words at once.
const props = withDefaults(defineProps<{
  /** The words in the palette, and the command's name. */
  text: string
  /** A shortcut such as 'mod+shift+f': shown on the row, and it runs the command with the palette closed. */
  shortcut?: string
}>(), {
  shortcut: '',
})

const emit = defineEmits<{
  /** This command was run: its text. */
  commandTriggered: [text: string]
}>()

const { register, onCommand } = useCommands()

register(() => [props.shortcut ? { text: props.text, shortcut: props.shortcut } : { text: props.text }])
onCommand((text) => {
  if (text === props.text) emit('commandTriggered', text)
})
</script>
