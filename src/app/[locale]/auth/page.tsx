'use client';

import { useEffect, useMemo, useState } from 'react';
import { createBrowserClient } from '@supabase/ssr';
import { LogIn } from 'lucide-react';
import { supabasePublicConfig } from '@/lib/supabase/config';

const publicConfig = supabasePublicConfig();

function GoogleMark() {
  return <span className="google-mark" aria-hidden="true">G</span>;
}

export default function AuthPage() {
  const client = useMemo(() => publicConfig ? createBrowserClient(publicConfig.url, publicConfig.publishableKey) : null, []);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const error = new URLSearchParams(window.location.search).get('error');
    if (error === 'callback' || error === 'missing_code') {
      // The callback error is only known after the browser URL is available.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setNotice('Google sign-in could not be completed. Please try again.');
    }
  }, []);

  async function signInWithGoogle() {
    if (!client) return;
    setBusy(true);
    setNotice('');
    try {
      const { error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/api/auth/callback?next=/en/studio` },
      });
      if (error) throw error;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not start Google sign-in. Please try again.');
      setBusy(false);
    }
  }

  return <main className="auth-layout shell">
    <section className="auth-card panel">
      <div className="auth-icon"><LogIn size={25} strokeWidth={1.8} aria-hidden="true" /></div>
      <span className="eyebrow">WELCOME TO QR STUDIO</span>
      <h1>Sign in to QR Studio</h1>
      <p className="auth-intro">Keep your QR projects close and pick up where you left off.</p>
      {client ? <button className="auth-google" type="button" onClick={() => void signInWithGoogle()} disabled={busy}>
        <GoogleMark /><span>{busy ? 'Connecting to Google…' : 'Continue with Google'}</span><span className="auth-arrow" aria-hidden="true">↗</span>
      </button> : <p className="auth-unavailable" role="status">Account features are unavailable until Supabase is configured.</p>}
      {notice && <p className="auth-error" role="alert">{notice}</p>}
      <p className="auth-footnote">Your QR designs remain on this device unless you choose to save them to your account.</p>
    </section>
  </main>;
}
