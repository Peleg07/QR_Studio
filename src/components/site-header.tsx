'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useSyncExternalStore } from 'react';
import en from '@/messages/en.json';
import he from '@/messages/he.json';

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const locale = pathname === '/he' || pathname.startsWith('/he/') ? 'he' : 'en';
  const copy = locale === 'he' ? he.common : en.common;
  const currentTheme = mounted ? theme ?? 'system' : 'system';
  const nextTheme = currentTheme === 'system' ? 'light' : currentTheme === 'light' ? 'dark' : 'system';

  function switchLanguage() {
    const suffix = pathname.replace(/^\/(en|he)(?=\/|$)/, '');
    router.push(`/${locale === 'en' ? 'he' : 'en'}${suffix === '/' ? '' : suffix}`);
  }

  return <header className="site-header"><div className="shell nav">
    <Link className="brand" href={`/${locale}`}>▣ QR Studio</Link>
    <nav aria-label={locale === 'he' ? 'ניווט ראשי' : 'Main navigation'}>
      <Link href={`/${locale}/studio`}>{copy.create}</Link>
      <Link href={`/${locale}/scanner`}>{copy.scanner}</Link>
      <Link href={`/${locale}#features`}>{copy.features}</Link>
      <Link href={`/${locale}/auth`}>{copy.signIn}</Link>
      <button type="button" className="nav-control" onClick={switchLanguage} aria-label={copy.language} title={copy.language}>
        <span aria-hidden="true">◎</span> {locale === 'he' ? 'עברית' : 'English'}
      </button>
      <button type="button" className="nav-control" onClick={() => setTheme(nextTheme)} aria-label={`${copy.theme}: ${copy[currentTheme as 'system' | 'light' | 'dark']}`} title={copy.theme}>
        <span aria-hidden="true">◐</span> {copy.theme}: {copy[currentTheme as 'system' | 'light' | 'dark']}
      </button>
    </nav>
  </div></header>;
}
