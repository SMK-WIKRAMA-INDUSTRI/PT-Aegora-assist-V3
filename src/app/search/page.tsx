import { Suspense } from 'react';
import SearchClient from '@/components/SearchClient';

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--canvas)] p-8">
          <div className="max-w-[1280px] mx-auto space-y-6 animate-pulse">
            <div className="h-24 rounded-[var(--r-lg)] bg-[var(--sand)]" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 h-96 rounded-[var(--r-md)] bg-[var(--sand)]" />
              <div className="lg:col-span-5 h-96 rounded-[var(--r-md)] bg-[var(--sand)]" />
            </div>
          </div>
        </div>
      }
    >
      <SearchClient />
    </Suspense>
  );
}
