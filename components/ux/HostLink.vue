<!-- UxHostLink (design c180): the link every layer component uses to reach a page. It renders what the host app
     uses for an internal link (NuxtLink under Nuxt, Inertia's Link under
     Inertia, a plain <a> anywhere else), so no other layer component names a
     framework. See composables/useHost.ts.

     `to` is a path string or { path, query, hash }. With no `to` it renders
     the `fallback` tag (an <a> with no href by default), which is how a row
     that is only sometimes a link stays one element: <UxHostLink :to="x" fallback="div">.
     Classes and attributes fall through to the element. -->
<template>
  <component :is="tag" v-bind="bound" :class="activeClass"><slot /></component>
</template>

<script setup>
const props = defineProps({
  to:       { type: [String, Object], default: undefined },
  // leave the app: a plain <a>, never the host's router
  external: { type: Boolean, default: false },
  // replace the history entry instead of adding one
  replace:  { type: Boolean, default: false },
  target:   { type: String, default: undefined },
  // the tag to render when there is no `to`
  fallback: { type: String, default: 'a' },
})

const host = useHost()
const adapter = host.adapter

const hasTo = computed(() => props.to != null && props.to !== '')
const href = computed(() => hostHref(props.to))
const leaves = computed(() => props.external || isExternalHref(href.value) || (!!props.target && props.target !== '_self'))
const options = computed(() => ({ external: props.external, replace: props.replace, target: props.target }))

// A host whose link handles external targets (NuxtLink) gets every link; the
// others get a plain anchor for anything that leaves the app.
const plain = computed(() => leaves.value && !adapter.handlesExternal)

const tag = computed(() => {
  if (!hasTo.value) return props.fallback
  return plain.value ? 'a' : adapter.link
})

const bound = computed(() => {
  if (!hasTo.value) return {}
  if (plain.value) {
    return {
      href: href.value,
      target: props.target,
      rel: props.target === '_blank' ? 'noopener noreferrer' : undefined,
    }
  }
  return adapter.linkProps(props.to, options.value)
})

// Vue Router's two classes, so one stylesheet marks the current page in every
// host. A host whose link already adds them (NuxtLink) is left alone.
const activeClass = computed(() => {
  if (!hasTo.value || leaves.value || adapter.marksActive) return undefined
  if (host.matches(props.to, true)) return 'router-link-active router-link-exact-active'
  return host.matches(props.to) && href.value.split(/[?#]/)[0] !== '/' ? 'router-link-active' : undefined
})
</script>
