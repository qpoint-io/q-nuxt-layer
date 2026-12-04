<!-- RuleSyntaxCard (c165 Phase 1): the cheat sheet, in a popover (analysis §5). What the language can say,
     by the level it first shows up at (analysis §2), each with an example in RuleText; the host's own
     functions and macros when a context is given; and the five places people go wrong, because the language
     is strict where spreadsheets are loose and the UI is where that gets taught. -->
<template>
  <UxPopover :align="align" :side="side" wide>
    <template #trigger>
      <span class="inline-flex items-center gap-1 rounded-8 border border-stroke px-2 py-0.5 text-12 text-content-muted hover:text-content" data-syntax-trigger>
        <span class="font-mono">{ }</span> {{ label }}
      </span>
    </template>
    <div class="max-h-96 overflow-y-auto p-3 text-12" data-syntax-card>
      <section v-for="sec in SECTIONS" :key="sec.title" class="mb-3">
        <div class="mb-1 text-11 font-semi uppercase tracking-wide text-content-subtle">{{ sec.title }}</div>
        <dl class="m-0 grid grid-cols-1 gap-1">
          <div v-for="row in sec.rows" :key="row.ex">
            <dt class="text-content-muted">{{ row.what }}</dt>
            <dd class="m-0"><RuleText :rule="row.ex" :parse="false" class="text-12" /></dd>
          </div>
        </dl>
      </section>
      <section v-if="context && (context.functions.length || context.macros.length)" class="mb-3">
        <div class="mb-1 text-11 font-semi uppercase tracking-wide text-content-subtle">In {{ context.label }}</div>
        <div v-for="fn in context.functions" :key="fn.name" class="mb-1">
          <code class="font-mono text-content">{{ fn.name }}({{ fn.params.map((p) => `${p.named ? `${p.name}=` : p.name}${p.optional ? '?' : ''}`).join(', ') }})</code>
          <div class="text-content-muted">{{ fn.doc }}<template v-if="!fn.inBrowser"> Not run in this page.</template></div>
        </div>
        <div v-for="m in context.macros" :key="m.name" class="mb-1">
          <code class="font-mono text-content">{{ m.name }}()</code> <span class="text-content-subtle">means</span> <code class="font-mono">{{ m.body }}</code>
        </div>
      </section>
      <section>
        <div class="mb-1 text-11 font-semi uppercase tracking-wide text-content-subtle">Where people go wrong</div>
        <ol class="m-0 list-decimal space-y-1 pl-4 text-content-muted">
          <li v-for="t in TRAPS" :key="t"><span v-html="t" /></li>
        </ol>
      </section>
    </div>
  </UxPopover>
</template>

<script setup lang="ts">
import type { RuleContext } from '$layer/utils/rulekit/context'

withDefaults(defineProps<{ context?: RuleContext; label?: string; align?: 'left' | 'right'; side?: 'below' | 'above' }>(), { label: 'Syntax', align: 'right', side: 'below' })

// analysis §2, the grammar by level; examples are rulekit's own
const SECTIONS = [
  { title: 'Fields and values', rows: [
    { what: 'A field, a part of one, one of a list', ex: 'dst.port   headers["user-agent"]   items[0].name' },
    { what: 'Text, numbers, true and false, an address', ex: '"prod"   5432   0x1F   true   10.0.0.0/8' },
    { what: 'A field on its own: it has a value', ex: 'hash' },
    { what: 'A default when it\'s missing', ex: 'user.name ?? "anonymous"' },
  ] },
  { title: 'Comparing', rows: [
    { what: 'Is, is not', ex: 'env == "prod"   env != "dev"' },
    { what: 'One of, none of (a list or a range)', ex: 'port in [80, 443]   ip in 10.0.0.0/8   tag not in ["x"]' },
    { what: 'More, less', ex: 'bytes > 1024   score >= 0.9' },
    { what: 'Contains, matches a pattern', ex: 'path contains "/etc"   domain matches /\\.internal$/i' },
    { what: 'Field against field', ex: 'src.port == dst.port' },
  ] },
  { title: 'Joining', rows: [
    { what: 'And, or, not, and parentheses', ex: 'a == 1 and (b == 2 or not c == 3)' },
    { what: 'Comments', ex: '-- only over TLS' },
  ] },
]
const TRAPS = [
  '<b>Missing is not false.</b> A rule on a field the record lacks can\'t tell, unless another branch decides.',
  '<b>Quoted is text.</b> <code>"10.0.0.1"</code> is text, <code>10.0.0.1</code> an address; <code>"5432"</code> never equals <code>5432</code>.',
  '<b>A list matches on any element.</b> <code>tags == "prod"</code> passes when one tag is prod.',
  '<b>not reaches further than it looks.</b> <code>not a == 1</code> is <code>not (a == 1)</code>.',
  '<b>Not checked isn\'t failed.</b> A step after the deciding one is never checked.',
]
</script>
