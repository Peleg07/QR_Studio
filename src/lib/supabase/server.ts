import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { supabasePublicConfig } from './config';

export async function userClient() {
  const config = supabasePublicConfig();
  if (!config) return null;
  const cookieStore = await cookies();
  return createServerClient(config.url,config.publishableKey,{
    cookies: {
      getAll() { return cookieStore.getAll(); },
      setAll(values) { try { for (const {name,value,options} of values) cookieStore.set(name,value,options); } catch { /* Proxy refreshes cookies when a Server Component cannot write them. */ } },
    },
  });
}

export function adminClient() {
  const config = supabasePublicConfig();
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!config || !key) return null;
  return createClient(config.url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}

export async function activeUser() {
  const client = await userClient();
  if (!client) return {client:null,user:null,reason:'Cloud storage is not configured'} as const;
  const {data:{user},error} = await client.auth.getUser();
  if (error || !user) return {client,user:null,reason:'Sign in required'} as const;
  const {data:profile, error:profileError} = await client.from('profiles').select('suspended_at').eq('id',user.id).maybeSingle();
  if (profileError || !profile || profile.suspended_at) return {client,user:null,reason:'Account unavailable'} as const;
  return {client,user,reason:null} as const;
}
