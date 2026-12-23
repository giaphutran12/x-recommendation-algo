import { describe, expect, it } from 'vitest';
import { readWeights } from '../algorithm-weights';
import { VIEWER_ID } from '../constants';
import { createLocalPipeline } from '../ranking/create-pipeline';

const HOUR_MS = 60 * 60 * 1000;

function feed(weights: unknown = {}, seenIds: string[] = []) {
  return createLocalPipeline().execute({
    viewer_id: VIEWER_ID,
    limit: 50,
    seen_ids: seenIds,
    served_ids: [],
    algorithm_weights: readWeights(weights),
  });
}

describe('the feed a visitor gets', () => {
  it('is full, recent, and drawn from both followed and unfollowed accounts', async () => {
    const page = await feed();
    expect(page).toHaveLength(50);
    expect(page.some((c) => c.in_network)).toBe(true);
    expect(page.some((c) => !c.in_network)).toBe(true);
    const newest = Math.max(...page.map((c) => Date.parse(c.tweet.created_at)));
    expect(Date.now() - newest).toBeLessThan(48 * HOUR_MS);
  });

  it('is scored by the trained model, not the fallback formula', async () => {
    const page = await feed();
    // The fallback gives every post the same 0.1 chance of a click.
    expect(new Set(page.map((c) => c.engagement_predictions?.click)).size).toBeGreaterThan(5);
  });

  it('changes when the weights change', async () => {
    const usual = (await feed()).map((c) => c.tweet.id);
    const popular = (await feed({ recency_weight: 0, popularity_weight: 1, network_weight: 0 })).map((c) => c.tweet.id);
    expect(popular).not.toEqual(usual);
  });

  it('does not repeat itself on the next page', async () => {
    const first = (await feed()).map((c) => c.tweet.id);
    const second = (await feed({}, first)).map((c) => c.tweet.id);
    expect(second.length).toBeGreaterThan(10);
    expect(second.filter((id) => first.includes(id))).toEqual([]);
  });
});

describe('readWeights', () => {
  it('keeps good values, clamps wild ones and ignores junk', () => {
    const got = readWeights({ recency_weight: 0.9, network_weight: 40, oon_penalty: 'x', engagement_type_weights: { like: -99 } });
    expect(got.recency_weight).toBe(0.9);
    expect(got.network_weight).toBe(1);
    expect(got.oon_penalty).toBe(0.7);
    expect(got.engagement_type_weights.like).toBe(-10);
    expect(readWeights(null).popularity_weight).toBe(0.25);
  });
});
