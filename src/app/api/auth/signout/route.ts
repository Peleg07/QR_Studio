import { NextResponse } from 'next/server';
import { userClient } from '@/lib/supabase/server';

export async function POST() {
  const client = await userClient();
  if (!client) return NextResponse.json({error:'Cloud authentication is not configured'},{status:503});
  const {error} = await client.auth.signOut();
  if (error) return NextResponse.json({error:'Sign out failed'},{status:500});
  return NextResponse.json({ok:true});
}
