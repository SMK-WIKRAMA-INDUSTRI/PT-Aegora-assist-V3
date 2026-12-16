import type { Metadata } from 'next';
import { Cormorant_Garamond, DM_Sans } from 'next/font/google';
import './globals.css';
import { WishlistProvider } from '@/components/WishlistContext';
import { LanguageProvider } from '@/components/LanguageContext';
import { AuthProvider } from '@/components/AuthContext';

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-cormorant',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-dm-sans',
});

export const metadata: Metadata = {
  title: 'Aegora — Coastal Luxury Journeys & AI Concierge',
  description:
    'Curated coastal journeys, luxury suites, and 24/7 personal AI concierge by Aegora Hospitality.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${cormorant.variable} ${dmSans.variable} scroll-smooth antialiased`}>
      <body className="bg-[var(--canvas)] text-[var(--text)] font-sans min-h-screen flex flex-col selection:bg-[var(--ink)] selection:text-[var(--text-inverse)]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:px-5 focus:py-3 focus:rounded-full focus:bg-[var(--ink)] focus:text-[var(--text-inverse)] focus:text-sm focus:font-semibold"
        >
          Lewati ke konten utama
        </a>
        <LanguageProvider>
          <AuthProvider>
            <WishlistProvider>{children}</WishlistProvider>
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
