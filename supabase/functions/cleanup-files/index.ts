/* eslint-disable @typescript-eslint/ban-ts-comment -- Deno's npm: resolver is not available to Next.js TypeScript. */
// @ts-nocheck -- Supabase Edge Functions use Deno's npm: module resolver.
import { withSupabase } from 'npm:@supabase/server@1';

const cleanupHandler = {
  fetch: withSupabase({ auth: 'secret' }, async (_request, context) => {
    const client = context.supabaseAdmin;
    const now = new Date().toISOString();
    const failures: string[] = [];
    let removed = 0, released = 0;
    const stalePending = new Date(Date.now()-60*60*1000).toISOString();
    const expiredQuery = client.from('uploaded_files').select('id,storage_path,status')
      .eq('status','published').lte('expires_at',now).limit(100);
    const pendingQuery = client.from('uploaded_files').select('id,storage_path,status')
      .eq('status','pending').lte('created_at',stalePending).limit(100);
    const [{data:expired,error:expiredError},{data:pending,error:pendingError}] = await Promise.all([expiredQuery,pendingQuery]);
    if (expiredError || pendingError) return Response.json({error:'Unable to list expired files'},{status:500});
    for (const file of [...(expired ?? []),...(pending ?? [])]) {
      const { error: removeError } = await client.storage.from('qr-assets').remove([file.storage_path]);
      if (removeError) {failures.push(file.id);continue;}
      const { error: markError } = await client.rpc('mark_file_removed',{p_file_id:file.id,p_status:file.status==='pending'?'failed':'expired'});
      if (markError) failures.push(file.id); else removed++;
    }
    const {data:reservations,error:reservationError}=await client.from('upload_reservations')
      .select('id,storage_path').eq('status','reserved').lte('expires_at',now).limit(100);
    if (reservationError) return Response.json({error:'Unable to list expired reservations',removed,failures},{status:500});
    for(const reservation of reservations ?? []) {
      if(reservation.storage_path) {
        const {error:removeError}=await client.storage.from('qr-assets').remove([reservation.storage_path]);
        if(removeError) {failures.push(reservation.id);continue;}
      }
      const {error:releaseError}=await client.rpc('release_upload',{p_reservation_id:reservation.id});
      if(releaseError) failures.push(reservation.id); else released++;
    }
    return Response.json({removed,released,failures},{status:failures.length?207:200});
  }),
};

export default cleanupHandler;
