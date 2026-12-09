'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useLocale} from 'next-intl';
import {useEffect,useMemo,useState} from 'react';
import {createBrowserClient} from '@supabase/ssr';
import {supabasePublicConfig} from '@/lib/supabase/config';
import {LocaleSelect} from '@/components/locale';
import {ThemeSelect} from '@/components/theme';

type Mode='signin'|'signup'|'forgot'|'reset';
const copy={en:{signin:'Sign in',signup:'Create account',forgot:'Reset password',reset:'Choose a new password',email:'Email',password:'Password',submit:'Continue',google:'Continue with Google',noConfig:'Account features are unavailable until Supabase is configured.',checkEmail:'Check your email for the next step.',back:'Back to sign in',change:'Forgot password?',create:'Create an account',newPassword:'New password'},he:{signin:'כניסה',signup:'יצירת חשבון',forgot:'איפוס סיסמה',reset:'בחירת סיסמה חדשה',email:'דוא״ל',password:'סיסמה',submit:'המשך',google:'המשך עם Google',noConfig:'אפשרויות החשבון אינן זמינות עד להגדרת Supabase.',checkEmail:'בדקו את הדוא״ל להמשך התהליך.',back:'חזרה לכניסה',change:'שכחתם סיסמה?',create:'יצירת חשבון',newPassword:'סיסמה חדשה'}};
export default function AuthPage(){
  const router=useRouter();
  const locale=useLocale()==='he'?'he':'en';const t=copy[locale];
  const [mode,setMode]=useState<Mode>('signin');const [email,setEmail]=useState('');const [password,setPassword]=useState('');const [notice,setNotice]=useState('');const [busy,setBusy]=useState(false);
  const config=supabasePublicConfig();const url=config?.url;const publishableKey=config?.publishableKey;
  const client=useMemo(()=>url&&publishableKey?createBrowserClient(url,publishableKey):null,[url,publishableKey]);
  useEffect(()=>{
    // The recovery query is only available after hydration; it selects the password form.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if(new URLSearchParams(window.location.search).get('mode')==='reset')setMode('reset');
    if(!client)return;
    const {data}=client.auth.onAuthStateChange(event=>{if(event==='PASSWORD_RECOVERY')setMode('reset');});
    return()=>data.subscription.unsubscribe();
  },[client]);
  async function submit(event:React.FormEvent){event.preventDefault();if(!client)return;setBusy(true);setNotice('');try{
    if(mode==='signin'){const {error}=await client.auth.signInWithPassword({email,password});if(error)throw error;router.replace(`/${locale}/studio`);}
    else if(mode==='signup'){const {data,error}=await client.auth.signUp({email,password,options:{emailRedirectTo:`${window.location.origin}/api/auth/callback?next=/${locale}/studio`}});if(error)throw error;if(data.session)router.replace(`/${locale}/studio`);else setNotice(t.checkEmail);}
    else if(mode==='forgot'){const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo:`${window.location.origin}/api/auth/callback?next=/${locale}/auth%3Fmode%3Dreset`});if(error)throw error;setNotice(t.checkEmail);}
    else {const {error}=await client.auth.updateUser({password});if(error)throw error;await client.auth.signOut();window.history.replaceState(null,'',`/${locale}/auth`);setMode('signin');setNotice(t.signin);}
  }catch(cause){setNotice(cause instanceof Error?cause.message:'Authentication failed');}finally{setBusy(false);}}
  async function google(){if(!client)return;setBusy(true);const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:`${window.location.origin}/api/auth/callback?next=/${locale}/studio`}});if(error){setNotice(error.message);setBusy(false);}}
  return <main className="shell"><header className="nav"><Link href={`/${locale}`} className="brand">▣ QR Studio</Link><nav><LocaleSelect/><ThemeSelect/></nav></header><section className="auth-card panel"><span className="eyebrow">QR Studio</span><h1>{t[mode]}</h1>{!client?<p role="status">{t.noConfig}</p>:<><form onSubmit={e=>void submit(e)}>{mode!=='reset'&&<label>{t.email}<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>}{mode!=='forgot'&&<label>{mode==='reset'?t.newPassword:t.password}<input type="password" minLength={8} autoComplete={mode==='signin'?'current-password':'new-password'} required value={password} onChange={e=>setPassword(e.target.value)}/></label>}<button className="button" type="submit" disabled={busy}>{t.submit}</button></form>{mode==='signin'&&<><button className="auth-google" onClick={()=>void google()} disabled={busy}>{t.google}</button><button className="text-button" onClick={()=>setMode('forgot')}>{t.change}</button><button className="text-button" onClick={()=>setMode('signup')}>{t.create}</button></>}{mode!=='signin'&&<button className="text-button" onClick={()=>setMode('signin')}>{t.back}</button>}<p role="status">{notice}</p></>}</section></main>;
}
