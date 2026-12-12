<!-- SessionFrame (design c180): the page around a sign-in, sign-up or any other
     signed-out step, from app.qpoint.io's session layout. The Qpoint mark above
     a raised card on the sunken page tone; `title` (or #title) heads the card.
     The card stacks its content with a 1.5rem gap.

     Slots: default (the card's content), #logo (replaces the mark), #title,
     #footer (below the card, outside it).
     Presentational only: no routing, no head, no auth. -->
<template>
  <div class="min-h-screen bg-surface-sunken px-4 pt-20 pb-px64 font-sans text-content">
    <div class="mb-12 flex justify-center text-content">
      <slot name="logo">
        <IconLogo class="h-16 w-16" />
      </slot>
    </div>

    <main class="mx-auto flex w-full flex-col gap-6 rounded-lg bg-surface px-6 py-8 drop-shadow-lg sm:max-w-xl sm:p-12">
      <h1 v-if="$slots.title || title" class="text-25 font-semi">
        <slot name="title">{{ title }}</slot>
      </h1>
      <slot />
    </main>

    <div v-if="$slots.footer" class="mx-auto mt-6 w-full text-center text-14 text-content-muted sm:max-w-xl">
      <slot name="footer" />
    </div>
  </div>
</template>

<script setup>
defineProps({
  title: { type: String, default: '' },
})
</script>
