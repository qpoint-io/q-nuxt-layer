<!-- RuleSentence (c165 Phase 1): a rule in plain words, made by template from its tree (call C14: no model).
     "A file written, where file.name is production.yaml." A field reads as its context noun when the
     context gives one, else as its path; a value reads as a value; what the templates can't say (a call,
     an object) is shown as its own text, never dropped. Pass the tree (`ast`) when you have it; otherwise
     the rule is parsed here with the host's engine, and until then the text itself is shown. -->
<template>
  <p class="m-0 text-content" :class="size === 'sm' ? 'text-13' : 'text-15'" :data-rule-sentence="parts.length ? 'words' : 'text'">
    <template v-if="parts.length">
      <template v-for="(p, i) in parts" :key="i">
        <code v-if="p.t === 'field'" class="font-mono text-content" :class="size === 'sm' ? 'text-12' : 'text-13'">{{ p.s }}</code>
        <span v-else-if="p.t === 'value'" class="font-semi">{{ p.s }}</span>
        <code v-else-if="p.t === 'code'" class="font-mono text-content-muted break-words" :class="size === 'sm' ? 'text-12' : 'text-13'">{{ p.s }}</code>
        <template v-else>{{ p.s }}</template>
      </template>
    </template>
    <code v-else class="font-mono text-content-muted" :class="size === 'sm' ? 'text-12' : 'text-13'">{{ rule }}</code>
  </p>
</template>

<script setup lang="ts">
import { computed, onMounted, shallowRef, watch } from 'vue'
import type { AstNode } from '$layer/utils/rulekit/engine'
import type { RuleContext } from '$layer/utils/rulekit/context'
import { useRuleEngine } from '$layer/utils/rulekit/inject'
import { sentence } from '$layer/utils/rulekit/words'

const props = withDefaults(defineProps<{
  rule: string
  /** the parsed tree, when the caller has it */
  ast?: AstNode
  /** the host: its kinds lead the sentence, its nouns name the fields, its functions say themselves */
  context?: RuleContext
  size?: 'sm' | 'md'
}>(), { size: 'md' })

const engine = useRuleEngine()
const own = shallowRef<AstNode | undefined>()
async function reparse() {
  if (props.ast || !engine) { own.value = undefined; return }
  const text = props.rule
  const r = await engine.parse(text)
  if (text === props.rule) own.value = r.ok ? r.ast : undefined
}
onMounted(reparse)
watch(() => [props.rule, props.ast], () => { if (typeof window !== 'undefined') reparse() })

const parts = computed(() => sentence(props.ast ?? own.value, props.context))
</script>
