'use client';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { DEFAULT_WEIGHTS, readWeights } from '@/lib/algorithm-weights';
import type { AlgorithmWeights } from '@/lib/types/database';

const STORAGE_KEY = 'algorithm-weights';

type FeedContextType = {
  weights: AlgorithmWeights;
  /** False until the visitor's saved weights have been read, so the feed is only asked for once. */
  ready: boolean;
  applyWeights: (next: AlgorithmWeights) => void;
};

const FeedContext = createContext<FeedContextType | null>(null);

export function FeedProvider({ children }: { children: ReactNode }) {
  const [weights, setWeights] = useState<AlgorithmWeights>(DEFAULT_WEIGHTS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setWeights(readWeights(JSON.parse(saved)));
    } catch (err) {
      console.warn('[WEIGHTS] saved weights could not be read, using the defaults:', err);
    }
    setReady(true);
  }, []);

  const applyWeights = useCallback((next: AlgorithmWeights) => {
    setWeights(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (err) {
      console.warn('[WEIGHTS] this browser keeps no storage, weights last until reload:', err);
    }
  }, []);

  return (
    <FeedContext value={{ weights, ready, applyWeights }}>
      {children}
    </FeedContext>
  );
}

export function useFeedContext() {
  const ctx = useContext(FeedContext);
  if (!ctx) throw new Error('useFeedContext must be used within FeedProvider');
  return ctx;
}
