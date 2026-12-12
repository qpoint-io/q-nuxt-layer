// Cuts assets/css/shared.css into the two files a Tailwind 4 app imports
// (design c180). shared.css stays the source: edit it, then run
//
//   npm run css:tw4          writes assets/css/tailwind4/{rules,base}.css
//   npm run css:tw4 -- --check   fails if they are out of date
//
// Tailwind 4 has no `@tailwind base/components/utilities` lines, and an app
// with pages of its own must be able to take the layer's classes without the
// layer's element rules (body, input, select, label), so those are a file of
// their own: rules.css is everything but `@layer base`, base.css is `@layer base`.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import postcss from 'postcss'

const css = join(dirname(fileURLToPath(import.meta.url)), '../assets/css')
const root = postcss.parse(readFileSync(join(css, 'shared.css'), 'utf8'))

const head = (what) => `/* GENERATED from shared.css by scripts/build-tailwind4-css.mjs. Do not edit: edit shared.css and run \`npm run css:tw4\`.\n   ${what} */\n\n`
const rules = postcss.root()
const base = postcss.root()

root.each((node) => {
  if (node.type === 'comment') return
  if (node.type === 'atrule' && (node.name === 'import' || node.name === 'tailwind')) return
  if (node.type === 'atrule' && node.name === 'layer' && node.params.trim() === 'base') base.append(node.clone())
  else rules.append(node.clone())
})

const files = {
  'tailwind4/rules.css': head('The shared class rules and transitions: everything in shared.css but its element rules.') + rules.toString().trim() + '\n',
  'tailwind4/base.css': head('The shared element rules (body, input, select, label): for an app whose pages are the layer\'s.') + base.toString().trim() + '\n',
}

let stale = false
for (const [name, text] of Object.entries(files)) {
  const path = join(css, name)
  if (process.argv.includes('--check')) {
    let now = ''
    try { now = readFileSync(path, 'utf8') } catch {}
    if (now !== text) { stale = true; console.error(`out of date: assets/css/${name}`) }
  } else {
    writeFileSync(path, text)
    console.log(`wrote assets/css/${name}`)
  }
}
if (stale) process.exit(1)
