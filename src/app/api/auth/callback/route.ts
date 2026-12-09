import { NextRequest, NextResponse } from 'next/server';
import { userClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  const requested = request.nextUrl.searchParams.get('next') ?? '/en/studio';
  const next = /^\/(en|he)(\/|$)/.test(requested) && !requested.includes('\\') ? requested : '/en/studio';
  const locale = next === '/he' || next.startsWith('/he/') ? 'he' : 'en';
  const client = await userClient();
  if (!client) return NextResponse.redirect(new URL(`/${locale}/auth?cloud=unavailable`,request.url));
  if (!code) return NextResponse.redirect(new URL(`/${locale}/auth?error=missing_code`,request.url));
  const {error} = await client.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL(`/${locale}/auth?error=callback`,request.url));
  return NextResponse.redirect(new URL(next,request.url));
}
