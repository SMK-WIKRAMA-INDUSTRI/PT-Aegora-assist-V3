import { Suspense } from 'react';
import HotelDetailClient from '@/components/HotelDetailClient';

async function HotelContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <HotelDetailClient slug={slug} />;
}

export default function HotelDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--canvas)] p-8">
          <div className="max-w-[1280px] mx-auto space-y-6 animate-pulse">
            <div className="h-80 rounded-[var(--r-lg)] bg-[var(--sand)]" />
            <div className="h-56 rounded-[var(--r-md)] bg-[var(--sand)]" />
          </div>
        </div>
      }
    >
      <HotelContent params={params} />
    </Suspense>
  );
}
