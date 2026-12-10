import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { supabasePublicConfig } from '@/lib/supabase/config';

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === '/he' || request.nextUrl.pathname.startsWith('/he/')) {
    const target = request.nextUrl.clone();
    target.pathname = `/en${request.nextUrl.pathname.slice(3)}`;
    return NextResponse.redirect(target);
  }
  const config = supabasePublicConfig();
  if (!config) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  const client = createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (values) => {
        for (const { name, value } of values) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of values) response.cookies.set(name, value, options);
        if (values.length) response.headers.set('Cache-Control', 'private, no-store');
      },
    },
  });

  // Refresh an expired access token before Server Components and route handlers read it.
  // Authorization still happens inside each protected route via activeUser().
  await client.auth.getClaims();
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)'],
};
