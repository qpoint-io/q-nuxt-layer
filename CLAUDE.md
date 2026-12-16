# @qpoint-io/q-nuxt-layer — Nuxt Layer

Shared components, design tokens, and CSS for Qpoint projects. Distributed as a Nuxt Layer via npm.

## Package

- Published to **GitHub Packages** as `@qpoint-io/q-nuxt-layer`
- `"main": "./nuxt.config.ts"` — required for Nuxt to resolve the layer from node_modules
- `"exports"` — sub-path exports for non-Nuxt consumers (see [Vue Export](#vue-export-for-non-nuxt-projects) below)
- `"files"` whitelist: `components/`, `composables/`, `plugins/`, `utils/`, `assets/`, `tokens/`, `tailwind.config.js`, `nuxt.config.ts`, `vue/`

## Shared Components

### UX Components (`components/ux/`)

Auto-imported with the `Ux` prefix:

| Component | Description |
|-----------|-------------|
| `UxButton` | Filled/stroke variants, loading spinner |
| `UxInput` | Form wrapper with label, hint, error, help modal |
| `UxModal` | Headless UI dialog with transitions (peer dep: `@headlessui/vue`) |
| `UxCommandPalette` | Command palette: ⌘K (Ctrl+K off a Mac) opens a modal box; type to filter, Enter runs. Lists what pages registered (`useCommands`, `UxCommand`) unless given `commands`; `hotkey`, `shortcuts`, `recentCount`; emits `commandTriggered(text)`. Mount one per app |
| `UxCommandPanel` | The palette's box and list, inline: fuzzy matching with bold letters, shortcut chips, Recent first, "No matching commands" / "No commands on this page"; APG combobox |
| `UxCommand` | A page's command, in its template: `text`, `shortcut?`; registered while mounted, emits `commandTriggered` when run |
| `UxToggle` | CSS toggle switch, 5 size variants |
| `UxTag` | Removable chip, grape/warn variants |
| `UxCopyBtn` | Copy-to-clipboard with visual feedback |
| `UxClose` | Small X button (used by Modal, Message) |
| `UxCheckbox` | Label wrapper for native checkbox |
| `UxMessage` | Toast notification with close button |
| `UxIcon` | Dynamic SVG loader (project provides icons) |
| `UxLabelText` | Two-line display: small grey label + bold value |
| `UxSimpleSelect` | Minimal borderless native `<select>` with v-model |
| `UxSelect` | Bordered native `<select>` form control with theme-aware caret |
| `UxSelectInline` | Borderless inline view switcher: current label + small primary caret over an invisible native `<select>`; `options {value,label}[]`, v-model, `ariaLabel`; `inherit` takes the surrounding type (a DataMachine `#title`) |
| `UxCardLink` | Card-as-link with grape hover border; static card when no `to` |
| `UxBackLink` | Standard "← Back to X" link for detail pages |
| `UxCode` | Inline code span (mono, grey chip, 0.9em); `warn` tone |
| `UxCodeBlock` | Code block with copy button, optional collapse, dark/light themes, optional `lineNumbers` gutter, optional `lang` syntax highlighting (markdown/yaml/bash/json) |
| `UxFileTree` | Explorer-style file tree from `{ path, …meta }[]` (folders built from the paths): chevrons, file-type glyphs, compact rows, selected row; v-model path + `select`; `#adornment` per file; roving-focus keyboard |
| `UxEditorFrame` | Small editor window: `#tray` left (sunken, `trayLabel`), tab strip (`tabs` + v-model, or `#tabs` / `#tab`) with `#toolbar` at its right, content in the default slot |
| `UxPill` | Read-only toned badge (grape/leaf/grey/warn) |
| `UxFilterGroup` | Toggle-button filter/switcher group (single, multiple, required modes) |
| `UxTabGroup` | Joined-segment tab switcher with heavy underline and right-action slot |
| `UxTable` | Static doc table styling slotted thead/tbody (line/band variants) |
| `UxPageTitle` | Page header: optional breadcrumb trail + large title, hairline underline; `right`/`far-right`/`chin`/`chin-right` slots, `backText` + `@back`. Nuxt-only (`<NuxtLink>`) |
| `UxStickyBand` | Backing strip behind the page's pinned controls (c104): mount once at the top of the layout's content column; shows (page tone + hairline, `--q-sticky-top` tall) while a band member is pinned, transparent at rest. See `useStickyBand` |
| `UxOverflowX` | Horizontal scroll only when needed (c104): wrap a table instead of a hand-rolled `overflow-x-auto` div. Fits → no overflow, so sticky table headers pin to the page; overflows → scrolls sideways and resets `--q-sticky-top` inside |
| `UxCombobox` | A text input with a filtered suggestion list: choose from a catalog or type any value; grouped options, `detail` beside each, `inline` (sizes to its text inside a sentence row) and `mono`; v-model changes on commit only. From design c165 (the Rule Kit's field picker) |
| `UxJsonTree` | Collapsible JSON tree, extracted from qdash's `lib/JsonTree.vue`: containers open to `expandedDepth`, child-count badges, an oversize root falls back to text; `marks` (tinted rows with notes), `missing` (dashed rows for paths the record lacks), `selected` + `select`. From design c165 |
| `UxCodeEditor` | A textarea over a painted copy of its text (Kamal's rulekit playground editor, ported): line numbers, `segments` and `marks` from the consumer, `errorAt`, a completion menu (`complete(value, caret)`); exposes `focus()` and `setSelection()`. Language-agnostic: the consumer paints. From design c165 |
| `UxSvgPlate` | White backing plate for art drawn only for light backgrounds (blog diagrams, third-party logos, archive exports): transparent in light, white under `.dark` or a `provideThemeMode('dark')` context. Fills its container width, art scales to fit; width cap, inset and corners are the consumer's Tailwind classes (`max-w-3xl p-2 rounded-6`); `src` renders an `<img>` (use it for Illustrator exports — their `.cls-N` styles leak when inlined), else the default slot |

### Rule Kit (`components/rule/`, logic in `utils/rulekit/`)

Design c165 (2026-11-23): one rulekit rule as one string, written at three levels (chips, builder, source) and explained in its host's words, on the sensor's own rule engine. Every component takes the rule as a string (v-model where it edits) and reads one **context** from its host: the fields and their types, the functions and macros, the words for each status, and the limits of the host's engine. **The layer ships no engine** (c165 C2): the consumer provides one, built from rulekit's WASM bridge, with `app.provide(RULE_ENGINE, createEngine(loadBridge))` (or `provideRuleEngine(engine)` in a subtree); components read it with `useRuleEngine()`. Without one, RuleText still draws (a lexer paints it) and the editing components say the engine is missing. Import the logic explicitly from `$layer/utils/rulekit/<file>` (it is not auto-imported).

| Component | Description |
|-----------|-------------|
| `RuleText` | A rule as highlighted text, inline or `block`; with a `trace`, each condition tinted by its status |
| `RuleStatus` | One of the six statuses (passed, failed, missing, error, pruned, unknown) as a mark and the host's word; `pill`, `markOnly` |
| `RuleSentence` | The rule in plain words, by template from its tree ("A file written, where file.name is production.yaml.") |
| `RuleFieldPicker` | A field from the context's catalog (only the fields the rule's kind carries), on UxCombobox; a typed path is allowed |
| `RuleOperatorPicker` | The operators that fit a field's type, in plain meaning, narrowed by the context's limits |
| `RuleValueInput` | One input that follows the field's type: text, number, flag, a list for `in`, a pattern with flags, another field |
| `RuleCondition` | One row, field · operator · value, with the record's value, can't tell, a type mismatch, the lint's word. Inside RuleBuilder only |
| `RuleGroup` | And/or groups, nested, negated, dragged; offers only what the host's engine runs. Inside RuleBuilder only |
| `RuleBuilder` | The rule as a tree (v-model); the kind first when the context has kinds; `record` evaluates it, `limits` constrains it; every edit checked by the engine |
| `RuleChips` | The bar form: a flat and of is / is not / one of as chips; whatever else as one chip of its own text (`open`); `format-value` for ids shown as names |
| `RuleEditor` | The source on UxCodeEditor: engine-painted, catalog completion, the syntax error at its place, the lint underlined, format, undo/redo |
| `RuleSyntaxCard` | The cheat sheet in a popover, with the context's own functions and macros |
| `RuleVerdict` | A result in the host's words: the status, then the context's sentence (the fields a can't-tell lacked, an error's reason); `lg` / `md` / `sm` |
| `RuleWhy` | The conditions that decided a result, one or two lines, each with what the record held and a mismatch said as itself; `inline` for a row; `omitKind` leaves out the kind's own guard in a list whose rows say their kind |
| `RuleTrace` | The steps as a read-only tree with statuses: the deciding path open, the rest folded ("didn't decide", "not checked"); `open="all"` |
| `RuleRecord` | The record as what the rule read (values, statuses, descriptions; missing fields as empty rows), the whole record a tab away (`#record` slot, or `editable` JSON) |
| `RuleCases` | Named records with expected against now: changed ones marked, "9 of 11 as expected"; v-model the chosen case |
| `RuleCheck` | Rule, record and how one decided the other, at three sizes (`line`, `card`, `bench`); a recorded `trace` wins over evaluating here; `omitKind` on the line. Kamal's playground, recomposed |

`utils/rulekit/`: `engine.ts` (the bridge's protocol and `createEngine`), `inject.ts`, `useRule.ts` (the state behind any rule), `useCheck.ts` (the state behind a check: rule + record or a recorded trace → steps, why, reads), `deciding.ts` (the steps with the deciding path, a condition's reads and mismatch), `context.ts` and `case.ts` (the host's protocol), `operators.ts`, `chips.ts`, `words.ts`, `lint.ts`, `paint.ts`, `status.ts`, `builder.ts`, `filter.ts`, `useRuleFilter.ts`; and Kamal's `ast.ts`, `complete.ts`, `rule-model.ts`, `source-map.ts`, `highlight.ts`, ported unchanged from rulekit's `demo/src/lib` at `e463bae` (design's `scripts/c165-rulekit-check.mts` fails if they drift). Docs and demos: design's `/components/rule`.

### Session (`components/session/`)

Design c180: app.qpoint.io's sign-in, as looks only. The consumer owns the request (Firebase there, an Inertia form in qplane); nothing here routes, posts or names a host. Every optional part renders nothing when not given.

| Component | Description |
|-----------|-------------|
| `SessionFrame` | The signed-out page: the Qpoint mark above a raised card on the sunken tone; `title` / `#title` heads the card; `#logo`, `#footer` |
| `SessionSignIn` | The form: `v-model:email`, `v-model:password`, `v-model:remember` (checkbox only when bound), `errors` per field, `processing`, `sso`, `heading` ('Welcome Back'; '' omits), `submitLabel`; emits `submit`. `#oauth`, `#sign-up`, `#forgot` (each under an "or" rule), `#notice` |
| `SessionOauth` | Provider buttons for `#oauth`: `providers` (none by default), `busy`, emits `select(provider)` |
| `SessionOauthButton` | One "Sign in with …" button: `provider` (google, github, microsoft) picks mark and label; `busy`; `#image`, default slot |

### Icons (`components/icon/`)

Auto-imported with the `Icon` prefix. `.ts` files use Vue render functions; `.vue` files use templates. Consumer projects can override any icon by defining a local component with the same name.

| Component | Style | Description |
|-----------|-------|-------------|
| `IconArrowHead` | fill | Small chevron arrow |
| `IconArrowRight` | fill | Right-pointing arrow |
| `IconArrowUp` | stroke | Up arrow with stem |
| `IconArrowUpRound` | fill | Rounded up arrow / caret |
| `IconCheck` | stroke | Checkmark |
| `IconCheckFat` | fill | Bold checkmark |
| `IconCopy` | stroke | Copy / clipboard |
| `IconDash` | fill | Horizontal dash |
| `IconDns` | stroke | DNS indicator lines |
| `IconDownArrow` | fill | Down-pointing dropdown arrow |
| `IconEdit` | fill | Pencil / edit |
| `IconExclaim` | stroke | Exclamation mark |
| `IconExternalLink` | stroke | External link arrow |
| `IconJoin` | fill | Join / connect |
| `IconLogo` | fill | Qpoint logo |
| `IconNo` | stroke | Prohibition circle |
| `IconPlus` | fill | Plus sign |
| `IconPlusFat` | fill | Bold plus sign |
| `IconSearch` | stroke | Magnifying glass |
| `IconSpinner` | stroke | Loading spinner (animate with `animate-spin`) |
| `IconTrafficSource` | fill | Traffic source globe |
| `IconTriangle` | fill | Warning triangle |
| `IconView` | fill | Eye / visibility |
| `IconX` | stroke | Close X |
| `IconXBig` | stroke | Large close X |

### Health Components (`components/health/`)

Auto-imported with the `Health` prefix:

| Component | Description |
|-----------|-------------|
| `HealthDial` | SVG gauge dial with gradient stops and animated pointer |
| `HealthDialSummary` | Wraps HealthDial in circular card with status message |
| `HealthSummaryItem` | Category row with severity dot and message |
| `HealthScanning` | Rounded pill with slots for metrics and icon |

### Security Components (`components/security/`)

Auto-imported with the `Security` prefix:

| Component | Description |
|-----------|-------------|
| `SecurityDataFlow` | Data flow visualization |
| `SecurityPolicyCard` | Policy card display |
| `SecurityPolicyRibbon` | Policy ribbon header |
| `SecurityPolicySkin` | Policy skin wrapper |
| `SecurityViolationsTable` | Violations table |
| `SecuritySeverity` | Severity badge (circle + label) |

### Policy Components (`components/policy/`)

Table-cell building blocks for policy-enforcement UIs (extracted from design's c54 Policy & Enforcement v2 mock), auto-imported with the `Policy` prefix:

| Component | Description |
|-----------|-------------|
| `PolicySummaryCell` | Toggle + name + description + Details link + Beta pill (left table column) |
| `PolicyModeSelect` | A policy's mode in one line: on/off switch + Observe / Enforce with icons; `inactive` (`disabled` greyed · `hidden`), `selection` (`pill` · `underline`), `size`, `bordered`, `enforceable`; value stays `off` · `observe` · `enforce` (design c185) |
| `PolicyValueSelect` | Value set at this cascade level: minimal select (UxSimpleSelect) + Config.. + optional ✕ (`deletable` → `delete`); compose ⊕ outside |
| `PolicyOverrideStack` | Inherited cascade value: purple label + dashed "+ Override" button |
| `PolicyCoverageCell` | Framework coverage cell: Required + ✔ Active / red ! Required / dash |
| `PolicyCompletenessCell` | Mini progress bar over "84% · 14 / 18 · Controls" |

### Agent Components (`components/agent/`)

Auto-imported with the `Agent` prefix:

| Component | Description |
|-----------|-------------|
| `AgentAvatar` | Inline identity chip: agent logo + name. `name` resolves against the known-agent registry (`components/agent/registry.js`) for logo + canonical label; unknown agents get the generic mark + raw name. `label` prop overrides shown text |
| `AgentLogo*` | One SFC per known agent under `components/agent/logo/` (Claude, Codex, Copilot, Cursor, Gemini, Goose, Grok, Ollama, Openclaw, Opencode, Openhands, Windsurf, Zed, Aider, Devin, Pi) + `AgentLogoGeneric` fallback spark. Alias matching handles raw telemetry names ("Claude Code CLI", "cursor-agent", "chatgpt") |

To add an agent: drop a logo SFC in `components/agent/logo/`, import it in `registry.js`, add an entry (order matters — specific entries before general ones).

### Compliance Components (`components/compliance/`)

Auto-imported with the `Compliance` prefix:

| Component | Description |
|-----------|-------------|
| `ComplianceFrameworkIcon` | Framework-kind icon: pass `kind` ("Risk Taxonomy", "Regulation", "Attestation", "Governance", …) and the registry (`components/compliance/registry.js`) picks the icon. Deliberately many-to-one — icons are a small shared vocabulary; unknown kinds fall back to the scale |
| `ComplianceIcon*` | The icon vocabulary under `components/compliance/icon/`: `Warn` (risk taxonomies), `Scale` (regulations/standards), `Ribbon` (attestation/governance). currentColor structure + grey accents |

### Dev Components (`components/dev/`)

Documentation and dev tools, auto-imported with the `Dev` prefix:

| Component | Description |
|-----------|-------------|
| `DevCanvas` | Interactive documentation wrapper with adminProps support |
| `DevFrame` | Labeled container for component examples |
| `DevH` | Section heading with hairline border (font-dev) |
| `DevLabel` | Annotation text (grey-400, text-14) |
| `DevComment` | Code comment text (blue, font-dev) |
| `DevMetaPropsMachine` | Auto-generates UI controls from adminProps object |
| `DevControlSlider` | Range input with label and optional suffix display |
| `DevControlColor` | Hex color text input (6-char format) |
| `DevControlSelect` | Dropdown select with normalized options |
| `DevControlSection` | Collapsible section container with title |
| `DevControls` | Top-level control panel with show/hide toggle |
| `DevPatternCard` | Pattern-doc scaffold: name/description/when slots, live example, copyable code |

### Nav Components

Auto-imported (path-based prefix):

| Component | Dir | Description |
|-----------|-----|-------------|
| `IconNavItem` | `components/icon-nav/` | Icon-led left-nav link: icon slot + collapsible label, route-aware active state (`basePath` match) and grape underline. Nuxt-only (uses `<nuxt-link>`/`useRoute`) |
| `NavVertical` | `components/nav/` | Vertical nav section: optional hairline title above a slot of `NavVerticalItem` links |
| `NavVerticalItem` | `components/nav/` | Vertical-nav link — `<nuxt-link>` (`to`), external `<a>` (`href`), or plain slot; prop-driven `active` and small/medium `size`; `sub` treatment (bold italic, tighter rows) inherited inside a `NavVerticalSubmenu`. Nuxt-only |
| `NavVerticalSubmenu` | `components/nav/` | A `NavVertical` row that owns child rows: a parent row (link with `to`/`href`, toggle button otherwise) above a hairline-railed list of child `NavVerticalItem`s. The list opens when the route is under `match` (defaults to `to`, segment-aware); `v-model:open` overrides. Nuxt-only (`useRoute`) |

### Data Components (`components/data/`)

Auto-imported with the `Data` prefix. The chart family below shares one color file, `components/data/palette.js` (token-role resolver, donut palette, the three validated categorical slots, the grape ordinal ramp); the full list of stat/metric primitives is in `.claude/skills/layer-catalog.md`.

| Component | Description |
|-----------|-------------|
| `DataMachine` | Composition harness for a stat card: title · hairline · description · value/unit/delta · `#title` `#title-right` `#left` `#right` `#below` · italic provenance footer · `:spark`; omit `val` for a device-only card |
| `DataMachineGroup` | Grid for a band of DataMachines — children become 4-row subgrids so value rows align across missing/wrapped descriptions; `grid-cols-*`/`gap-x-*` classes as usual, `rowGap` prop (not `gap-y-*`) between wrapped rows |
| `DataMachineMicro` | A DataMachine shrunk to a summary cell: 14 px bold title · hairline · 20 px value/unit/delta · `#right` device (fills the row) · `#mark` glyph after the title; protocol a strict subset of DataMachine's (`title` `val` `unit` `delta` `deltaUnit` `healthMode` `to`) plus `card` (white, rounded 12, soft shadow; inherited from a `DataIndexSection`); `null` → "—"; the whole card is a NuxtLink with `to`; same 4-row subgrid in a `DataMachineGroup` |
| `DataIndexSection` | One nav section on an index page: 28 px title (a heading, not a link) · lede · dot-separated `links` row (`{ to, label }[]`, or `#links`) · hairline · summary; owns an auto-fill `DataMachineGroup` grid (`minColumn`, default 190) for bare micros, `:grid="false"` hands the slot over; `cards` (default on) makes the micros inside cards and sets 16 px gaps (48 flat); `#title-right`, `#lede`; anchor `id` from the title |
| `DataDonutChart` | Part-to-whole ring with a center slot and swatch legend, `[{ title, percent, html?, color? }]` |
| `DataHistoryGraph` | Per-day unit-block lanes (or bars past ~40 columns), 1–3 series, `{ series, points }` |
| `DataRankedBars` | Ranked-share rows — `[{ label, value, pct, display?, mark?, title? }]` in, one compact `UxPercentBar` per row, each bar the share of the whole (`scale="max"`: top row full); `layout` inline (label column beside) or stacked (label on its own line, full-width bar, share at the right — nothing truncates); row `mark` = status dot, `legend` keys it; fills its container; empty → em-dash |
| `DataSegmentBar` | Horizontal 100 % bar of named segments — values in, normalized; 2 px surface gap; `legend` below/beside/none; `ordinal` one-hue ramp; identity series fold past three into "Other"; empty → hairline track |
| `DataDotStrip` | Readings as marks on one shared numeric axis, a row per configuration, so two or more readings per row stay visible (no averages): `rows [{ label, sub?, values?, points: [{ v, text, shape?, note?, tip? }] }]` or `{ header, when?, note? }` group rows; `domain`, `ticks`; `shape` dot · ring · diamond · square, keyed by `legend`; optional `band { lo, hi }`, `track` (the domain as an outlined whole), `target { v }` (dashed); hover/focus tooltip per mark; label · plot · values columns, stacked under 640 px; empty → em-dash |
| `DataHoverBreakdown` | Pointer-following card breaking a row's number into its items: 28 px one-line title, `metric { label, value }` big in the upper right, tight `lines`, `#summary="{ width }"` (a full-width drawing), then `items` via `#row="{ item, index }"` flowing into columns (`rowsPerCol` ~12, `colWidth`, `colGap` 28) that widen to the window; above the pointer (measured height), else below; no items → a plain tooltip. Sizes to its content (at least the columns), up to `maxWidth` (default: the window), where the title truncates. Render with `v-if` while hovering, pass pointer `x` / `y` |
| `DataSurfacePanel` | Ranked rows + `DataPercentBar` column |
| `DataSurfaceSection` | Chrome around a set of `DataSurfacePanel`s |

## Design Tokens

Canonical source: `tailwind.config.js`. fontSize replaces Tailwind defaults (at theme root, not extend).

- **Grape** (#895AE8) — 12-step scale, primary/interactive
- **Leaf** (#58E392) — 4-step scale, success/positive
- **Grey** (#949494) — 13-step scale, neutral
- **Semantic** — error, warning, success, info, warn
- **Typography** — Inter (sans), Geist Mono (mono), rigid-square (dev)
- **Spacing** — px8 through px64
- **Border radius** — 1px through 32px

## Layer Architecture

- `nuxt.config.ts` uses `join(currentDir, 'path')` with absolute paths — works from both sibling directories and node_modules
- `tailwindcss.cssPath: false` — @tailwind directives are in `shared.css`
- `components/` and `composables/` are explicitly registered via `components.dirs` and `imports.dirs`
- `utils/` is not registered for auto-import by this config (Nuxt's own scan covers its top-level files); nested modules such as `utils/rulekit/` are imported explicitly through the `$layer` alias. Tailwind scans `utils/` too, since the Rule Kit's paint and status classes live there
- Tailwind plugins (`@tailwindcss/forms`, `tailwindcss-animation-delay`) are dependencies (not devDeps) so they resolve from the package directory

## Two Hosts: Nuxt and Inertia (design c180)

The layer has two ways in. Nuxt apps (design, bob-wire, www, qdash) `extends` it, as before. A plain Vite app on Inertia (qplane) uses three entries:

| Entry | What it does |
|---|---|
| `@qpoint-io/q-nuxt-layer/vite` | `qpointLayer({ app, css })`: finds components by name with Nuxt's own naming rules, auto-imports Vue's functions and the layer's composables, sets `$layer` and `~`, and on Tailwind 4 points each `<style>` block at the app's CSS entry. It goes **before** `tailwindcss()` in `plugins`. |
| `@qpoint-io/q-nuxt-layer/inertia` | `app.use(layerInertia)`: links are Inertia Links, the path is the page's URL, navigation is an Inertia visit, and the saved light/dark choice is applied. |
| `assets/css/tailwind4.css` | Tokens, the shared class rules, the theme beside Tailwind's own scales (`tailwind.coexist.config.js`), and the layer's files as a class source. No element rules. `tailwind4.base.css` adds those (body, input, select, label, the forms reset) for an app whose pages are the layer's. |

**The rule for components:** never name a framework. No `NuxtLink`, `useRoute`, `useRouter`, `useHead`, `import.meta.client` or `import.meta.dev` in `components/`, `composables/` or `utils/`.

| Need | Use |
|---|---|
| A link to a page | `<UxHostLink :to>` (`to` is a path or `{ path, query, hash }`; `fallback="div"` for an element that is only sometimes a link) |
| The current path | `const { path, matches } = useHost()` |
| Go to a page | `useHost().navigate(to)` |
| Document head | `useHost().head({ title, link })` |
| Client only | `typeof window !== 'undefined'` |
| Dev only | `import.meta.env.DEV` |

A host states its answers once as a `HostAdapter` (`composables/useHost.ts`): `plugins/host.ts` for Nuxt, `inertia/index.ts` for Inertia, and a plain `<a href>` when neither is installed.

**Tailwind 3 and 4.** Nuxt consumers build on Tailwind 3, qplane on Tailwind 4, so the layer uses only utilities both accept: `shrink-0` and `grow` (not `flex-shrink-0`, `flex-grow`), `text-ellipsis` (not `overflow-ellipsis`), `bg-black/25` (not `bg-opacity-*`, `ring-opacity-*`).

**Generated files.** `assets/css/tailwind4/{rules,base}.css` are cut from `shared.css` by `npm run css:tw4` (edit `shared.css`, then run it; `-- --check` fails when they are stale). `tokens/semantic.d.mts` is written by `npm run tokens`.

## Vue Export for Non-Nuxt Projects

Components in `vue/` are barrel exports that re-export from `components/` — allowing plain Vue 3 + Vite projects (like qflow and qmap) to import without Nuxt:

```js
import { ControlSlider, DevControls } from '@qpoint-io/q-nuxt-layer/vue'
import { ControlSection } from '@qpoint-io/q-nuxt-layer/vue/dev-controls'
```

- Components are raw `.vue` SFCs — consumers compile them via `@vitejs/plugin-vue`
- No build step in this package; zero-build philosophy preserved
- Components in `vue/` must use explicit `import { ref } from 'vue'` (no Nuxt auto-imports)
- Scoped CSS only (no Tailwind dependency required for consumers, though Tailwind is OK to use)
- Sub-path exports defined in `package.json` `"exports"` field

**Adding new exportable components:**
1. Create the component in `components/` (follows Nuxt auto-import naming)
2. Re-export from the appropriate `vue/` barrel file
3. Update `vue/index.js` if adding a new group

## Consumer Integration

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  extends: ['@qpoint-io/q-nuxt-layer'],
})
```

- Consumer's tailwind.config can extend/override tokens (deep merge)
- Local components with same name override layer components (Nuxt auto-import priority)
- Consumer's own CSS needs its own `@tailwind` directives if using `@layer` blocks
- To detach: copy needed files locally and remove the `extends` line

## Releasing

All consumers declare `"@qpoint-io/q-nuxt-layer": "latest"` and install from **GitHub Packages** (the `file:` tarball flow is retired). A release is: bump → tag-push (CI publishes) → refresh consumer lockfiles.

### Full release steps

```bash
# 1. Bump version
npm version patch --no-git-tag-version   # or minor/major — updates package.json + package-lock.json

# 2. Commit, tag, push
git add package.json package-lock.json
git commit -m "v<version>: <summary>"
git tag v<version>
git push && git push --tags # Tag push triggers .github/workflows/publish.yml

# 3. Refresh consumer lockfiles (after CI publishes — check Actions)
./scripts/update-consumers.sh   # runs `npm update @qpoint-io/q-nuxt-layer` in each consumer
```

### Why the lockfile refresh?

npm resolves `"latest"` at install time and pins the result (version + integrity) in each
consumer's lockfile — it does **not** float. `scripts/update-consumers.sh` re-resolves the
pin in design, bob-wire, app.qpoint.io, www.qpoint.io, and qcontrol's qdash UI. Requires
`GITHUB_TOKEN` (read:packages) in the environment. Commit the lockfile changes in each
consumer repo.

### Important

- The registry install is **not used for local dev** when `NUXT_LOCAL_LAYER=1` is set — layer changes are live via HMR; the published version matters for CI/production builds and TypeScript resolution
- A stale `components/.nuxt/` or `components/node_modules/` dir will get packed into the publish (the `files` whitelist ships `components/` wholesale) — delete them if they appear

### Migration notes — v0.9.45 (PolicyModeSelect, 2026-12-16)

- **New `PolicyModeSelect`** (`policy/ModeSelect.vue`) with two icons, `observe` and `enforce` (design c185): a policy's on/off switch with Observe / Enforce beside it. The value is still `off` · `observe` · `enforce`. Additive.
- **Fix:** `PolicyTag`'s name stays dark in dark mode; it was near-white on the light pill.

### Migration notes — v0.9.44 (design c180: the host's packages are no longer peers, 2026-12-12)

- **`nuxt`, `@inertiajs/vue3`, `unplugin-auto-import` and `unplugin-vue-components` are not peer dependencies any more.** GitHub Packages drops `peerDependenciesMeta` from what it serves, so 0.9.43's optional peers were installed into every consumer on a fresh resolve (Inertia into a Nuxt site, Nuxt into the console). Each host installs its own; README § Peer Dependencies lists them. No consumer change required; a consumer that took 0.9.43 can drop the extra packages by re-resolving.
- **Fix: a busy `SessionOauthButton` is disabled**, so the keyboard cannot press it either (it only ignored the mouse).

### Migration notes — v0.9.43 (design c180: a second entry for Vite apps, the host adapter, the session components, 2026-12-12)

- **Nuxt consumers: no change required.** `plugins/host.ts` installs the Nuxt answers, so every component that linked or read the route behaves as before.
- **New `useHost()` and `UxHostLink`.** Components no longer name `NuxtLink`, `useRoute`, `useRouter` or `useHead`. New layer components do the same: see "Host adapter" above. `UxLink` (the styled text link) is unchanged.
- **New entries for a Vite app** (the console, qplane, on Inertia and Tailwind 4): `@qpoint-io/q-nuxt-layer/vite` (`qpointLayer({ app, css })`, placed before `tailwindcss()`), `/inertia` (the host adapter), `assets/css/tailwind4.css` and the opt-in `tailwind4.base.css`, and `tailwind.coexist.config.js`. `npm run css:tw4` rebuilds the two CSS files after a token or `shared.css` change.
- **Utilities Tailwind 4 removed were rewritten** to forms both versions accept (`bg-opacity-*`, `flex-shrink`, `flex-grow`, `overflow-ellipsis`). The look under Tailwind 3 is the same.
- **New `SessionFrame`, `SessionSignIn`, `SessionOauth`, `SessionOauthButton`** (`components/session/`): app.qpoint.io's sign-in card without its auth. The consumer owns the request.

### Migration notes — v0.9.42 (design c177 command palette, 2026-12-05)

- **New `UxCommandPalette`, `UxCommandPanel`, `UxCommand` and `useCommands()`.** Mount one `<UxCommandPalette />` per app (design: `app.vue`, inside `<ClientOnly>`). A page offers a command with `<UxCommand text="Show Fidelity Slider" @command-triggered="…" />`, or `useCommands().register([...])` and `onCommand(fn)` in script. ⌘K / Ctrl+K opens it on every page; a command's `shortcut` (`'mod+shift+f'`, `mod` = ⌘ on a Mac, Ctrl elsewhere) runs it while the palette is closed. Nothing changes for apps that don't mount it.
- **Found while building:** `shared.css` styles every `input[type="text"]` (border, surface) with a selector that outranks utilities; a borderless input needs `!border-0 !bg-transparent`, as UxCommandPanel's does.

### Migration notes — v0.9.41 (the Rule Kit, design c165, 2026-12-04)

- **New:** the Rule Kit, `Rule*` components (twelve in Phase 1, six more in Phase 3) in `components/rule/` and its logic in `utils/rulekit/`; `UxCombobox`, `UxJsonTree` (qdash's `lib/JsonTree.vue`, extracted) and `UxCodeEditor` (Kamal's rulekit editor, ported). All additive.
- **To use the Rule Kit, provide an engine** (`RULE_ENGINE` from `$layer/utils/rulekit/inject`): the layer ships no WASM. Design's lab builds rulekit's bridge with `scripts/sync-rulekit.sh` at the sensor's pin and provides it in `app/plugins/rulekit.ts`.
- qdash can replace `components/lib/JsonTree.vue` with `UxJsonTree` (same props, plus `marks`, `missing`, `selected`); not done here.
- `tailwind.config.js` content now includes `./utils/**/*.{js,ts}`.
- **Phase 2 (the filter as a rule):** `utils/rulekit/filter.ts` (`evaluateRows`, `summarize`, `unknownLine`, `ruleFromQuery` for old `key=value` links) and `useRuleFilter.ts` (a page's rows through one rule, with the count of rows that couldn't be checked); `chips.ts` reads and writes an "is not" with an empty default, `(model ?? "") != "x"`, so a row without the field passes as it does today (`RuleChips` `missing-passes`); `RuleCondition` keeps that default and says so.
- **The qdash port (c165 Phase 2):** `Filter` takes a **rule mode**: pass `v-model:rule` (with `ruleContext`, `ruleSuggest`, optional `ruleRecords`) and the bar draws `RuleChips` in place of the key columns, keeps the `when:` column and the sticky band, and its Filter button opens the new `FilterRuleModal` (the builder with a Source switch and, given records, the draft's count; nothing applies until Apply) in place of `FilterOldManage`. Without `rule` the bar is unchanged. `filterKeyDefs`' `formatVal` still reads a chip's values (`RuleChips` `format-value`). The engine gains `now()`, synchronous `parse`/`evaluate` once the bridge has loaded, for a filter that runs inside a computed list; a context field may be `single` (the host takes one value: the chip replaces). `ruleFromQuery` now writes old `.starts_with` / `.ends_with` / `.contains` params as case-blind patterns (`key matches /^x/i`, `/x$/i`, `/x/i`): on a list, rulekit's `contains` means "has the element" and `starts_with` takes no list, where qdash's filter tested each element's text, and the old grammar ignored case. The Filter button carries `data-filter-open` (its gear icon's inline style makes its text unusable as a hook).
- **Phase 3 (the check):** six components, `RuleVerdict`, `RuleWhy`, `RuleTrace` (with its internal `RuleTraceStep`), `RuleRecord`, `RuleCases`, `RuleCheck` (Line, Card, Bench), and their logic, `deciding.ts` (the deciding path: an and that matched by every item, one that didn't by its first failing item; an or that matched by its first matching branch, one that didn't by every branch it checked; can't-tell by the items that couldn't) and `useCheck.ts`. `RuleStatus` gains `size="lg"`; `case.ts` exports `CaseLike`; `RuleCondition`'s type-mismatch wording moved to `deciding.ts` (`mismatchOf`), unchanged. All additive.
- **Phase 4 (where it lands, design's lab, 2026-11-24):** two additive changes. `stepsOf(ast, tokens, trace, source?)`: with the rule it was parsed from, each step's text is the author's, sliced by its span (the engine's tree prints its own spelling: `matches` comes back as `=~`); `useCheck` passes it. `RuleWhy` and `RuleCheck` (line) gain `omitKind`: in a list whose rows already say their kind, the condition on the context's `kindField` alone is left out when others decided it too.

### Migration notes — v0.9.40 (NavJumpPills fits its container, 2026-11-13; UxModal above sticky bands, 2026-11-24)

- **Fix: `UxModal` sits above sticky bands.** Its dialog was `z-[20]` (an arbitrary value), under the pinned page title (`z-30`) and the filter bar's sticky `z-40`, so both painted over any modal opened beside them (the Filter's own manage modal on every qdash page). It is now `z-50`, the same level as qdash's own modals. No consumer change required. Found by design c165 Phase 2 and seen by Mark on a published qdash build (2026-11-24). Published together with the NavJumpPills change below: that commit (b592199) was pushed on 2026-11-13 without its tag, so 0.9.40 first reached the registry with this fix.

- **`NavJumpPills` is never wider than its container.** On a phone a page's pill bar was wider than the screen and the whole page scrolled sideways (design measured it on every cycle report with pills). The bar now has `max-w-full` and scrolls sideways inside its own rounded box when the pills don't fit, with no scrollbar; pill labels never wrap; as the spy moves, the active pill scrolls into view. When the pills fit, nothing changes (design checked its pill pages pixel-identical at 1440, at rest and pinned). Consumers that wrapped the component in their own `overflow-x-auto` row can drop the wrapper.

### Migration notes — v0.9.39 (DataDotStrip, 2026-11-13)

- **New `DataDotStrip`** (`data/DotStrip.vue`) — moved from design's c138 footprint page (`FootprintDotStrip`), where it draws every strobe reading of the native app. See the catalog row. Additive; no consumer change required. The design page's domain words became shapes: a point's `shape` is `dot` (default) · `ring` · `diamond` · `square`, the consumer says what each means in `legend` and in each point's `tip`, and hollow shapes draw first. The row grid is a few lines of scoped CSS (its columns are props), not arbitrary-value classes.

### Migration notes — v0.9.33 (UxSvgPlate drops pad, 2026-10-16)

- **`UxSvgPlate` `pad` removed** — no default padding or radius; set them with Tailwind classes on the component (`p-2 rounded-6`). Shipped the same day as 0.9.32, so only the design site's demo used it.

### Migration notes — v0.9.32 (UxSvgPlate, 2026-10-16)

- **New `UxSvgPlate`** (`ux/SvgPlate.vue`) — see the catalog row. Additive; no consumer change required.

### Migration notes — v0.9.31 (DataRankedBars auto label column, 2026-10-02)

- **`DataRankedBars` `labelWidth` accepts `'auto'`** (inline layout; numbers unchanged, default still 84). Every row shares one grid (each row a subgrid): the label column is as wide as the longest label, capped at 45 % of the device (then truncating), and the bars take the rest. No consumer change required; qdash's bands and tiles all switched to `'auto'` (Mark: "bars flex grow, the rest shrinks to fit content").

### Migration notes — v0.9.29 (design c109 micro cards, 2026-10-02)

- **`DataIndexSection`'s micros are cards** (Mark's pick, preset B of the c109 micro-cards thread at design `/pages/phase3/index-micro-variations`). New `cards` prop, **default on**: every `DataMachineMicro` inside renders as a card by injection — white (`bg-surface`), 12 px corners, 14 px padding, a soft two-layer shadow (a hairline border in dark mode). The grid's gaps follow: 16 / 16 px with cards, 48 / 48 flat; `minColumn` default 180 → 190. The title is 28 px (was 24). `:cards="false"` gives the flat section back.
- **`DataMachineMicro` gains `card`** (Boolean; unset inherits from a surrounding `DataIndexSection`, else flat). In a group the padding insets the subgrid, so value rows still align and a row of cards shares one height. The title is now **14 px bold ink** (was 12 px medium muted).
- **`DataRankedBars` gains `microLabels`** (`'over'` default, unchanged | `'beside'`): with `micro` and not `bare`, `'beside'` draws the top 3 hairline meters each with a 10 px Inter bold name to its left (the label column as wide as the longest label, up to 45 %; `mono` doesn't apply; full label and share in the tooltip). qdash's index roll downs use it.

### Migration notes — v0.9.28 (design c109 index, 2026-10-02)

- **New `DataMachineMicro`** (`data/machine/Micro.vue`) — a DataMachine at summary-cell size for index pages: the same number the listing's machine shows, one altitude up. The protocol is a strict subset of DataMachine's under the same names — `title`, `val`, `unit`, `delta`, `deltaUnit`, `healthMode`, `to`, `#right` — so a machine becomes a micro by deleting props (description, provenance, `#below`, `#left`, `#title`/`#title-right`, `reserve`, `fadeKey`, `valueSize` are gone; a switcher freezes at its default view). New: `#mark`, a glyph after the title that never truncates (the "projected" mark). Fixed scale: title 12 px medium muted (one line, truncates), value 20 px bold, delta at DataMetricTrend `--mini`. **`val: null` renders an em-dash**, not DataMetricValue's padded spinner — never 0 for not-loaded (qdash R31). With `to` the card is a real `NuxtLink` (DataMachine's is a div + `router.push`, because its title slots host controls; a micro has none). Standalone it fills its container; in a `DataMachineGroup` it is the same 4-row subgrid as a DataMachine (empty description cell; an empty 5th cell under `alignFooters`), so the group needed no change and micros and machines can share a band.
- **New `DataIndexSection`** (`data/index-section/`) — the shell around one nav section's micros: title (a heading — c109 Q3: not a link), `lede`, a `links` row of listing doors (`{ to, label }[]`, dot-separated, 13 px medium primary; `#links` replaces it), a hairline, then the summary. By default it wraps the slot in a `DataMachineGroup` of `repeat(auto-fill, minmax(minColumn, 1fr))` columns (rowGap 20, column gap 32), so bare micros align and every section on a page shares one column rhythm; `:grid="false"` renders the slot as-is. The anchor `id` defaults to the slugged title; jumps land under the sticky band (`--q-sticky-top-down` + `STICKY_BAND.jumpGap`, as NavJumpPills). No states of its own.
- **`DataRankedBars` gains `micro` and `bare`** — `micro` is the DataMachineMicro rendering: each row one line (label · share, 11 px) over a 3 px meter (the share of the whole on a `stroke` track); pass the top row only (c100: at small size the problem is selection, not labelling). `bare` (with `micro`) drops the text line — hairlines only, label + share in each row's tooltip — for the top 3 as the shape of the concentration — **the form Mark picked for the index** (2026-10-02); the top row with its label is the alternative. Empty + `micro` → a hairline track (not a second em-dash beside the micro's "—"). Overrides `layout`. Unset, the render is unchanged (only `data-layout` reads `micro` when it is on).
- **`DataDonutChart` gains `hideLegend`** — the ring alone, its legend's words moved to the ring's tooltip and `aria-label`; at `size` 20 / `thickness` 5 it's a micro glyph. Unset, unchanged (no attribute is rendered when false).
- **Micro devices, all existing components:** segment bar → `DataSegmentBar legend="none" :height="8"` (segment titles in the segment tooltips); ranked → `DataRankedBars micro bare` (top 3, Mark's pick) or `micro` (top 1 with its label); donut ok/failed/denied → the segment bar it already is (recommended) or `DataDonutChart hideLegend`; spark → `DataMetricSpark` in a 16 px box, `fillColor="none"` (gaps stay gaps); attention → the count as `val`, `SecuritySeverityTag size="small"` naming the worst severity in `#right`.

### Migration notes — v0.9.27 (design c106 sticky band polish, 2026-10-02)

- **No API change.** The band's backing fades in at its current height (it no longer slides from the top), and in a titled band waits for the title to pin; its height only animates once fully in. The pinned title shrinks on its own clock (`STICKY_BAND.motion.title`, 500ms, published as `--q-band-title`); settling back to rest stays on the band's 1s.
- **Look:** the backing is `surface-sunken-subtle` (a tick off the page: lighter in light mode, darker in dark); the two-layer shadow is 7px at 0.11 + 28px at 0.08; docked pills get 16px below them (`navBottomPad`, was 12).

### Migration notes — v0.9.26 (design c106 sticky title, 2026-10-02)

- **The sticky band grows a title.** `<UxStickyBand title>` runs the two-column band: `UxPageTitle` pins on row 1 beside the filter (15px, hairline kept, back link / `#right` / `#far-right` / `#chin` hidden while pinned) and `NavJumpPills` docks under it as a compact outlined bar; the band compacts once the title pins and nothing in it changes the page's flow. Without `title` the band is c104's (filter and pills side by side) — **existing layouts are unchanged**, apart from a two-layer shadow under the backing and a 400ms fade.
- **To adopt it:** add `title` to the layout's `<UxStickyBand>`, and make `UxPageTitle` a **direct child of the page** — a sticky box can't leave its parent, so a wrapper that sets the title row's height (qdash `PageHeader`'s `min-h-[44px]` box) must go; use the new `rowMinHeight` prop instead. Only the first joined title on a page drives the band.
- **`NavJumpPills` `sticky` now defaults to auto**: it joins whenever a `UxStickyBand` is mounted. Pages that pass `sticky` keep working; `:sticky="false"` opts out.
- **`UxPageTitle`**: new `sticky` (default true — joins a titled band; `false` opts out) and `rowMinHeight`. Outside a band it renders as before.
- **`Filter`**: new `bandCompact` (default true) — drops the label rows and ADD while a titled band is compact.
- **`useStickyBand` API changed**: `useStickyBandMember({ el, top, stuck, enabled })` is gone; members use roles (`claimTitle()`, `registerFilter()`, `registerNav({ top })`) and `useStickyBandScroll(el, onFrame)`. `useStickyBand()` returns `mode`, `look`, `top`, `topDown`, `titleBand`, `showBacking` (and `stuck`, the c104 name), `attach({ title })`, `onFlip(fn)`. Geometry and motion live in the auto-imported `STICKY_BAND` (incl. `upRestyles: false` — scrolling up draws as scrolling down). Consumers that only mounted `UxStickyBand` / `Filter band` / `NavJumpPills sticky` need no change. **After updating, restart dev servers** — Nuxt's auto-import list must drop the removed export.
- **New variables on `<html>`**: `--q-sticky-top-down` (where jumps land), `--q-sticky-row1` (titled band only), `--q-sticky-filter-w`, `--q-band-dur` / `--q-band-ease` / `--q-band-fade`. `UxTableListHeader` eases its pin with the band.

### Migration notes — v0.9.25 (design c103 gap-aware, 2026-10-01)

- **A day not collected draws as a gap, not a zero.** `DataMetricSpark`: a point `{ count: null }` (or a bare `null` entry) keeps its x slot and breaks the line; a filled area closes each unbroken run to the baseline, the stroke runs along the top edge only, and a lone known day between gaps is a dot. Before, `{ count: null }` plotted as 0 and a bare `null` threw. Data without nulls renders byte-identical (`svgMachine.sparkChart` output unchanged; with gaps it also returns `lines`, `segments`, `dots`).
- **`DataHistoryGraph`**: a point with `values: null` or `missing: true` keeps its slot and label, draws no lanes, a faint hatch over the area and a dashed baseline (native title "not collected"); the `hover` payload gains `missing`. `values: null` used to throw. A per-series `null` inside `values` still reads as 0.
- Consumers that zero-filled unknown days to dodge the old behavior should pass `null` instead — a zero is a real quiet day; `null` is "we don't know".

### Migration notes — v0.9.24 (design c104 sticky band, 2026-10-01)

- **`DataTable` table headers pin again.** The always-on `overflow-x-auto` wrapper (since c51) was the thead's sticky container and never scrolled vertically, so no `DataTable` header pinned. The table now sits in **new `UxOverflowX`**, which arms horizontal scroll only while the content is wider than the box (`scrollWidth`, so nested wrappers are seen; absolutely positioned overflow counts too). A table that still overflows scrolls sideways and its header gives up pinning for that case. Replace hand-rolled `overflow-x-auto` wrappers around `UxTableList` with `<UxOverflowX>`.
- **The sticky band** (`composables/useStickyBand.ts`): the global `Filter` and `NavJumpPills` stay sticky where they sit and register with the band, which publishes `--q-sticky-top` on `<html>` (the lowest registered bottom edge + 8px; removed when nothing is registered). It counts every registered control, pinned or not, so it never changes mid-scroll. `useStickyBand()` → `{ stuck }`; `useStickyBandMember({ el, top, stuck, enabled })` for a new kind of member (height = `el.scrollHeight`).
- **`UxTableListHeader`** pins at `var(--q-sticky-top, 0px)` (was `top-0`); `compact` stays `top-0`. Pages without a band are unchanged. Any other vertical scroll box that holds a non-compact table must reset the var (`style="--q-sticky-top: 0px"`) or its header is pushed down inside it — `UxModal` and `UxOverflowX` already do.
- **`Filter` gains `band`** (default off): its pinned bar joins the band. A layout opts in once on its global filter.
- **`NavJumpPills` gains `sticky` + `stickyTop`** (default 8): the component pins itself as a full-row sticky box (z-30, pointer events only on the bar) and joins the band — drop the per-page `sticky top-2 z-30` wrapper (keep its margin as a class on the component) and the sections' `scroll-mt-*`: jumps set `scroll-margin-top: calc(var(--q-sticky-top) + 16px)` on the target, and the spy line follows the band. `offset` now defaults to that (96 without `sticky`, as before). Without `sticky` the root is now an `inline-flex` wrapper around the bar; rendering is unchanged.
- **New `UxStickyBand`**: the backing. Mount once at the top of the layout's content column (inside the relative wrapper that holds the global filter), with negative margins to cover the column padding (`class="-mx-8"`).

### Migration notes — v0.9.23 (design c100 title switcher, 2026-09-30)

- **`DataMachine` gains `#title`** — replaces the title text inside the title element, so the slot keeps the title's type (20 px bold, `titleSize`), the hairline and `DataMachineGroup` alignment. Clicks inside it don't trigger `to`. The `title` prop is no longer required (default `''`). Unused, the title renders exactly as before. A standalone card is now `max-w-full` — never wider than its container (before, a no-wrap child pushed it past its column).
- **`UxSelectInline` gains `inherit`** — drops the 14 px `content-muted` switcher type and takes the surrounding type (size, weight, colour; hover → `primary`), with the caret scaled to it (`0.5em`). Default off: existing switchers are unchanged.
- **New `DataHoverBreakdown`** (`data/HoverBreakdown.vue`) — extracted from design c100 (lever-strip variations, where every lens's row hovers into its people). A fixed, pointer-following card: one-line 28 px title, the main datapoint (`metric`) in the upper right, context `lines` on 16 px leading, a `#summary` slot given the list's full inner `width`, then `items` rendered by `#row` and flowing into columns — down, then across — widening the card up to the window. Placed above the pointer from its measured height (below when there's no room), clamped inside the window; taller than the window it clips (it follows the pointer, so it can't scroll). No emits; render it with `v-if` while hovering and feed it the pointer's `clientX` / `clientY`.
- **`UxPercentBar` gains `outlined`** — the unfilled rest renders as an outlined surface track (rounded, 1 px content outline, surface ground; inverts in dark mode), so the whole and its gap both read. With `solid` + `thin` it's the meter design c100 formalized (black share, outlined white rest). Takes the side-title layout; with no title it's the bar alone. Default off: existing bars unchanged.
- **`DataMachine` gains `fill`** — standalone sizing mode: `fill` takes the width its container gives (`block w-full`), and a filling device in `#right` / `#below` grows with it; the default shrinks to fit the contents (inline-block, `max-w-full`). Inside a `DataMachineGroup` the group's grid sizes the card either way.
- **`DataMachine` gains `reserve`** — `[{ val, unit? }]`, the other values the card may show. They render invisibly in the value's grid cell, so the value slot is as wide as the widest and `#right` never moves when the value changes. Unset, the value group renders exactly as before.
- **`DataMachine` gains `fadeKey`** — when it changes, the description and body (value, `#left` `#right` `#below`, provenance, spark) fade out and back in (out-in, 250 + 250 ms, the 500 ms content transition). The title row stays put, so a title switcher keeps focus. Pass the switcher's value. Unset, nothing fades.
- **The title-switcher pattern** (first instance: design `/pages/phase3/landing-lever-strip-variations`): `<DataMachine …><template #title><UxSelectInline v-model="subject" :options="subjects" ariaLabel="…" inherit /></template></DataMachine>`. Use `#title` when the choice changes what the card *is* (its subject — a lens, a metric); use `#title-right` when it picks a parameter of that subject or how it's *shown* (which harness, a ranking, a window). A subject with a parameter carries both — `#title` the subject, `#title-right` the parameter, shown only while that subject is picked (design: Harness · Claude Code ▾). Option labels must read as titles; pass the switcher's value — subject and parameter — as `fadeKey`. **Size to the domain, not the selection** — switching must change ink and data, never geometry: either the card fills its column (`fill`, or a `DataMachineGroup`) and its device fills the rest, or the card shrinks to fit and its device is given a fixed width; the device sizes its own columns over every option (not the current one). The headline then either takes its minimum width and the filling device absorbs the difference (the default in design — Mark 2026-09-30: the value takes min space, the drawing expands), or `reserve` holds every option's headline so nothing moves at all, at the cost of device width.

### Migration notes — v0.9.22 (design c92 header alignment, 2026-09-26)

- **`UxPageTitle` `#right` is zero-height** — right-slot content (status badges, buttons) no longer sets the title row's height; it bottom-aligns just above the rule (same `pb-1`) and overflows upward. Before, anything taller than the title grew the ruled row and pushed the rule and the page down. Check pages with little room above the title: tall `#right` content now rises into it instead of pushing content down.

### Migration notes — v0.9.22 (design c98, 2026-09-26)

- **New `NavVerticalSubmenu`** (`nav/VerticalSubmenu.vue`): a nav row with children. `#label` is the parent row, and the default slot holds child `NavVerticalItem`s. The parent row is a `NavVerticalItem` link when it has `to`/`href`, and a toggle `<button>` (`aria-expanded`) otherwise. `active` and `size` apply to the parent row. The list shows when `route.path` is under `match` (`string | string[]`, defaults to `to`; segment-aware, so `/inventory` matches `/inventory/models` but not `/inventory-archive`). `open` / `update:open` (v-model) overrides the route. Children hang off a 1px `stroke-strong` rail at the parent's left edge, indented `pl-4`. With no children, no rail renders. `subWeight` (`reg`…`black`, default `med`) and `subSize` (px on the type scale 11–16, default 13) set the children's weight and size. `subGap` (px between child rows, default 1) is **provisional**, a tuning knob to be removed once the spacing is dialed in; don't depend on it.
- **`NavVerticalItem` gains `sub`**: italic, tighter rows, with weight/size/gap from the enclosing submenu (med 13, 1px gap by default: ~23px rows against the default ~30px; the same when forced outside one). It is inherited from an enclosing `NavVerticalSubmenu` by inject; `true`/`false` forces it. Existing call sites are unchanged.

### Migration notes — v0.9.22 (design c95, 2026-09-25)

- **New `UxPopover`** (`ux/Popover.vue`) — trigger + anchored panel on Headless UI Popover (`align`, `side: 'below' | 'above'`, `wide`); `#trigger` scope `{ open }`, default slot scope `{ close }`. Root is `inline-flex`; focus ring inset. Extracted from the design site (c93).
- **New `UxColumnPicker`** (`ux/ColumnPicker.vue`) — checkbox popover that shows/hides table columns: `columns { key, label, locked? }`, v-model = visible keys in catalog order, `minVisible`, `side`; `#trigger` slot (scope `{ open, label, visibleCount, hiddenCount, total }`) replaces the bordered default trigger. Extracted from the design site (c93).
- **New `DataListingBar`** (`data/ListingBar.vue`) — `FilterTriggerBar` with `UxColumnPicker` seated as its last segment. Bar props/emits pass through; `columns` + `v-model:visibleColumns` add the picker (`columnPicker=false` opts out; `columnsLabel`, `side` default `'above'`, `minVisible`); `#end` for further trailing segments. Replace `<FilterTriggerBar>` over a `DataTable` with it and filter the table's `columns` by the visible keys.
- **`DataListingBar` offers only the filter keys its table has a column for** (`restrictKeys`, default true): a column matches a key by its `key` or by the new `Col.filterKey?: string | string[]` (the key(s) a differently named column answers to, e.g. `{ key: 'providers', filterKey: 'provider' }`). A current `filterKey` the table can't answer is replaced by the first offered one (emits `update:filterKey`). One offered key → fixed label, no caret.
- **`FilterTriggerBar` key segment has no focus ring** — the c92 `peer-focus-visible` overlay lit after every mouse pick (Chrome treats a `<select>` as keyboard-focused when clicked); removed.
- **`FilterTriggerBar` gains `#end`** — a trailing hairline-divided segment after the values, scope `{ tone }` (the TONE roles). The overflow clip moved from the bar to its key+values group so a popover from the end segment isn't clipped; end content carries `rounded-r-6` on its own hover/selected surface.
- **`DataTable` gains `#toolbar`** — a control row over the table's right edge (shares the title row when `title` is set; its own row with table gap otherwise), rendered outside the horizontal-scroll box. The canonical seat for `DataListingBar`. **Sort fallback:** when `columns` changes and the sorted column is gone, sort falls back to `initialSort`, else the first sortable column (was: silently unsorted). `Col` type gains `locked?`.

### Migration notes — v0.9.22 (design c92, 2026-09-24)

- **`DataSegmentBar` / `DataRankedBars` fill their container by default** — `width` is `[Number, String]`, default `'100%'` (was 200 / 190 px). A number still pins px; drop fixed widths inside `DataMachine #right` so the device stretches. `DataRankedBars`' `fill` is now just `width="100%"`.
- **`DataMachine`**: `#right` is always `min-w-0 flex-1` (fills the row, 24 px from the value); main row `items-start`; new `#below` slot (full width, above the footer); `val` optional (device-only card); provenance is an italic 12 px footer with a hairline above.
- **New `DataMachineGroup`** (`data/machine/Group.vue`) — wrap a band's grid in it to align value rows across siblings (CSS subgrid). Replace the band's `gap-y-N` class with `:rowGap` (px, default 32).
- **`DataMetricValue` `unit="$"`** renders the `$` before the number (`$331`, `$4.2k`); other units stay suffixes.
- **`DataRankedBars`**: `scale: 'whole' | 'max'`; per-row `mark` (status dot) + `legend` prop; per-row `title` tooltip override; `valuePosition: 'inside' | 'left' | 'right'`; `thin` (6 px bars + compact rows, side values only). Bars are now solid (black / inverted text); labels 12 px, values 10 px; stacked % column fixed 32 px.
- **`UxPercentBar`**: `solid` (content-colored fill, inside title inverted and clipped to the fill), `titlePosition: 'inside' | 'left' | 'right'` (side titles right-aligned in their own column), `thin` (6 px bar, side titles only), `titleSize` (px). Defaults unchanged.
- **`DataDonutChart`**: `align: 'center' | 'left'` (legendBelow only). With `legendBelow` the chart now fills its container and each legend item stays on one line (title · value).
- **Categorical palette** (`data/palette.js`): black · slate · grey (`#121212 #7c93b5 #909090`, dark `#ededed #8ea4c6 #7a7a7a`), was purple · blue · green — every uncolored identity segment and `DataHistoryGraph` series. Fails the dataviz validator's slate↔grey separation; legend + titles carry identity.
- **`UxPill` is now an outlined pill** for every tone: full radius, 1.5 px border (tone-400), tone-300 at 20 % fill, `content` mono bold 13 px text (was tinted text on a tinted chip). `warn` uses `rose-*`.
- **`Filter` / `FilterItem` restyle** (design c92 mock): Config button → **Filter** (gear + text `#2a62b2` on `#e3f0fe`, blank header cell); ADD is a 24 px circle with a 1 px `grey-400` ring and a 14 px `#4c99f8` plus, label `grey-500` on the column-label baseline; key rows 24 px, `grey-500`, not italic; values `#759ac0`, chevrons `#4c99f8`; dividers `stroke-strong`. Non-token hues are CSS vars on `.qf-bar` (scoped style, dark variants). qdash's `GlobalFilterBar` offset is now `-top-10`.
- **`DataMachine` description** is `content-muted` (was `content-subtle`), 2 px under the hairline.

### Migration notes — v0.9.22 (design c92 todos plan 11 follow-up, 2026-09-25)

- **`DataMachine` gains `#title-right`** — a slot on the title row, laid out title · slot with `justify-between` (baseline-aligned), so a control sits at the card's right edge; in a card too narrow for both it wraps under the title, right-aligned and capped at the card width. Clicks inside it don't trigger the card's `to`. Unused, the title renders exactly as before.
- **New `UxSelectInline`** (`ux/SelectInline.vue`) — inline view switcher for a title row or sentence: the current option's label (14 px bold, `content-muted`) + a small primary triangle caret, no box; an invisible native `<select>` stretched over it owns the menu, keyboard and a11y. `options { value, label }[]`, v-model (compared with `===`, any primitive), `ariaLabel` (default "View"). Keyboard-only focus ring; never wider than its container (a long label truncates, the caret stays). Not `UxSimpleSelect` restyled: that one's grey chevron caret ships to many consumers.

### Migration notes — v0.9.22 (design c92 todos plan 12, 2026-09-25)

- **New `UxFileTree`** (`ux/FileTree.vue`) — explorer-style tree (the VS Code explorer look). `files { path, …meta }[]` — folders come from the `/`-separated paths, meta rides along untouched; v-model = the selected file's path; `select` emits the file object; `foldersFirst` (default true; false puts e.g. SKILL.md above `scripts/`); `label` (aria), `empty` text / `#empty`; `#adornment` scope `{ file }` for right-aligned per-file marks (⚙ executable, ○ bundled only). Folders open by default; a selection inside a closed folder opens its ancestors. Keyboard: ↑/↓, Home/End, → expand / step in, ← collapse / step out, Enter/Space select or toggle. File-type glyph by extension (text, script, code, data, image, generic).
- **New `UxEditorFrame`** (`ux/EditorFrame.vue`) — a small editor window with no editor inside: `#tray` (sunken left column, `md:w-60`, optional uppercase `trayLabel`), a tab strip from `tabs` (strings or `{ value, label, title? }`, v-model active; long labels truncate at `max-w-xs`) or `#tabs` / per-tab `#tab`, `#toolbar` at the strip's right end, default slot = content. Stacks under `md`; tray and content scroll on their own; size it from outside. First consumer: qdash Skill detail (UxFileTree tray, UxTabGroup Preview / Source toolbar).
- **`UxCodeBlock` gains `lineNumbers`** — a sticky, unselectable gutter column (a single trailing newline gets no number). Off by default; nothing else changes.
- **`UxCodeBlock` gains `lang`** (plan 12 follow-up, 2026-09-25) — syntax highlighting with **highlight.js core** on a private instance (`newInstance()`, so a consumer's own hljs registrations never mix in), four grammars only: `markdown`/`md`, `yaml`/`yml`, `bash`/`sh`/`shell`/`zsh`, `json`. Markdown: a leading `---` frontmatter block is highlighted as YAML, and fenced blocks in their info-string language (plain when unregistered). Unknown `lang` → escaped plain text; no `lang` → the exact pre-0.9.22 render. `.hljs-*` classes map to tokens in an unscoped `<style>` anchored under `.ux-codeblock-hl` (only the highlighted `<code>` carries it): light = semantic tokens (`primary`, `signal-info`, `content-*`; green is `leaf-600` / `dark:leaf-300`), dark = raw palette on the fixed grey-900 chrome. Copy still copies the raw `code`; the `lineNumbers` gutter stays aligned (token spans never change size). **New dependency: `highlight.js` ^11.12.0** (a `dependencies` entry, like the Tailwind plugins, so it resolves from the layer's own `node_modules` under `NUXT_LOCAL_LAYER=1`; consumers pick it up on the 0.9.22 bump).

### Migration notes — v0.9.21

- **`FilterTriggerBar` restyle** (design c92 trigger-bar): one bordered bar — a key segment whose chevron points into hairline-divided value segments; **"View All" → "All"**; the endcap image and "Add Filter" label are gone. **The root is now full-width and right-aligns the bar** — drop any wrapper that positioned it, and expect it over the right edge of whatever follows. New optional `label` prop (lead-in text, e.g. "Global Filter :"). The key caret + dropdown render only when `filterKeyDefs` has more than one entry. Props and emits otherwise unchanged. `assets/svgs/filter/bar.svg` removed (it was only the old endcap).
- **New `FilterNoMatches`** (`filter/NoMatches.vue`) — the "filtered to nothing" empty state: "No {subject} match the current filter." + a Clear filter button emitting `clear`. **`DataTable` gains an `#empty` slot** that replaces the empty-state text inside the table's own empty chrome (falls back to the `empty` prop).

### Migration notes — v0.9.19

- **New `DataRankedBars`** (`data/RankedBars.vue`) — the *Ranked share* DataMachine preset as a component (design c92 day-series §A; lifted verbatim from qdash's local `RankedBars`). Props `rows [{ label, value, pct, display? }]`, `width` (190), `labelWidth` (84, inline only), `mono` (true), `layout: 'inline' | 'stacked'`. Stacked puts the label on its own line above a full-width bar with the share at the right end, for id-shaped labels (model ids, hostnames, workspace paths) that truncated inline. Empty rows → an em-dash. qdash's `RankedBars.vue` is a shim over it for this release and is deleted in the next. **0.9.20** keys rows by index + label (two rows may share a label).

### Migration notes — v0.9.17

- **`Filter` renders the timeframe again** (design c92 timeframe-always) — a permanent, non-removable `when:` column (a `FilterItem` with the new `removable=false` prop) last before Config, whenever `timeframe` is on (the default) **and** `timeframeOptions` is non-empty. The bar is then never in its "Add Filter" empty state. Consumers that pass options but did not expect a pill: pass `timeframe=false`. `timeframeValue` falls back to the first option's value; the pill shows the option's `label` and emits its `value`.
- **`FilterItem.removable`** (default `true`) — false hides the ✕ and never emits `delete`.

### Migration notes — v0.9.16

- **New `DataSegmentBar`** (`data/SegmentBar.vue`) — the segmented 100 % bar the listing overview bands kept hand-rolling (design c92 listing-viz). Props `items [{ title, value, color?, display? }]`, `width`, `height`, `gap`, `legend`, `ordinal`; `color: 'outline'` draws a bordered empty segment.
- **Shared `data/palette.js`** — `DataDonutChart`'s token-role resolver and palette, `DataHistoryGraph`'s categorical slots and the new ordinal ramp now live in one file. `history-graph/palette.js` re-exports `HISTORY_GRAPH_PALETTE` / `resolveHistoryGraphColor` unchanged, so nothing that imports from there moves; donut and history-graph rendering is byte-identical.

### Migration notes — v0.9.15

- **New `DataSurfaceSection`** (`data/surface-section/`) — the chrome around a set of `DataSurfacePanel`s: "Surface" heading, mono scope caption, lede, anchor id, responsive grid (`columns` 1 / 2 / 3), `#before` slot. Only the shell — panels, bars and links are the consumer's composition (qdash `components/surface/Section.vue` over `/api/surface`, design c92).
- **`FilterKeyDefinition.formatVal`** — optional display-only formatter; `FilterItem` shows `formatVal(val)` in the pill and its suggestions while the URL/API value stays raw (qdash uses it so `?agent=<entity id>` reads as the agent's name). No change for defs without it.

### Migration notes — v0.9.14

- **`Filter` (v2) owns pinning.** The bar is `position: sticky` itself (design c92 / qdash c15): new `stickyTop` prop (px pin offset, default 0), a `_stuck` class + `stuck` emit once it pins, and a `bg-surface-sunken` backing while pinned. It needs a *tall ancestor* to detach within — a title-row slot is not one; mount it in a layout band or the page root (qdash: `GlobalFilterBar` in `layouts/default.vue`). The bar keeps `h-0` so it can sit on a title row without pushing content.
- **Filter v2 colours are tokens now** — the hard-coded hex (`#e0f1ff`, `#add0ed`, `#219bff`, `#0064b8`, `#00559c`) became `blue`/`blue/40`/`blue/10`, `bg-surface`, `border-stroke`, `text-content-*`, so the bar flips in dark mode. Expect a slightly different blue tint on light backgrounds.

### Migration notes — v0.9.13

- **Chrome tweaks visible to every consumer:** `UxAvatar` ring is now `border-2` (was `border-1`); `UxPageTitle`'s underline row has `pb-3` (was `pb-1`). No API change — expect avatars to read slightly heavier and page titles to sit a little higher off their rule.
- **New `filter/*` namespace** — `Filter`, `FilterItem`, `FilterTriggerBar`, `FilterDatasetViewSelector`, `FilterEndcapPlaceholder` are the v2 segmented-bar design; the components extracted verbatim from app.qpoint.io live under `filter/old/` as `FilterOld*`. app.qpoint.io still runs its own local copies — migrating it to v2 is c88's pending next step.
- **New `DataMachine`** (`data/machine/`) — composition harness over the DataMetric primitives. `svgMachine.sparkChart` gained a `closePath` param; `DataMetricSpark` passes `fillColor !== 'none'`, so line-only sparklines no longer show baseline-anchor drops.

### Migration notes — v0.9.6

- **`UxTableListExpandRow` close X moved.** The sticky viewport-anchored X is gone. By default the `#details` slot now renders inside one `UxTableListExpandSection` card (same chrome `DataTable` used to hand-roll) with a card-anchored close X. Consumers that bring their own details chrome — or compose their own ExpandSection stack — must pass `bare` on the row (details slot scope provides `close`; `open()`/`close()` are exposed for template refs). Notably: app.qpoint.io's direct ExpandRow sites (traffic/inventory ItemUI, alerting) will want `bare` when they take this version.
- **`DataTable`** no longer wraps `#details` in its own card (ExpandRow's default supplies it); new `bareDetails` prop for sectioned stacks; `#details` slot scope is now `{ row, close }`.
- **`UxButton`** default-kind background moved grape-400 → grape-600; new `size` prop (px height, default `'48'` — unchanged height by default).
- **New `DataSurfacePanel`** (`data/SurfacePanel.vue`) — ranked rows + DataPercentBar column, extracted from qdash /inventory; qdash's and design's local `SurfacePanel.vue` copies are deleted in favor of it.

## Authentication

Consumers need a `GITHUB_TOKEN` with `read:packages` scope. Each consumer project has an `.npmrc`:

```
@qpoint-io:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

Locally, set `export GITHUB_TOKEN=ghp_YOUR_TOKEN` in `~/.zshrc`. In CI, use `actions/setup-node` with `registry-url: https://npm.pkg.github.com`.

## Local Development

All consumer projects use `NUXT_LOCAL_LAYER=1` in `.env` to extend `../q-nuxt-layer` (the sibling folder) instead of the npm package. This gives live HMR — edits to layer components appear instantly in the running consumer dev server. No publishing or version bumps needed for local iteration.

## AI Agents

The `.claude/` directory contains specialized agents and skills for working with this layer:

### Agents
- **layer-expert** — Recommends components, explains APIs, suggests compositions, guides token usage
- **extraction-expert** — Extracts components from sister projects following "replicate first, optimize later"

### Skills (knowledge files loaded by agents)
- **layer-catalog** — Full inventory of all shared components with props, slots, emits, and usage guidance
- **layer-standards** — File structure, naming, auto-import rules, publishing workflow, consumer integration
- **design-tokens** — Color scales, typography, spacing, border-radius, breakpoints from tailwind.config.js

Note: `.claude/` does not ship in the npm package (not in `"files"` whitelist). It is used when working directly in this repository.

## Conventions

- Color is functional, not decorative
- Composition over configuration — use slots, not deep prop trees
- Tailwind-native — scoped CSS only for things Tailwind can't express
- Props use camelCase, events use kebab-case
- **Unified pantry:** This layer is the single shared pantry for all Qpoint visual components — generic primitives and domain-specific presentational components alike. Nuxt tree-shakes unused components, so breadth costs nothing. The boundary: visual/presentational → layer; wired to app state/APIs → stays local in the consumer.
- See design's `brand/component_philosophy.md` for full component design principles

## Sister Projects

### design — Brand soul, methodology & vision
- **When to use:** Need brand context when designing tokens, understanding color rationale, or checking voice in component copy
- **Key data:** `../design/brand/qpoint_brand_essential_guide_v1.5.md`, `../design/brand/design_tokens.md`, `../design/brand/component_philosophy.md`

### bob-wire — Interface design & prototyping
- **When to use:** Bob-wire is the primary testing ground for new components; check its wireframes/mockups to understand real usage patterns before extracting
- **Key data:** `../bob-wire/app/data/wireframe-registry.ts`, `../bob-wire/app/pages/c0/wireframes/` and `../bob-wire/app/pages/c0/mockups/`
