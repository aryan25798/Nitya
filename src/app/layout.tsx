import type { Metadata, Viewport } from 'next';
import {
  Cormorant_Garamond,
  Eczar,
  Lora,
  Noto_Sans_Devanagari,
  Noto_Serif_Devanagari,
  Plus_Jakarta_Sans,
  Tiro_Devanagari_Hindi,
} from 'next/font/google';
import { getServerLanguage } from '@/lib/i18n/server';
import { LanguageProvider } from '@/components/i18n/LanguageContext';
import './globals.css';

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-cormorant',
  display: 'swap',
});

const eczar = Eczar({
  subsets: ['latin', 'devanagari'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-eczar',
  display: 'swap',
});

const lora = Lora({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-lora',
  display: 'swap',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
});

const notoSansDevanagari = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-noto-sans-devanagari',
  display: 'swap',
});

const notoDevanagari = Noto_Serif_Devanagari({
  subsets: ['devanagari'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-noto-devanagari',
  display: 'swap',
});

const tiroDevanagari = Tiro_Devanagari_Hindi({
  subsets: ['devanagari'],
  weight: ['400'],
  variable: '--font-tiro-devanagari',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'NityaDham — Digital Pooja Ghar & Spiritual Ecosystem',
  description:
    'A serene, culturally authentic digital sanctuary for verified scriptures, daily Nitya routines, 108-bead Japamala, astronomical Panchang, guided Pujas, and an intelligent AI spiritual companion.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/icons/diya.svg',
    shortcut: '/icons/diya.svg',
    apple: '/icons/diya.svg',
  },
};

export const viewport: Viewport = {
  themeColor: '#FAF6F0',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const initialLang = await getServerLanguage();
  return (
    <html
      lang={initialLang === 'hinglish' ? 'en-IN' : initialLang}
      data-lang={initialLang}
      data-theme="day"
      className={`${cormorant.variable} ${eczar.variable} ${lora.variable} ${jakarta.variable} ${notoSansDevanagari.variable} ${notoDevanagari.variable} ${tiroDevanagari.variable}`}
      suppressHydrationWarning
    >
      <body className="antialiased">
        <LanguageProvider initialLanguage={initialLang}>{children}</LanguageProvider>
      </body>
    </html>
  );
}
