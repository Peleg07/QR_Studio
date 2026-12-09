import { NextRequest, NextResponse } from 'next/server';
import { adminClient } from '@/lib/supabase/server';

const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function GET(request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  const {id} = await params;
  if (!idPattern.test(id)) return new NextResponse('File not found',{status:404});
  const client = adminClient();
  if (!client) return new NextResponse('Hosted files are unavailable',{status:503});
  const {data:file,error} = await client.from('uploaded_files').select('user_id,storage_path,status,expires_at,asset_type,original_filename,mime_type').eq('id',id).maybeSingle();
  if (error || !file) return new NextResponse('File not found',{status:404});
  if (file.status!=='published') return new NextResponse('File unavailable',{status:410});
  const {data:owner,error:ownerError}=await client.from('profiles').select('suspended_at').eq('id',file.user_id).maybeSingle();
  if(ownerError || !owner || owner.suspended_at) return new NextResponse('File unavailable',{status:410,headers:{'Cache-Control':'no-store'}});
  const remaining = file.expires_at ? Math.floor((new Date(file.expires_at).getTime()-Date.now())/1000) : 60;
  if (file.expires_at && remaining <= 0) return new NextResponse('This file has expired',{status:410,headers:{'Cache-Control':'no-store'}});
  const ttl = Math.max(1,Math.min(60,remaining));
  const download = file.mime_type.startsWith('application/') && file.mime_type!=='application/pdf' ? {download:file.original_filename} : undefined;
  const {data:signed,error:signError} = await client.storage.from('qr-assets').createSignedUrl(file.storage_path,ttl,download);
  if (signError || !signed) return new NextResponse('File temporarily unavailable',{status:503});
  return NextResponse.redirect(signed.signedUrl,{status:302,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
}
