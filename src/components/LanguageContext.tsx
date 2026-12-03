'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type AppLang = 'id' | 'en';

interface LanguageContextValue {
  lang: AppLang;
  isEn: boolean;
  setLang: (next: AppLang) => void;
}

const STORAGE_KEY = 'aegora_lang';

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'id',
  isEn: false,
  setLang: () => {},
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLang>('id');

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved === 'en' || saved === 'id') {
          setLangState(saved);
          document.documentElement.lang = saved;
        }
      } catch {
        // ignore storage access issues
      }
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  const setLang = useCallback((next: AppLang) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
      document.documentElement.lang = next;
    } catch {
      // ignore storage access issues
    }
  }, []);

  return (
    <LanguageContext.Provider value={{ lang, isEn: lang === 'en', setLang }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
