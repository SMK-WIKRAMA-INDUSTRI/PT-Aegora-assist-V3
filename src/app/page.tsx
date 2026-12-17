import { Suspense } from 'react';
import HomeClient from '@/components/HomeClient';

export default function LandingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--canvas)] p-8">
          <div className="max-w-[1376px] mx-auto h-[720px] rounded-[var(--r-lg)] bg-[var(--sand)] animate-pulse" />
        </div>
      }
    >
      <HomeClient />
    </Suspense>
  );
}
