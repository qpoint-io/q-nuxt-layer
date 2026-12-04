// c165 Phase 1 (2026-11-23): how a host hands the kit its engine (call C2; plan §3 rule 6).
//
// The kit's components never import a binary. The host provides an Engine once, at the app
// (`app.provide(RULE_ENGINE, engine)`; design's lab does it in app/plugins/rulekit.ts) or for one subtree
// (`provideRuleEngine(engine)` in a component's setup), and every Rule* component reads it with
// `useRuleEngine()`. Without one, components that only show a rule still draw from what they are given
// (text, tokens), and editing components say the engine is missing instead of guessing.
import { inject, provide, type InjectionKey } from 'vue'
import type { Engine } from './engine'

export const RULE_ENGINE: InjectionKey<Engine> = Symbol('rule-engine')

export const provideRuleEngine = (engine: Engine) => provide(RULE_ENGINE, engine)

export const useRuleEngine = (): Engine | null => inject(RULE_ENGINE, null)
