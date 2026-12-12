/**
 * useHost — the one place a layer component learns which app it is in (design c180).
 *
 * The layer is used from Nuxt apps (design, bob-wire, www, qdash) and from an
 * Inertia app (qplane). Four things differ between them: the link component,
 * the current path, going to a page, and the document head. A host states its
 * answers once, as a HostAdapter provided on the Vue app; components ask
 * through `useHost()` or render `<UxHostLink>`, and never name Nuxt or Inertia.
 *
 *   Nuxt      plugins/host.ts provides the adapter (NuxtLink, the router, useHead)
 *   Inertia   app.use(layerInertia) from '@qpoint-io/q-nuxt-layer/inertia'
 *   neither   the plain adapter below: an <a href> and a full page load
 *
 * Call it in setup. `to` is a path string or `{ path, query, hash }`; a Nuxt
 * host also takes any route location, passed through untouched.
 */
import { computed, inject, onMounted, type App, type Component, type Ref } from 'vue'

export type HostTo = string | {
  path?: string
  query?: Record<string, unknown>
  hash?: string
  [key: string]: unknown
}

export interface HostLinkOptions {
  external?: boolean
  replace?: boolean
  target?: string
}

export interface HostHead {
  title?: string
  link?: Array<Record<string, string>>
}

export interface HostAdapter {
  name: string
  /** What an internal link renders as. */
  link: Component | string
  /** The props that component takes for a target. */
  linkProps: (to: HostTo, options: HostLinkOptions) => Record<string, unknown>
  /** True when the link component marks the current page itself (router-link-active). */
  marksActive?: boolean
  /** True when the link component handles external targets itself. */
  handlesExternal?: boolean
  /** The current path, reactive. Called in setup. */
  usePath: () => Ref<string>
  navigate: (to: HostTo, options?: { replace?: boolean }) => unknown
  /** Document head. Called in setup. Without it, the DOM fallback below runs. */
  head?: (input: HostHead) => void
}

// Symbol.for: one key even if this module is loaded twice (two resolve paths).
export const HOST_KEY = Symbol.for('qpoint.layer.host')

/** A target as a URL string: path, then query, then hash. */
export function hostHref(to: HostTo | null | undefined): string {
  if (to == null) return ''
  if (typeof to === 'string') return to
  let href = typeof to.path === 'string' ? to.path : ''
  if (to.query) {
    const search = new URLSearchParams()
    for (const [key, value] of Object.entries(to.query)) {
      if (value == null) continue
      for (const v of Array.isArray(value) ? value : [value]) {
        if (v != null) search.append(key, String(v))
      }
    }
    const text = search.toString()
    if (text) href += (href.includes('?') ? '&' : '?') + text
  }
  if (to.hash) href += to.hash.startsWith('#') ? to.hash : `#${to.hash}`
  return href
}

/** True for a target that leaves the app: a scheme (https:, mailto:) or `//host`. */
export function isExternalHref(href: string): boolean {
  return /^([a-z][a-z0-9+.-]*:|\/\/)/i.test(href)
}

const plainHost: HostAdapter = {
  name: 'plain',
  link: 'a',
  linkProps: (to) => ({ href: hostHref(to) }),
  // A plain host changes path by loading a page, so this never needs to react.
  usePath: () => computed(() => (typeof window === 'undefined' ? '' : window.location.pathname)),
  navigate: (to, options) => {
    if (typeof window === 'undefined') return
    if (options?.replace) window.location.replace(hostHref(to))
    else window.location.assign(hostHref(to))
  },
}

function domHead(input: HostHead) {
  onMounted(() => {
    if (input.title != null) document.title = input.title
    for (const attrs of input.link ?? []) {
      const exists = attrs.href && [...document.head.querySelectorAll('link')].some((el) => el.getAttribute('href') === attrs.href)
      if (exists) continue
      const el = document.createElement('link')
      for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value)
      document.head.appendChild(el)
    }
  })
}

/** Provide a host's adapter on its Vue app. */
export function installHost(app: App, adapter: HostAdapter) {
  app.provide(HOST_KEY, adapter)
}

export function useHost() {
  const host = inject<HostAdapter>(HOST_KEY, plainHost)
  const path = host.usePath()

  /** Is `to` the current page (exact) or an ancestor of it? Segment-aware: `/a` never matches `/ab`. */
  const matches = (to: HostTo | null | undefined, exact = false) => {
    const base = hostHref(to).split(/[?#]/)[0].replace(/\/+$/, '') || '/'
    const here = (path.value ?? '').replace(/\/+$/, '') || '/'
    if (here === base) return true
    return !exact && here.startsWith(base === '/' ? '/' : `${base}/`)
  }

  return {
    /** 'nuxt', 'inertia' or 'plain' */
    name: host.name,
    /** the current path, reactive */
    path,
    navigate: host.navigate,
    matches,
    head: (input: HostHead) => (host.head ? host.head(input) : domHead(input)),
    /** the adapter itself, for UxHostLink */
    adapter: host,
  }
}
