import { VIEWER_ID } from '@/lib/constants';
import type { AlgorithmWeights, EngagementType } from '@/lib/types/database';

export const DEFAULT_WEIGHTS: AlgorithmWeights = {
  user_id: VIEWER_ID,
  recency_weight: 0.3,
  popularity_weight: 0.25,
  network_weight: 0.25,
  topic_relevance_weight: 0.2,
  engagement_type_weights: {
    like: 1.0,
    reply: 3.0,
    repost: 2.0,
    click: 0.5,
    follow_author: 5.0,
    not_interested: -3.0,
  },
  oon_penalty: 0.7,
  diversity_decay: 0.5,
  updated_at: '2026-03-18T00:00:00.000Z',
};

function within(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;
}

/** Weights come from the visitor's browser, so anything missing or odd falls back to the default. */
export function readWeights(input: unknown): AlgorithmWeights {
  const given = (typeof input === 'object' && input !== null ? input : {}) as Partial<AlgorithmWeights>;
  const types = (given.engagement_type_weights ?? {}) as Partial<Record<EngagementType, number>>;
  const base = DEFAULT_WEIGHTS;
  const engagement = { ...base.engagement_type_weights };
  for (const type of Object.keys(engagement) as EngagementType[]) {
    engagement[type] = within(types[type], engagement[type], -10, 10);
  }

  return {
    user_id: base.user_id,
    recency_weight: within(given.recency_weight, base.recency_weight, 0, 1),
    popularity_weight: within(given.popularity_weight, base.popularity_weight, 0, 1),
    network_weight: within(given.network_weight, base.network_weight, 0, 1),
    topic_relevance_weight: within(given.topic_relevance_weight, base.topic_relevance_weight, 0, 1),
    engagement_type_weights: engagement,
    oon_penalty: within(given.oon_penalty, 0.7, 0, 1),
    diversity_decay: within(given.diversity_decay, 0.5, 0, 1),
    updated_at: base.updated_at,
  };
}
