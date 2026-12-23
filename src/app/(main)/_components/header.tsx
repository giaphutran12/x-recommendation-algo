'use client';

import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import AlgorithmPanel from './algorithm-panel';

export default function Header() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-10 border-b border-border bg-background/60 backdrop-blur-[12px]">
      <div className="flex h-[53px] items-center justify-between px-4 sm:mx-4 sm:px-8">
        <h1 className="text-[20px] font-bold leading-none text-foreground">
          For You
        </h1>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger
            render={<Button variant="outline" className="h-11 gap-2 rounded-full px-4 lg:hidden" />}
          >
            <SlidersHorizontal className="size-4" />
            Tune
          </SheetTrigger>
          <SheetContent side="bottom" className="gap-0 data-[side=bottom]:h-[85dvh]">
            <SheetTitle className="sr-only">Algorithm weights</SheetTitle>
            <AlgorithmPanel onApplied={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
