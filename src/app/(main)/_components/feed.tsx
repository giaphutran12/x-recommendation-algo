'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ScoredCandidate } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import TweetCard from './tweet-card';
import { useFeedContext } from '@/lib/contexts/feed-context';

interface FeedMeta {
  totalCandidates: number;
  pipelineMs: number;
}

interface FeedResponse {
  tweets: ScoredCandidate[];
  meta: FeedMeta;
}

export default function Feed() {
  const { weights, ready } = useFeedContext();
  const [tweets, setTweets] = useState<ScoredCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const seenIdsRef = useRef<Set<string>>(new Set());
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const fetchFeed = useCallback(async (reset: boolean) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    if (reset) {
      setLoading(true);
      seenIdsRef.current.clear();
    } else {
      setLoadingMore(true);
    }

    try {
      const res = await fetch('/api/feed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ limit: 50, seenIds: Array.from(seenIdsRef.current), weights }),
        signal: controller.signal,
      });

      if (!res.ok) {
        console.error('[FEED] fetch error', res.status);
        return;
      }

      const data: FeedResponse = await res.json();
      const incoming = data.tweets ?? [];

      for (const t of incoming) {
        seenIdsRef.current.add(t.tweet.id);
      }

      if (reset) {
        setTweets(incoming);
      } else {
        setTweets((prev) => [...prev, ...incoming]);
      }

      setHasMore(incoming.length >= 10);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      console.error('[FEED] fetch exception', err);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [weights]);

  useEffect(() => {
    if (ready) void fetchFeed(true);
  }, [fetchFeed, ready]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasMore && !loadingMore && !loading) {
          void fetchFeed(false);
        }
      },
      { rootMargin: '200px' },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [fetchFeed, hasMore, loadingMore, loading]);

  return (
    <div className="relative bg-background">
        {loading && (
          <div className="divide-y divide-border">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex gap-3 px-4 py-5 sm:mx-4 sm:px-8">
              <Skeleton className="h-10 w-10 shrink-0 rounded-full bg-muted" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3 w-32 rounded bg-muted" />
                <Skeleton className="h-3 w-full rounded bg-muted" />
                <Skeleton className="h-3 w-4/5 rounded bg-muted" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && (
        <div className="divide-y divide-border">
          {tweets.map((candidate) => (
            <TweetCard key={candidate.tweet.id} candidate={candidate} />
          ))}
        </div>
      )}

       {loadingMore && (
          <div className="divide-y divide-border">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex gap-3 px-4 py-5 sm:mx-4 sm:px-8">
              <Skeleton className="h-10 w-10 shrink-0 rounded-full bg-muted" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3 w-32 rounded bg-muted" />
                <Skeleton className="h-3 w-full rounded bg-muted" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && <div ref={sentinelRef} className="h-4" />}
    </div>
  );
}
