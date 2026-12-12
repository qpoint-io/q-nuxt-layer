// The Nuxt host (design c180): tells the layer's useHost / UxHostLink that links
// are NuxtLinks, the path is the route's, navigation is the router's and the
// head is useHead. Nuxt consumers get this from the layer's nuxt.config and
// change nothing. The Inertia twin is ../inertia/index.ts.
import { defineNuxtPlugin, useHead, useRoute, useRouter } from '#imports'
import { NuxtLink } from '#components'
import { computed } from 'vue'
import { HOST_KEY, type HostAdapter } from '../composables/useHost'

export default defineNuxtPlugin({
  name: 'qpoint-layer-host',
  setup(nuxtApp) {
    const router = useRouter()

    const adapter: HostAdapter = {
      name: 'nuxt',
      link: NuxtLink,
      marksActive: true,
      handlesExternal: true,
      // `to` goes through untouched, so route locations ({ name, params }) keep working
      linkProps: (to, options) => ({
        to: typeof to === 'object' && typeof to.hash === 'string' && to.hash && !to.hash.startsWith('#') ? { ...to, hash: `#${to.hash}` } : to,
        external: options.external || undefined,
        replace: options.replace || undefined,
        target: options.target,
      }),
      usePath: () => {
        const route = useRoute()
        return computed(() => route.path)
      },
      navigate: (to, options) => (options?.replace ? router.replace(to as never) : router.push(to as never)),
      head: (input) => useHead(input),
    }

    nuxtApp.vueApp.provide(HOST_KEY, adapter)
  },
})
