import { Suspense } from 'react';
import BookingClient from '@/components/BookingClient';

export default function BookPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--canvas)] p-8">
          <div className="max-w-5xl mx-auto h-96 rounded-[var(--r-lg)] bg-[var(--sand)] animate-pulse" />
        </div>
      }
    >
      <BookingClient />
    </Suspense>
  );
}
