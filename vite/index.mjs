// The layer's Vite entry (design c180): what a plain Vite app (qplane, on
// Inertia) needs so the layer's components work the way they do under Nuxt.
//
//   import { qpointLayer } from '@qpoint-io/q-nuxt-layer/vite'
//   plugins: [vue(), ...qpointLayer({ app: 'resources/js', css: 'resources/css/app.css' }), tailwindcss()]
//
// On Tailwind 4 it goes before tailwindcss() (see 4 below); it says so if it does not.
//
// It does four things Nuxt does for the layer:
//   1. finds components by name (<UxButton>, <DataMachine>), with Nuxt's own naming rules
//   2. imports Vue's functions and the layer's composables where they are used without an import
//   3. sets the `$layer` and `~` aliases
//   4. on Tailwind 4, points each component's <style> block at the app's CSS entry (@reference),
//      and puts a block's bare element rules (`td { … }`) under Tailwind's base layer, so a
//      class on the element still wins as it does on Tailwind 3
//
// The link, path and navigation come from the host adapter: see ../inertia/index.ts.
import { readdirSync } from 'node:fs'
import { dirname, extname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pascalCase, splitByCase } from 'scule'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'

export const LAYER_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const COMPONENT_EXT = new Set(['.vue', '.ts', '.js', '.mjs', '.tsx', '.jsx'])

// Nuxt's component naming (nuxt/src/components/scan.ts, resolveComponentNameSegments):
// the directory path is the prefix, and a file name that repeats the end of
// the prefix is not said twice (ux/table-list/TableList.vue → UxTableList).
function nameSegments(fileName, prefixParts) {
  const fileNameParts = splitByCase(fileName)
  const fileNameText = fileNameParts.join('/').toLowerCase()
  const parts = prefixParts.flatMap((p) => splitByCase(p))
  const matched = []
  for (let index = prefixParts.length - 1; index >= 0; index--) {
    const prefixPart = prefixParts[index]
    matched.unshift(...splitByCase(prefixPart).map((p) => p.toLowerCase()))
    const matchedText = matched.join('/')
    if (
      fileNameText === matchedText ||
      fileNameText.startsWith(`${matchedText}/`) ||
      (prefixPart.toLowerCase() === fileNameText && prefixParts[index + 1] && prefixParts[index] === prefixParts[index + 1])
    ) {
      parts.length = index
    }
  }
  return [...parts, ...fileNameParts]
}

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) walk(full, out)
    else if (COMPONENT_EXT.has(extname(entry.name)) && !entry.name.endsWith('.d.ts')) out.push(full)
  }
  return out
}

/** Every layer component as name → absolute path, named the way Nuxt names them. */
export function layerComponents(root = LAYER_ROOT) {
  const dir = join(root, 'components')
  const names = new Map()
  for (const file of walk(dir).sort()) {
    const rel = relative(dir, file)
    const prefixParts = dirname(rel) === '.' ? [] : splitByCase(dirname(rel).split(sep).join('/'))
    let fileName = rel.split(sep).pop().slice(0, -extname(rel).length)
    if (fileName.toLowerCase() === 'index') fileName = ''
    const name = pascalCase(nameSegments(fileName, prefixParts)).replace(/["']/g, '')
    if (name && !names.has(name)) names.set(name, file)
  }
  return names
}

/** A resolver for unplugin-vue-components, for an app that already runs that plugin. */
export function LayerResolver(root = LAYER_ROOT) {
  const names = layerComponents(root)
  return {
    type: 'component',
    resolve: (name) => {
      const from = names.get(name) ?? names.get(pascalCase(name))
      return from ? { name: 'default', from } : undefined
    },
  }
}

// Files outside node_modules, plus the layer's own files when it is installed
// there (but not the layer's dependencies).
const SKIP = [
  /[\\/]node_modules[\\/](?!@qpoint-io[\\/]q-nuxt-layer[\\/](?!.*[\\/]node_modules[\\/]))/,
  /[\\/]\.git[\\/]/,
]

/**
 * @param {object} [options]
 * @param {string} [options.app]    the app's source directory, for the `~` alias (default 'src')
 * @param {string} [options.css]    the app's Tailwind 4 CSS entry; set it on Tailwind 4, leave it out on Tailwind 3
 * @param {string|false} [options.componentsDts]   where to write the component types (default `<app>/types/layer-components.d.ts`)
 * @param {string|false} [options.autoImportsDts]  where to write the auto-import types (default `<app>/types/layer-auto-imports.d.ts`)
 * @param {'all'|'layer'} [options.autoImport]     auto-import in the app's files too, or in the layer's only (default 'all')
 * @param {string} [options.root]   the layer to use, for editing a local checkout live (default: this package)
 */
// A layer component's unscoped <style> block may style bare elements (UxTableList:
// `td { padding … }`). Under Tailwind 3 a utility on the element (`p-0`) beats such a rule,
// a class outweighing an element. Under Tailwind 4 utilities live in a cascade layer, and a
// rule outside any layer beats every layered rule, so the cell's own `p-0` was ignored. A
// top-level rule whose selectors name no class, id, attribute or pseudo-class moves into
// `@layer base`, below the utilities: the Tailwind 3 outcome. Scoped blocks are left alone
// (their attribute selector outweighs a utility on both versions), as are rules with a class.
export function layerBareElementRules(code) {
  const bare = []
  let kept = ''
  let depth = 0
  let start = 0
  let i = 0
  while (i < code.length) {
    const c = code[i]
    if (c === '/' && code[i + 1] === '*') {
      const end = code.indexOf('*/', i + 2)
      i = end === -1 ? code.length : end + 2
      continue
    }
    if (c === '"' || c === "'") {
      let j = i + 1
      while (j < code.length && code[j] !== c) j += code[j] === '\\' ? 2 : 1
      i = j + 1
      continue
    }
    if (c === '{') depth++
    else if (c === '}') {
      depth--
      if (depth === 0) {
        const rule = code.slice(start, i + 1)
        const prelude = rule.slice(0, rule.indexOf('{')).replace(/\/\*[\s\S]*?\*\//g, '').trim()
        const isBare = prelude && !prelude.startsWith('@') && prelude.split(',').every((sel) => !/[.#[:]/.test(sel))
        if (isBare) bare.push(rule.trim())
        else kept += rule
        start = i + 1
      }
    } else if (c === ';' && depth === 0) {
      // a top-level statement (@import, @reference): keep it where it is
      kept += code.slice(start, i + 1)
      start = i + 1
    }
    i++
  }
  kept += code.slice(start)
  return bare.length ? `${kept}\n@layer base {\n${bare.join('\n')}\n}\n` : code
}

export function qpointLayer(options = {}) {
  const root = options.root ? resolve(options.root) : LAYER_ROOT
  const app = resolve(options.app ?? 'src')
  const css = options.css ? resolve(options.css) : null
  const inLayer = (id) => id.startsWith(root + sep) || id.startsWith(root + '/')

  const layerFiles = new RegExp('^' + root.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\\\\/](?!node_modules[\\\\/])')

  return [
    {
      name: 'qpoint-layer:config',
      config: () => ({
        resolve: {
          alias: [
            { find: /^\$layer(?=\/|$)/, replacement: root },
            { find: /^~(?=\/)/, replacement: app },
          ],
          // one Vue, even when the layer is a linked checkout with its own node_modules
          dedupe: ['vue'],
        },
        // The layer is source, not a dependency to pre-bundle: a pre-bundled entry (such as
        // /inertia) would carry its own copy of the composables it imports, and their state
        // (the colour scheme) would exist twice in dev.
        //
        // Its one CommonJS dependency still has to be pre-bundled, or the browser is handed
        // a file with no default export the first time a page draws a UxCodeBlock.
        optimizeDeps: {
          exclude: ['@qpoint-io/q-nuxt-layer'],
          include: [
            'core',
            'languages/markdown',
            'languages/yaml',
            'languages/bash',
            'languages/json',
          ].map((entry) => `@qpoint-io/q-nuxt-layer > highlight.js/lib/${entry}`),
        },
      }),
    },

    // Tailwind 4 compiles each <style> block alone, so a block that uses @apply
    // has to be told where the theme is. Tailwind 3 needs nothing.
    css && {
      name: 'qpoint-layer:style-reference',
      enforce: 'pre',
      // This has to run before Tailwind reads the block, so it must come first in `plugins`.
      configResolved(config) {
        const names = config.plugins.map((p) => p.name)
        const me = names.indexOf('qpoint-layer:style-reference')
        const tailwind = names.findIndex((n) => n.startsWith('@tailwindcss/vite'))
        if (tailwind !== -1 && tailwind < me) {
          throw new Error('[qpoint-layer] put ...qpointLayer() before tailwindcss() in `plugins`: the layer has to point each <style> block at the theme before Tailwind compiles it.')
        }
      },
      transform(code, id) {
        if (!inLayer(id) || !id.includes('type=style')) return
        const layered = id.includes('scoped=') ? code : layerBareElementRules(code)
        const out = layered.includes('@apply') ? `@reference ${JSON.stringify(css)};\n${layered}` : layered
        return out === code ? undefined : { code: out, map: null }
      },
    },

    AutoImport({
      imports: ['vue'],
      dirs: [join(root, 'composables'), join(root, 'composables/slot'), join(root, 'utils')],
      include: options.autoImport === 'layer'
        ? [layerFiles]
        // `?v=` is how Vite's dev server names a file it serves from node_modules
        : [/\.[jt]sx?$/, /\.[jt]sx?\?v=/, /\.vue$/, /\.vue\?vue/, /\.vue\?v=/, /\.vue\.[tj]sx?\?vue/],
      exclude: SKIP,
      dts: options.autoImportsDts ?? join(app, 'types/layer-auto-imports.d.ts'),
      vueTemplate: true,
    }),

    Components({
      dirs: [],
      resolvers: [LayerResolver(root)],
      include: [/\.vue$/, /\.vue\?vue/, /\.vue\.[tj]sx?\?vue/, /\.vue\?v=/],
      exclude: SKIP,
      dts: options.componentsDts ?? join(app, 'types/layer-components.d.ts'),
    }),
  ].filter(Boolean)
}

export default qpointLayer
