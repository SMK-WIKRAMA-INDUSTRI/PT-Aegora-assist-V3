import { Suspense } from 'react';
import DestinationLandingClient from '@/components/DestinationLandingClient';

async function DestinationContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <DestinationLandingClient slug={slug} />;
}

export default function DestinationPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--canvas)] p-8">
          <div className="max-w-[1280px] mx-auto space-y-6 animate-pulse">
            <div className="h-72 rounded-[var(--r-lg)] bg-[var(--sand)]" />
            <div className="h-64 rounded-[var(--r-md)] bg-[var(--sand)]" />
          </div>
        </div>
      }
    >
      <DestinationContent params={params} />
    </Suspense>
  );
}
