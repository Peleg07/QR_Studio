'use client';
import { NextIntlClientProvider, useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import en from '@/messages/en.json';
import he from '@/messages/he.json';

export function LocaleProvider({locale,children}:{locale:'en'|'he';children:React.ReactNode}) {
  useEffect(() => {document.documentElement.lang=locale;document.documentElement.dir=locale==='he'?'rtl':'ltr';localStorage.setItem('qr-studio-locale',locale);},[locale]);
  return <NextIntlClientProvider locale={locale} timeZone="UTC" messages={locale==='he'?he:en}>{children}</NextIntlClientProvider>;
}
export function BaseLocaleProvider({children}:{children:React.ReactNode}) {return <NextIntlClientProvider locale="en" timeZone="UTC" messages={en}>{children}</NextIntlClientProvider>;}

export function LocaleSelect() {
  const locale=useLocale(); const t=useTranslations('common'); const pathname=usePathname(); const router=useRouter();
  return <label className="locale-control">{t('language')} <select aria-label={t('language')} value={locale} onChange={event => {const target=event.target.value;const suffix=pathname.replace(/^\/(en|he)(?=\/|$)/,'');router.push(`/${target}${suffix==='/'?'':suffix}`);}}><option value="en">English</option><option value="he">עברית</option></select></label>;
}
