'use client'

import { useState, useEffect, useCallback } from 'react'
import { ChevronDown, ChevronUp, RefreshCw } from 'lucide-react'

import { Slider } from '@/components/ui/slider'
import { Button } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@/components/ui/collapsible'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'
import type { AlgorithmWeights, EngagementType } from '@/lib/types/database'
import { DEFAULT_WEIGHTS } from '@/lib/algorithm-weights'
import { useFeedContext } from '@/lib/contexts/feed-context'

type MainWeightKey =
  | 'recency_weight'
  | 'popularity_weight'
  | 'network_weight'
  | 'topic_relevance_weight'

const MAIN_SLIDERS: { key: MainWeightKey; label: string; sliderClass: string }[] = [
  { key: 'recency_weight', label: 'Recency', sliderClass: '[&_[data-slot=slider-range]]:bg-[var(--chart-1)] [&_[data-slot=slider-thumb]]:border-[var(--chart-1)]' },
  { key: 'popularity_weight', label: 'Popularity', sliderClass: '[&_[data-slot=slider-range]]:bg-[var(--chart-2)] [&_[data-slot=slider-thumb]]:border-[var(--chart-2)]' },
  { key: 'network_weight', label: 'Network', sliderClass: '[&_[data-slot=slider-range]]:bg-[var(--chart-3)] [&_[data-slot=slider-thumb]]:border-[var(--chart-3)]' },
  { key: 'topic_relevance_weight', label: 'Topic Relevance', sliderClass: '[&_[data-slot=slider-range]]:bg-[var(--chart-4)] [&_[data-slot=slider-thumb]]:border-[var(--chart-4)]' },
]

const ENGAGEMENT_SLIDERS: { key: EngagementType; label: string; sliderClass: string }[] = [
  { key: 'like', label: 'Like', sliderClass: '[&_[data-slot=slider-range]]:bg-pink-500 [&_[data-slot=slider-thumb]]:border-pink-500' },
  { key: 'reply', label: 'Reply', sliderClass: '[&_[data-slot=slider-range]]:bg-blue-500 [&_[data-slot=slider-thumb]]:border-blue-500' },
  { key: 'repost', label: 'Repost', sliderClass: '[&_[data-slot=slider-range]]:bg-emerald-500 [&_[data-slot=slider-thumb]]:border-emerald-500' },
  { key: 'click', label: 'Click', sliderClass: '[&_[data-slot=slider-range]]:bg-cyan-500 [&_[data-slot=slider-thumb]]:border-cyan-500' },
  { key: 'follow_author', label: 'Follow Author', sliderClass: '[&_[data-slot=slider-range]]:bg-purple-500 [&_[data-slot=slider-thumb]]:border-purple-500' },
  { key: 'not_interested', label: 'Not Interested', sliderClass: '[&_[data-slot=slider-range]]:bg-red-500 [&_[data-slot=slider-thumb]]:border-red-500' },
]

function weightsAreDirty(current: AlgorithmWeights, saved: AlgorithmWeights): boolean {
  if (
    current.recency_weight !== saved.recency_weight ||
    current.popularity_weight !== saved.popularity_weight ||
    current.network_weight !== saved.network_weight ||
    current.topic_relevance_weight !== saved.topic_relevance_weight
  ) {
    return true
  }
  if (
    (current.oon_penalty ?? 0.7) !== (saved.oon_penalty ?? 0.7) ||
    (current.diversity_decay ?? 0.5) !== (saved.diversity_decay ?? 0.5)
  ) {
    return true
  }
  for (const key of Object.keys(current.engagement_type_weights) as EngagementType[]) {
    if (current.engagement_type_weights[key] !== saved.engagement_type_weights[key]) {
      return true
    }
  }
  return false
}

export default function AlgorithmPanel({ onApplied }: { onApplied?: () => void }) {
  const { weights: applied, applyWeights } = useFeedContext()
  const [weights, setWeights] = useState<AlgorithmWeights>(applied)
  const [advancedOpen, setAdvancedOpen] = useState(false)

  useEffect(() => {
    setWeights(applied)
  }, [applied])

  const handleMainSlider = useCallback(
    (key: MainWeightKey) =>
      (val: number | readonly number[]) => {
        const v = Array.isArray(val) ? val[0] : val
        setWeights((prev) => ({ ...prev, [key]: v }))
      },
    [],
  )

  const handleEngagementSlider = useCallback(
    (key: EngagementType) =>
      (val: number | readonly number[]) => {
        const v = Array.isArray(val) ? val[0] : val
        setWeights((prev) => ({
          ...prev,
          engagement_type_weights: {
            ...prev.engagement_type_weights,
            [key]: v,
          },
        }))
      },
    [],
  )

  const handleApply = () => {
    applyWeights(weights)
    onApplied?.()
  }

  const handleReset = () => {
    setWeights(DEFAULT_WEIGHTS)
  }

  const dirty = weightsAreDirty(weights, applied)
  const custom = weightsAreDirty(weights, DEFAULT_WEIGHTS)

  return (
    <div className="flex h-full flex-col overflow-hidden bg-card text-foreground">
      <div className="flex shrink-0 items-center justify-between px-5 xl:mx-4 xl:px-8 py-4 border-b border-border">
        <h2 className="text-base font-semibold text-foreground">
          Algorithm Weights
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto space-y-8 px-5 xl:mx-4 xl:px-8 py-6">
        {MAIN_SLIDERS.map(({ key, label, sliderClass }) => (
          <div key={key} className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-foreground">
                {label}
              </span>
              <span className="font-mono text-sm tabular-nums text-muted-foreground">
                {weights[key].toFixed(2)}
              </span>
            </div>
            <Slider
              value={[weights[key]]}
              min={0}
              max={1}
              step={0.01}
              onValueChange={handleMainSlider(key)}
              aria-label={label}
              className={cn(
                '[&_[data-slot=slider-track]]:bg-muted',
                sliderClass,
              )}
            />
          </div>
        ))}

        <Separator className="bg-border" />

        <div className="space-y-6">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Penalties
          </p>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-foreground">
                OON Penalty
              </span>
              <span className="font-mono text-sm tabular-nums text-muted-foreground">
                {(weights.oon_penalty ?? 0.7).toFixed(2)}
              </span>
            </div>
             <Slider
               value={[weights.oon_penalty ?? 0.7]}
               min={0}
               max={1}
               step={0.01}
               onValueChange={(val: number | readonly number[]) => {
                 const v = Array.isArray(val) ? val[0] : val
                 setWeights((prev) => ({ ...prev, oon_penalty: v }))
               }}
               aria-label="OON Penalty"
               className={cn(
                 '[&_[data-slot=slider-track]]:bg-muted',
                 '[&_[data-slot=slider-range]]:bg-rose-500',
                 '[&_[data-slot=slider-thumb]]:border-rose-500',
               )}
             />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-foreground">
                Diversity Decay
              </span>
              <span className="font-mono text-sm tabular-nums text-muted-foreground">
                {(weights.diversity_decay ?? 0.5).toFixed(2)}
              </span>
            </div>
             <Slider
               value={[weights.diversity_decay ?? 0.5]}
               min={0}
               max={1}
               step={0.01}
               onValueChange={(val: number | readonly number[]) => {
                 const v = Array.isArray(val) ? val[0] : val
                 setWeights((prev) => ({ ...prev, diversity_decay: v }))
               }}
               aria-label="Diversity Decay"
               className={cn(
                 '[&_[data-slot=slider-track]]:bg-muted',
                 '[&_[data-slot=slider-range]]:bg-teal-500',
                 '[&_[data-slot=slider-thumb]]:border-teal-500',
               )}
             />
          </div>
        </div>

        <Separator className="bg-border" />

        <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
          <CollapsibleTrigger className="flex w-full cursor-pointer items-center justify-between rounded py-1 text-sm font-medium text-muted-foreground transition-opacity hover:opacity-70">
            <span>Advanced</span>
            {advancedOpen ? (
              <ChevronUp className="size-3.5 shrink-0" />
            ) : (
              <ChevronDown className="size-3.5 shrink-0" />
            )}
          </CollapsibleTrigger>

          <CollapsibleContent className="space-y-5 pt-4">
            <p className="text-xs leading-tight text-muted-foreground">
              Engagement signal weights shape how interactions influence your feed ranking.
            </p>
            {ENGAGEMENT_SLIDERS.map(({ key, label, sliderClass }) => (
              <div key={key} className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-foreground">
                    {label}
                  </span>
                  <span className="font-mono text-sm tabular-nums text-muted-foreground">
                    {weights.engagement_type_weights[key].toFixed(2)}
                  </span>
                </div>
                <Slider
                  value={[weights.engagement_type_weights[key]]}
                  min={-5}
                  max={10}
                  step={0.1}
                  onValueChange={handleEngagementSlider(key)}
                  aria-label={label}
                  className={cn(
                    '[&_[data-slot=slider-track]]:bg-muted',
                    sliderClass,
                  )}
                />
              </div>
            ))}
          </CollapsibleContent>
        </Collapsible>
      </div>

      {(dirty || custom) && (
        <div className="flex shrink-0 items-center gap-2 px-5 py-4 border-t border-border xl:mx-4 xl:px-8">
          {custom && (
            <Button
              variant="ghost"
              onClick={handleReset}
              className="h-11 gap-1.5 text-sm text-muted-foreground"
            >
              <RefreshCw className="size-3.5 shrink-0" />
              Reset
            </Button>
          )}
          {dirty && (
            <Button
              onClick={handleApply}
              className="ml-auto h-11 px-5 text-sm font-semibold"
            >
              Update feed
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
