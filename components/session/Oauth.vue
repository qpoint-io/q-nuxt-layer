<!-- SessionOauth (design c180): app.qpoint.io's stack of provider buttons, for
     SessionSignIn's #oauth slot. `providers` lists them in order (no default:
     a console without OAuth passes none and gets nothing); `busy` is the one
     whose flow is under way; `select(provider)` on click. For a provider this
     does not know, compose SessionOauthButton directly. -->
<template>
  <div v-if="providers.length" class="flex flex-col gap-6">
    <SessionOauthButton
      v-for="provider in providers"
      :key="provider"
      :provider="provider"
      :busy="busy === provider"
      @click="emit('select', provider)"
    />
  </div>
</template>

<script setup>
defineProps({
  providers: { type: Array, default: () => [] },
  busy:      { type: String, default: '' },
})

const emit = defineEmits(['select'])
</script>
