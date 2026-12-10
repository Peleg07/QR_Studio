import { NextResponse } from 'next/server';
import { z } from 'zod';
import { activeUser } from '@/lib/supabase/server';
import { hasSameOrigin } from '@/lib/supabase/origin';
import { encodePayload } from '@/lib/qr/payload';

const schema = z.object({
  type: z.enum(['website','image','document','whatsapp','vcard','event','social','location','email']),
  value: z.string().min(1).max(2048),
  fields: z.record(z.string(), z.union([z.string().max(2048), z.boolean()])).default({}),
  foreground: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  background: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return NextResponse.json({error:'Cross-origin requests are not allowed'},{status:403});
  const auth = await activeUser();
  if (!auth.user || !auth.client) return NextResponse.json({error:auth.reason},{status:auth.client?401:503});
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({error:'Invalid QR design'},{status:400});
  const design = parsed.data;
  try { encodePayload(design); } catch (error) { return NextResponse.json({error:error instanceof Error?error.message:'Invalid QR content'},{status:400}); }
  const {error} = await auth.client.from('qr_codes').insert({
    user_id:auth.user.id,
    name:design.value.slice(0,120),
    qr_type:design.type,
    content_data:{value:design.value,fields:design.fields},
    design_config:{foreground:design.foreground,background:design.background},
  });
  if (error) return NextResponse.json({error:'Unable to save QR to your account'},{status:503});
  return NextResponse.json({ok:true},{status:201,headers:{'Cache-Control':'no-store'}});
}
