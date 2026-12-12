// Types for the layer's Vite entry (./index.mjs).
import type { PluginOption } from 'vite'

export interface QpointLayerOptions {
  /** The app's source directory, for the `~` alias. Default 'src'. */
  app?: string
  /** The app's Tailwind 4 CSS entry. Set it on Tailwind 4; leave it out on Tailwind 3. */
  css?: string
  /** Where to write the component types. Default `<app>/types/layer-components.d.ts`; false to skip. */
  componentsDts?: string | false
  /** Where to write the auto-import types. Default `<app>/types/layer-auto-imports.d.ts`; false to skip. */
  autoImportsDts?: string | false
  /** Auto-import in the app's files too ('all', the default), or only in the layer's ('layer'). */
  autoImport?: 'all' | 'layer'
  /** The layer to use, for editing a local checkout live. Default: this package. */
  root?: string
}

/** The layer's directory. */
export declare const LAYER_ROOT: string

/** Every layer component as name → absolute path, named the way Nuxt names them. */
export declare function layerComponents(root?: string): Map<string, string>

/**
 * Moves a style block's top-level rules on bare elements (`td { … }`) into `@layer base`, so a
 * utility on the element wins under Tailwind 4 as it does under Tailwind 3. Run on the layer's
 * unscoped blocks when `css` is set.
 */
export declare function layerBareElementRules(code: string): string

/** A resolver for unplugin-vue-components, for an app that already runs that plugin. */
export declare function LayerResolver(root?: string): {
  type: 'component'
  resolve: (name: string) => { name: string; from: string } | undefined
}

/** The Vite plugins that make the layer's components work in a plain Vite app. */
export declare function qpointLayer(options?: QpointLayerOptions): PluginOption[]

export default qpointLayer
