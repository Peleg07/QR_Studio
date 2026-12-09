import { NextResponse } from 'next/server';
import { z } from 'zod';
import { activeUser, adminClient } from '@/lib/supabase/server';
import { allowedTypes, cleanFilename, isAllowedMime, validateUploadedBytes } from '@/lib/supabase/file-validation';
import { hasSameOrigin } from '@/lib/supabase/origin';

const schema=z.object({reservationId:z.uuid(),path:z.string().max(250),filename:z.string().min(1).max(255),mimeType:z.string()});
export async function POST(request:Request) {
  if(!hasSameOrigin(request)) return NextResponse.json({error:'Cross-origin upload requests are not allowed'},{status:403});
  const auth=await activeUser();
  if(!auth.user) return NextResponse.json({error:auth.reason},{status:auth.client?401:503});
  const admin=adminClient();
  if(!admin) return NextResponse.json({error:'File hosting is not configured'},{status:503});
  let body:z.infer<typeof schema>;
  try {body=schema.parse(await request.json());} catch {return NextResponse.json({error:'Invalid upload request'},{status:400});}
  if(!isAllowedMime(body.mimeType)) return NextResponse.json({error:'Unsupported file type'},{status:400});
  const prefix=`${auth.user.id}/${body.reservationId}/`;
  if(!body.path.startsWith(prefix) || !new RegExp(`^[0-9a-f-]+/[0-9a-f-]+/[0-9a-f-]+\\.${allowedTypes[body.mimeType].extension}$`,'i').test(body.path)) return NextResponse.json({error:'Invalid upload path'},{status:400});
  const {data:reservation,error:reservationError}=await admin.from('upload_reservations').select('user_id,reserved_bytes,status,expires_at,storage_path').eq('id',body.reservationId).maybeSingle();
  if(reservationError || !reservation || reservation.user_id!==auth.user.id || reservation.status!=='reserved' || reservation.storage_path!==body.path || new Date(reservation.expires_at).getTime()<=Date.now()) return NextResponse.json({error:'Upload reservation expired'},{status:409});
  const {data:download,error:downloadError}=await admin.storage.from('qr-assets').download(body.path);
  if(downloadError || !download) return NextResponse.json({error:'Uploaded file not found'},{status:404});
  if(download.size>10*1024*1024 || download.size>reservation.reserved_bytes) return NextResponse.json({error:'Upload exceeds reservation'},{status:400});
  const bytes=new Uint8Array(await download.arrayBuffer());
  if(bytes.length>reservation.reserved_bytes) return NextResponse.json({error:'Upload exceeds reservation'},{status:400});
  let filename:string;
  try {filename=cleanFilename(body.filename);validateUploadedBytes(bytes,body.mimeType);} catch (cause) {
    const {error:removeError}=await admin.storage.from('qr-assets').remove([body.path]);
    if(removeError) return NextResponse.json({error:'Unable to remove rejected file'},{status:503});
    await admin.rpc('release_upload',{p_reservation_id:body.reservationId});
    return NextResponse.json({error:cause instanceof Error?cause.message:'Unsafe file'},{status:400});
  }
  const {data:fileId,error:commitError}=await admin.rpc('commit_upload',{p_reservation_id:body.reservationId,p_storage_path:body.path,p_filename:filename,p_mime:body.mimeType,p_size:bytes.length,p_asset_type:allowedTypes[body.mimeType].assetType});
  if(commitError || typeof fileId!=='string') return NextResponse.json({error:'Unable to publish file'},{status:503});
  const {data:file}=await admin.from('uploaded_files').update({status:'published'}).eq('id',fileId).select('expires_at').single();
  if(!file) return NextResponse.json({error:'Unable to publish file'},{status:503});
  return NextResponse.json({fileId,url:new URL(`/files/${fileId}`,request.url).href,expiresAt:file.expires_at},{headers:{'Cache-Control':'no-store'}});
}
