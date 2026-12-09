import { NextResponse } from 'next/server';
import { z } from 'zod';
import { activeUser, adminClient } from '@/lib/supabase/server';
import { allowedTypes, cleanFilename, isAllowedMime } from '@/lib/supabase/file-validation';
import { hasSameOrigin } from '@/lib/supabase/origin';

const requestSchema=z.object({
  filename:z.string().min(1).max(255),
  mimeType:z.string(),
  sizeBytes:z.number().int().positive().max(10*1024*1024),
});
export async function POST(request:Request) {
  if(!hasSameOrigin(request)) return NextResponse.json({error:'Cross-origin upload requests are not allowed'},{status:403});
  const auth=await activeUser();
  if(!auth.user) return NextResponse.json({error:auth.reason},{status:auth.client?401:503});
  const admin=adminClient();
  if(!admin) return NextResponse.json({error:'File hosting is not configured'},{status:503});
  let body:z.infer<typeof requestSchema>;
  try {body=requestSchema.parse(await request.json());} catch {return NextResponse.json({error:'Invalid upload request'},{status:400});}
  if(!isAllowedMime(body.mimeType)) return NextResponse.json({error:'Unsupported file type'},{status:400});
  try {cleanFilename(body.filename);} catch {return NextResponse.json({error:'Invalid filename'},{status:400});}
  const {count,error:countError}=await admin.from('upload_reservations').select('id',{count:'exact',head:true}).eq('user_id',auth.user.id).gte('created_at',new Date(Date.now()-60*60*1000).toISOString());
  if(countError) return NextResponse.json({error:'Upload service unavailable'},{status:503});
  if((count??0)>=10) return NextResponse.json({error:'Upload rate limit reached'},{status:429});
  const {data:reservationId,error:reserveError}=await admin.rpc('reserve_upload',{p_user_id:auth.user.id,p_bytes:body.sizeBytes});
  if(reserveError || typeof reservationId!=='string') return NextResponse.json({error:reserveError?.message??'Upload quota unavailable'},{status:409});
  const path=`${auth.user.id}/${reservationId}/${crypto.randomUUID()}.${allowedTypes[body.mimeType].extension}`;
  const {error:pathError}=await admin.from('upload_reservations').update({storage_path:path}).eq('id',reservationId);
  if(pathError) {await admin.rpc('release_upload',{p_reservation_id:reservationId});return NextResponse.json({error:'Unable to prepare upload'},{status:503});}
  const {data:signed,error:signError}=await admin.storage.from('qr-assets').createSignedUploadUrl(path);
  if(signError || !signed) {
    await admin.rpc('release_upload',{p_reservation_id:reservationId});
    return NextResponse.json({error:'Unable to prepare upload'},{status:503});
  }
  return NextResponse.json({reservationId,path,token:signed.token,uploadUrl:signed.signedUrl,expiresInSeconds:3600},{headers:{'Cache-Control':'no-store'}});
}
