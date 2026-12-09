-- Atomic quota accounting. These RPCs are callable by the trusted server only.
create or replace function public.reserve_upload(p_user_id uuid,p_bytes bigint)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  v_user public.user_usage%rowtype;
  v_user_limit bigint;
  v_global_limit bigint;
  v_total bigint;
  v_reservation uuid;
begin
  if p_user_id is null or p_bytes <= 0 then raise exception 'Invalid reservation'; end if;
  -- Serialize global reservations by locking the settings row.
  perform 1 from public.application_settings where key='max_global_storage_bytes' for update;
  select (value #>> '{}')::bigint into v_global_limit from public.application_settings where key='max_global_storage_bytes';
  select (value #>> '{}')::bigint into v_user_limit from public.application_settings where key='max_user_storage_bytes';
  if v_global_limit is null or v_user_limit is null or v_global_limit<=0 or v_user_limit<=0 then raise exception 'Storage limits unavailable'; end if;
  if coalesce((select (value #>> '{}')::boolean from public.application_settings where key='uploads_enabled'),false)=false then raise exception 'Uploads unavailable'; end if;
  if p_bytes > coalesce((select (value #>> '{}')::bigint from public.application_settings where key='max_file_bytes'),0) then raise exception 'File too large'; end if;
  if not exists(select 1 from public.profiles where id=p_user_id and suspended_at is null) then raise exception 'Account unavailable'; end if;
  select * into v_user from public.user_usage where user_id=p_user_id for update;
  if not found then raise exception 'Usage record missing'; end if;
  if v_user.storage_used_bytes+v_user.storage_reserved_bytes+p_bytes>v_user_limit then raise exception 'User storage quota exceeded'; end if;
  select coalesce(sum(storage_used_bytes+storage_reserved_bytes),0) into v_total from public.user_usage;
  if v_total+p_bytes>v_global_limit then raise exception 'Application storage quota exceeded'; end if;
  insert into public.upload_reservations(user_id,reserved_bytes) values(p_user_id,p_bytes) returning id into v_reservation;
  update public.user_usage set storage_reserved_bytes=storage_reserved_bytes+p_bytes,updated_at=now() where user_id=p_user_id;
  return v_reservation;
end;$$;

create or replace function public.release_upload(p_reservation_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_row public.upload_reservations%rowtype;
begin
  select * into v_row from public.upload_reservations where id=p_reservation_id for update;
  if not found or v_row.status<>'reserved' then return; end if;
  update public.upload_reservations set status='released' where id=p_reservation_id;
  update public.user_usage set storage_reserved_bytes=storage_reserved_bytes-v_row.reserved_bytes,updated_at=now() where user_id=v_row.user_id;
end;$$;

create or replace function public.commit_upload(
  p_reservation_id uuid,p_storage_path text,p_filename text,p_mime text,p_size bigint,p_asset_type text
) returns uuid language plpgsql security definer set search_path='' as $$
declare v_row public.upload_reservations%rowtype;v_id uuid;
begin
  select * into v_row from public.upload_reservations where id=p_reservation_id for update;
  if not found or v_row.status<>'reserved' or v_row.expires_at<=now() then raise exception 'Reservation unavailable'; end if;
  if p_size<=0 or p_size>v_row.reserved_bytes then raise exception 'Upload size exceeds reservation'; end if;
  if p_asset_type not in ('image','document','logo') then raise exception 'Invalid asset type'; end if;
  if p_storage_path<>v_row.storage_path or p_storage_path not like v_row.user_id::text||'/'||p_reservation_id::text||'/%' then raise exception 'Invalid storage path'; end if;
  insert into public.uploaded_files(user_id,reservation_id,storage_path,original_filename,mime_type,size_bytes,asset_type,expires_at)
  values(v_row.user_id,p_reservation_id,p_storage_path,p_filename,p_mime,p_size,p_asset_type,
    case when p_asset_type='logo' then null else now()+interval '30 days' end)
  returning id into v_id;
  update public.upload_reservations set status='committed' where id=p_reservation_id;
  update public.user_usage set storage_reserved_bytes=storage_reserved_bytes-v_row.reserved_bytes,storage_used_bytes=storage_used_bytes+p_size,updated_at=now() where user_id=v_row.user_id;
  return v_id;
end;$$;

create or replace function public.mark_file_removed(p_file_id uuid,p_status text)
returns void language plpgsql security definer set search_path='' as $$
declare v_row public.uploaded_files%rowtype;
begin
  if p_status not in ('deleted','expired','blocked','failed') then raise exception 'Invalid status'; end if;
  select * into v_row from public.uploaded_files where id=p_file_id for update;
  if not found or v_row.deleted_at is not null then return; end if;
  update public.uploaded_files set status=p_status,deleted_at=now() where id=p_file_id;
  update public.user_usage set storage_used_bytes=greatest(0,storage_used_bytes-v_row.size_bytes),updated_at=now() where user_id=v_row.user_id;
end;$$;

revoke all on function public.reserve_upload(uuid,bigint) from public,anon,authenticated;
revoke all on function public.release_upload(uuid) from public,anon,authenticated;
revoke all on function public.commit_upload(uuid,text,text,text,bigint,text) from public,anon,authenticated;
revoke all on function public.mark_file_removed(uuid,text) from public,anon,authenticated;
grant execute on function public.reserve_upload(uuid,bigint) to service_role;
grant execute on function public.release_upload(uuid) to service_role;
grant execute on function public.commit_upload(uuid,text,text,text,bigint,text) to service_role;
grant execute on function public.mark_file_removed(uuid,text) to service_role;
