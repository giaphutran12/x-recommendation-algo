import type { ReactNode } from 'react';
import AlgorithmPanel from './_components/algorithm-panel';
import Sidebar from './_components/sidebar';
import { FeedProvider } from '@/lib/contexts/feed-context';

export default function MainLayout({ children }: { children: ReactNode }) {
  return (
    <FeedProvider>
      <div className="flex min-h-screen justify-center bg-background">
        <Sidebar />
        <main className="w-full min-w-0 max-w-[700px] border-x border-border min-h-screen">
          {children}
        </main>
        <aside
          className="sticky top-0 h-screen w-[360px] xl:w-[480px] flex-shrink-0 hidden lg:block overflow-hidden border-l border-border"
        >
          <AlgorithmPanel />
        </aside>
      </div>
    </FeedProvider>
  );
}
