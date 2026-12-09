'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useSyncExternalStore } from 'react';
import { useEffect, useMemo, useState } from 'react';
import { createBrowserClient } from '@supabase/ssr';
import type { User } from '@supabase/supabase-js';
import { supabasePublicConfig } from '@/lib/supabase/config';
import en from '@/messages/en.json';
import he from '@/messages/he.json';

const publicConfig = supabasePublicConfig();

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const locale = pathname === '/he' || pathname.startsWith('/he/') ? 'he' : 'en';
  const copy = locale === 'he' ? he.common : en.common;
  const currentTheme = mounted ? theme ?? 'system' : 'system';
  const nextTheme = currentTheme === 'system' ? 'light' : currentTheme === 'light' ? 'dark' : 'system';
  const client = useMemo(() => publicConfig ? createBrowserClient(publicConfig.url, publicConfig.publishableKey) : null, []);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!publicConfig);

  useEffect(() => {
    if (!client) return;
    let active = true;
    void client.auth.getUser().then(({ data }) => { if (active) setUser(data.user); }).finally(() => { if (active) setAuthReady(true); });
    const { data } = client.auth.onAuthStateChange((event, session) => { if (active) { setUser(session?.user ?? null); if (event !== 'INITIAL_SESSION' || session) setAuthReady(true); } });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, [client]);

  async function signOut() {
    if (!client) return;
    const { error } = await client.auth.signOut();
    if (!error) { setUser(null); router.refresh(); }
  }

  function switchLanguage() {
    const suffix = pathname.replace(/^\/(en|he)(?=\/|$)/, '');
    router.push(`/${locale === 'en' ? 'he' : 'en'}${suffix === '/' ? '' : suffix}`);
  }

  return <header className="site-header"><div className="shell nav">
    <Link className="brand" href={`/${locale}`}><span className="brand-mark" aria-hidden="true">▣</span>QR Studio</Link>
    <nav aria-label={locale === 'he' ? 'ניווט ראשי' : 'Main navigation'}>
      <Link href={`/${locale}/studio`}>{copy.create}</Link>
      <Link href={`/${locale}/scanner`}>{copy.scanner}</Link>
      <Link href={`/${locale}#features`}>{copy.features}</Link>
      {!authReady ? <span className="account-name" role="status">{locale === 'he' ? 'בודקים חשבון…' : 'Checking account…'}</span> : user ? <span className="account-controls"><span className="account-name" title={user.email}>{String(user.user_metadata?.full_name || user.email || (locale === 'he' ? 'חשבון' : 'Account'))}</span><button type="button" className="nav-control" onClick={() => void signOut()}>{locale === 'he' ? 'יציאה' : 'Sign out'}</button></span> : <Link href={`/${locale}/auth`}>{copy.signIn}</Link>}
      <button type="button" className="nav-control" onClick={switchLanguage} aria-label={copy.language} title={copy.language}>
        <span aria-hidden="true">◎</span> {locale === 'he' ? 'עברית' : 'English'}
      </button>
      <button type="button" className="nav-control" onClick={() => setTheme(nextTheme)} aria-label={`${copy.theme}: ${copy[currentTheme as 'system' | 'light' | 'dark']}`} title={copy.theme}>
        <span aria-hidden="true">◐</span> {copy.theme}: {copy[currentTheme as 'system' | 'light' | 'dark']}
      </button>
    </nav>
  </div></header>;
}
