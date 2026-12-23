import { NextRequest, NextResponse } from 'next/server';
import { readWeights } from '@/lib/algorithm-weights';
import { VIEWER_ID } from '@/lib/constants';
import { createLocalPipeline } from '@/lib/ranking/create-pipeline';
import type { FeedQuery } from '@/lib/types/ranking';

export async function POST(request: NextRequest) {
  const startMs = performance.now();

  try {
    const body = await request.json();
    const rawLimit = body.limit ?? 50;
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 200) : 50;
    const seenIds = Array.isArray(body.seenIds) ? body.seenIds.filter((id: unknown) => typeof id === 'string') : [];

    const query: FeedQuery = {
      viewer_id: VIEWER_ID,
      limit,
      seen_ids: seenIds,
      served_ids: [],
      algorithm_weights: readWeights(body.weights),
    };

    const results = await createLocalPipeline().execute(query);
    const pipelineMs = Math.round(performance.now() - startMs);

    console.log(`[FEED] limit=${limit}, seen=${seenIds.length}, results=${results.length}, ${pipelineMs}ms`);
    if (results.length === 0 && seenIds.length === 0) {
      console.error('[FEED] a first page came back empty: no tweet survived retrieval and the filters');
    }

    return NextResponse.json({
      tweets: results,
      meta: { totalCandidates: results.length, pipelineMs },
    });
  } catch (err) {
    const pipelineMs = Math.round(performance.now() - startMs);
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[FEED] Pipeline error after ${pipelineMs}ms:`, message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
