import type { Metadata } from 'next';
import { Playfair_Display, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const playfair = Playfair_Display({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-playfair',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-jakarta',
});

export const metadata: Metadata = {
  title: 'Aegora Assist — Luxury AI Hospitality',
  description: 'AI Hotel Concierge & Smart Hospitality Platform PT Aegora',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${playfair.variable} ${jakarta.variable} scroll-smooth antialiased`}>
      <body className="bg-[#FAF5E8] text-[#33221C] font-sans min-h-screen flex flex-col selection:bg-[#571724] selection:text-white">
        {children}
      </body>
    </html>
  );
}
