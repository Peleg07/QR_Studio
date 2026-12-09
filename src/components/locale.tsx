'use client';
import { NextIntlClientProvider } from 'next-intl';
import { useEffect } from 'react';
import en from '@/messages/en.json';
import he from '@/messages/he.json';

export function LocaleProvider({locale,children}:{locale:'en'|'he';children:React.ReactNode}) {
  useEffect(() => {document.documentElement.lang=locale;document.documentElement.dir=locale==='he'?'rtl':'ltr';localStorage.setItem('qr-studio-locale',locale);},[locale]);
  return <NextIntlClientProvider locale={locale} timeZone="UTC" messages={locale==='he'?he:en}>{children}</NextIntlClientProvider>;
}
export function BaseLocaleProvider({children}:{children:React.ReactNode}) {return <NextIntlClientProvider locale="en" timeZone="UTC" messages={en}>{children}</NextIntlClientProvider>;}
