'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createBrowserClient } from '@supabase/ssr';
import type { User } from '@supabase/supabase-js';
import { supabasePublicConfig } from '@/lib/supabase/config';
import en from '@/messages/en.json';

const publicConfig = supabasePublicConfig();

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const isDark = mounted && theme === 'dark';
  const client = useMemo(() => publicConfig ? createBrowserClient(publicConfig.url, publicConfig.publishableKey) : null, []);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!publicConfig);

  useEffect(() => {
    if (theme && theme !== 'light' && theme !== 'dark') setTheme('light');
  }, [theme, setTheme]);

  useEffect(() => {
    if (!client) return;
    let active = true;
    void client.auth.getUser().then(({ data }) => { if (active) setUser(data.user); }).finally(() => { if (active) setAuthReady(true); });
    const { data } = client.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      setUser(session?.user ?? null);
      if (event !== 'INITIAL_SESSION' || session) setAuthReady(true);
    });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, [client]);

  async function signOut() {
    if (!client) return;
    const { error } = await client.auth.signOut();
    if (!error) { setUser(null); router.refresh(); }
  }

  return <header className="site-header"><div className="shell nav">
    <Link className="brand" href="/en" aria-label="QR Studio home">
      <Image className="brand-logo brand-logo-light" src="/qr-studio-brand-light.png" alt="QR Studio" width={2170} height={725} unoptimized priority />
      <Image className="brand-logo brand-logo-dark" src="/qr-studio-brand-dark.png" alt="" width={2170} height={725} unoptimized priority aria-hidden="true" />
    </Link>
    <nav aria-label="Main navigation">
      <Link className="nav-link" href="/en/studio" aria-current={pathname.endsWith('/studio') ? 'page' : undefined}>{en.common.create}</Link>
      <Link className="nav-link" href="/en/scanner" aria-current={pathname.endsWith('/scanner') ? 'page' : undefined}>{en.common.scanner}</Link>
      <Link className="nav-link" href="/en#features">{en.common.features}</Link>
      {!authReady ? <span className="account-name" role="status">Checking account…</span> : user ? <span className="account-controls"><span className="account-name" title={user.email}>{String(user.user_metadata?.full_name || user.email || 'Account')}</span><button type="button" className="nav-control" onClick={() => void signOut()}>Sign out</button></span> : <Link className="nav-link nav-signin" href="/en/auth">{en.common.signIn}</Link>}
      <button type="button" className="theme-toggle" onClick={() => setTheme(isDark ? 'light' : 'dark')} aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'} aria-pressed={isDark} title={isDark ? 'Light mode' : 'Dark mode'}>
        {isDark ? <Moon size={19} strokeWidth={2} aria-hidden="true" /> : <Sun size={19} strokeWidth={2} aria-hidden="true" />}
      </button>
    </nav>
  </div></header>;
}
