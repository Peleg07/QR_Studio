import { NextResponse } from 'next/server';
import { activeUser, adminClient } from '@/lib/supabase/server';
import { hasSameOrigin } from '@/lib/supabase/origin';

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function DELETE(request:Request,{params}:{params:Promise<{id:string}>}) {
  if(!hasSameOrigin(request)) return NextResponse.json({error:'Cross-origin delete requests are not allowed'},{status:403});
  const auth=await activeUser();
  if(!auth.user) return NextResponse.json({error:auth.reason},{status:auth.client?401:503});
  const {id}=await params;
  if(!uuid.test(id)) return NextResponse.json({error:'File not found'},{status:404});
  const admin=adminClient();
  if(!admin) return NextResponse.json({error:'File hosting is not configured'},{status:503});
  const {data:file,error}=await admin.from('uploaded_files').select('user_id,storage_path,status').eq('id',id).maybeSingle();
  if(error || !file || file.user_id!==auth.user.id) return NextResponse.json({error:'File not found'},{status:404});
  if(file.status==='deleted' || file.status==='expired') return NextResponse.json({ok:true});
  const {error:removeError}=await admin.storage.from('qr-assets').remove([file.storage_path]);
  if(removeError) return NextResponse.json({error:'Unable to delete file'},{status:503});
  const {error:markError}=await admin.rpc('mark_file_removed',{p_file_id:id,p_status:'deleted'});
  if(markError) return NextResponse.json({error:'Unable to finish deletion'},{status:503});
  return NextResponse.json({ok:true});
}
