import { NextResponse } from 'next/server';
import { z } from 'zod';
import { activeUser } from '@/lib/supabase/server';
import { hasSameOrigin } from '@/lib/supabase/origin';

export async function DELETE(request:Request,{params}:{params:Promise<{id:string}>}) {
  if (!hasSameOrigin(request)) return NextResponse.json({error:'Cross-origin requests are not allowed'},{status:403});
  const auth=await activeUser();
  if (!auth.user || !auth.client) return NextResponse.json({error:auth.reason},{status:auth.client?401:503});
  const {id}=await params;
  if (!z.uuid().safeParse(id).success) return NextResponse.json({error:'Invalid QR ID'},{status:400});
  const {error}=await auth.client.from('qr_codes').delete().eq('id',id).eq('user_id',auth.user.id);
  if (error) return NextResponse.json({error:'Unable to delete QR'},{status:503});
  return NextResponse.json({ok:true},{headers:{'Cache-Control':'no-store'}});
}
