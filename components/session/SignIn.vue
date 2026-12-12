<!-- SessionSignIn (design c180): the sign-in form from app.qpoint.io, without
     its auth. The consumer owns the request; this owns the look.

     v-model:email, v-model:password  the fields (local state when unbound)
     v-model:remember                 a "Remember me" checkbox, shown only when bound
     errors       { email?, password?, remember? }: each shown under its field
     processing   the button spins and a second submit is ignored
     sso          email only: no password, no OAuth, no links; the button says `ssoLabel`
     heading      'Welcome Back' by default; '' leaves it out (when the frame has the title)
     submitLabel  'Sign in' by default
     emits        submit (the browser's validation has passed)

     Slots, each rendering nothing when not given:
       #oauth    provider buttons (SessionOauth), under an "or" rule
       #sign-up  "Create an account" link }  one row under an "or" rule,
       #forgot   "Forgot password" link    }  split by a hairline when both are given
       #notice   a line under the button (terms, a server message)
     The inputs are real <input>s with name, type, autocomplete and required, so
     password managers and the browser's own validation work. -->
<template>
  <form class="flex flex-col gap-6" :aria-busy="processing || undefined" @submit.prevent="onSubmit">
    <h1 v-if="heading" class="text-25 font-semi">{{ heading }}</h1>

    <div>
      <label :for="emailId" class="mb-1 block text-14 font-med text-content-muted">{{ emailLabel }}</label>
      <input
        :id="emailId"
        v-model="email"
        :class="[field, errors.email ? 'border-signal-error' : 'border-stroke-strong']"
        type="email"
        name="email"
        autocomplete="username"
        required
        autofocus
        :aria-invalid="errors.email ? 'true' : undefined"
        :aria-describedby="errors.email ? `${emailId}-error` : undefined"
      />
      <p v-if="errors.email" :id="`${emailId}-error`" class="text-14 font-med text-signal-error">* {{ errors.email }}</p>
    </div>

    <div v-if="!sso">
      <label :for="passwordId" class="mb-1 block text-14 font-med text-content-muted">{{ passwordLabel }}</label>
      <input
        :id="passwordId"
        v-model="password"
        :class="[field, errors.password ? 'border-signal-error' : 'border-stroke-strong']"
        type="password"
        name="password"
        autocomplete="current-password"
        required
        :aria-invalid="errors.password ? 'true' : undefined"
        :aria-describedby="errors.password ? `${passwordId}-error` : undefined"
      />
      <p v-if="errors.password" :id="`${passwordId}-error`" class="text-14 font-med text-signal-error">* {{ errors.password }}</p>
    </div>

    <div v-if="!sso && remember !== undefined">
      <label class="flex items-center gap-2 text-14 font-med text-content-muted">
        <input
          type="checkbox"
          name="remember"
          class="rounded-4 border-stroke-strong bg-surface checked:border-primary checked:bg-primary"
          :checked="remember"
          @change="emit('update:remember', $event.target.checked)"
        />
        {{ rememberLabel }}
      </label>
      <p v-if="errors.remember" class="text-14 font-med text-signal-error">* {{ errors.remember }}</p>
    </div>

    <UxButton type="submit" :spin="processing" :aria-disabled="processing || undefined">
      {{ sso ? ssoLabel : submitLabel }}
    </UxButton>

    <div v-if="$slots.notice" class="text-15 text-content-muted">
      <slot name="notice" />
    </div>

    <template v-if="!sso && $slots.oauth">
      <div class="relative mb-5 border-b-1 border-stroke text-center">
        <span class="relative top-3 bg-surface px-3 text-content-muted">{{ orLabel }}</span>
      </div>
      <div class="flex flex-col gap-6">
        <slot name="oauth" />
      </div>
    </template>

    <template v-if="!sso && ($slots['sign-up'] || $slots.forgot)">
      <div class="relative mb-5 border-b-1 border-stroke text-center">
        <span class="relative top-3 bg-surface px-3 text-content-muted">{{ orLabel }}</span>
      </div>
      <div class="flex items-center justify-center gap-4 text-primary">
        <slot name="sign-up" />
        <div v-if="$slots['sign-up'] && $slots.forgot" class="h-8 border-r-1 border-stroke" aria-hidden="true" />
        <slot name="forgot" />
      </div>
    </template>
  </form>
</template>

<script setup>
import { useId } from 'vue'

const props = defineProps({
  // shown only when bound (v-model:remember): undefined means the consumer has no "remember"
  remember:      { type: Boolean, default: undefined },
  errors:        { type: Object, default: () => ({}) },
  processing:    { type: Boolean, default: false },
  sso:           { type: Boolean, default: false },
  heading:       { type: String, default: 'Welcome Back' },
  submitLabel:   { type: String, default: 'Sign in' },
  ssoLabel:      { type: String, default: 'Sign in with SSO' },
  emailLabel:    { type: String, default: 'Email Address' },
  passwordLabel: { type: String, default: 'Password' },
  rememberLabel: { type: String, default: 'Remember me' },
  orLabel:       { type: String, default: 'or' },
})

const email = defineModel('email', { type: String, default: '' })
const password = defineModel('password', { type: String, default: '' })

const emit = defineEmits(['submit', 'update:remember'])

const uid = useId()
const emailId = `${uid}-email`
const passwordId = `${uid}-password`

const field = 'block h-12 w-full rounded-lg border-1 bg-surface px-3 text-16 text-content focus:border-primary focus:outline-none focus:ring-0'

function onSubmit() {
  if (props.processing) return
  emit('submit')
}
</script>
