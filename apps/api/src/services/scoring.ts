/**
 * 💡 Lead-scoring engine — interface only.
 *
 * The production model weights and feature engineering live in a private
 * package loaded at runtime from a private artifact store. This file exists so
 * the rest of the code can be wired against a stable contract and tested with
 * a deterministic stub.
 */
export interface ScoreInput { pageviews: number; signups: number; exports: number; upgrades: number }
export interface ScoreResult { score: number; tier: 'cold' | 'warm' | 'hot'; reasons: string[] }

export function score(_input: ScoreInput): ScoreResult {
  return { score: 0, tier: 'cold', reasons: ['stub: load proprietary model'] };
}
