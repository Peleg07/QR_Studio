'use client';
import { NextIntlClientProvider } from 'next-intl';
import { useEffect } from 'react';
import en from '@/messages/en.json';

export function LocaleProvider({children}:{children:React.ReactNode}) {
  useEffect(() => {document.documentElement.lang='en';document.documentElement.dir='ltr';localStorage.setItem('qr-studio-locale','en');},[]);
  return <NextIntlClientProvider locale="en" timeZone="UTC" messages={en}>{children}</NextIntlClientProvider>;
}
export function BaseLocaleProvider({children}:{children:React.ReactNode}) {return <NextIntlClientProvider locale="en" timeZone="UTC" messages={en}>{children}</NextIntlClientProvider>;}
