// The Inertia host (design c180): tells the layer's useHost / UxHostLink that
// links are Inertia Links, the path is the page's URL and navigation is an
// Inertia visit. One line in the app's entry:
//
//   import layerInertia from '@qpoint-io/q-nuxt-layer/inertia'
//   createInertiaApp({ withApp(app) { app.use(layerInertia) } })
//
// The Nuxt twin is ../plugins/host.ts.
import { Link, router, usePage } from '@inertiajs/vue3'
import { computed, type App } from 'vue'
import { HOST_KEY, hostHref, type HostAdapter } from '../composables/useHost'
import { initColorScheme, resolveColorScheme } from '../composables/useThemeMode'

export const inertiaHost: HostAdapter = {
  name: 'inertia',
  link: Link,
  linkProps: (to, options) => ({
    href: hostHref(to),
    replace: options.replace || undefined,
  }),
  usePath: () => {
    const page = usePage()
    return computed(() => (page.url ?? '').split(/[?#]/)[0])
  },
  navigate: (to, options) => router.visit(hostHref(to), { replace: options?.replace }),
}

export interface LayerInertiaOptions {
  /** Apply the saved light/dark choice and follow the system setting. Default true. */
  theme?: boolean
}

export default {
  install(app: App, options: LayerInertiaOptions = {}) {
    app.provide(HOST_KEY, inertiaHost)
    if (options.theme !== false && typeof document !== 'undefined') {
      // What plugins/theme.client.ts does under Nuxt.
      document.documentElement.classList.toggle('dark', resolveColorScheme() === 'dark')
      initColorScheme()
    }
  },
}
