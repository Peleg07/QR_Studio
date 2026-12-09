-- QR Studio private data model. Apply to a new Supabase project with the Supabase CLI.
create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 120),
  avatar_url text,
  preferred_locale text not null default 'en' check (preferred_locale in ('en','he')),
  theme_preference text not null default 'system' check (theme_preference in ('light','dark','system')),
  suspended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('admin')),
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.user_usage (
  user_id uuid primary key references auth.users(id) on delete cascade,
  storage_used_bytes bigint not null default 0 check (storage_used_bytes >= 0),
  storage_reserved_bytes bigint not null default 0 check (storage_reserved_bytes >= 0),
  updated_at timestamptz not null default now()
);

create table public.application_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

insert into public.application_settings(key,value) values
  ('max_file_bytes','10485760'::jsonb),
  ('max_user_storage_bytes','52428800'::jsonb),
  ('max_global_storage_bytes','838860800'::jsonb),
  ('uploads_enabled','true'::jsonb),
  ('telemetry_enabled','false'::jsonb);

create table public.upload_reservations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  reserved_bytes bigint not null check (reserved_bytes > 0 and reserved_bytes <= 10485760),
  storage_path text unique,
  status text not null default 'reserved' check (status in ('reserved','committed','released')),
  expires_at timestamptz not null default (now() + interval '1 hour'),
  created_at timestamptz not null default now()
);
create index upload_reservations_user_status_idx on public.upload_reservations(user_id,status);
create index upload_reservations_expiry_idx on public.upload_reservations(expires_at) where status='reserved';

create table public.uploaded_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  reservation_id uuid unique references public.upload_reservations(id),
  storage_path text not null unique,
  original_filename text not null check (char_length(original_filename) between 1 and 200),
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 10485760),
  asset_type text not null check (asset_type in ('image','document','logo')),
  status text not null default 'pending' check (status in ('pending','published','blocked','deleted','expired','failed')),
  expires_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  constraint destination_expiry check ((asset_type='logo' and expires_at is null) or (asset_type<>'logo' and expires_at is not null))
);
create index uploaded_files_user_created_idx on public.uploaded_files(user_id,created_at desc);
create index uploaded_files_expiry_idx on public.uploaded_files(expires_at) where status='published' and expires_at is not null;

create table public.qr_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  qr_type text not null check (qr_type in ('website','image','document','wifi','whatsapp','vcard','event','social','location','email')),
  qr_mode text not null default 'static' check (qr_mode='static'),
  content_data jsonb not null check (jsonb_typeof(content_data)='object'),
  design_config jsonb not null check (jsonb_typeof(design_config)='object'),
  uploaded_file_id uuid references public.uploaded_files(id) on delete set null,
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index qr_codes_user_created_idx on public.qr_codes(user_id,created_at desc);
create index qr_codes_user_favorite_idx on public.qr_codes(user_id,is_favorite) where is_favorite;
create or replace function public.check_qr_uploaded_file() returns trigger language plpgsql set search_path='' as $$
begin
  if new.uploaded_file_id is not null and not exists (
    select 1 from public.uploaded_files
    where id=new.uploaded_file_id and user_id=new.user_id and status='published' and (expires_at is null or expires_at>now())
  ) then raise exception 'Uploaded file is unavailable'; end if;
  return new;
end;$$;
create trigger qr_uploaded_file_check before insert or update of uploaded_file_id,user_id on public.qr_codes
  for each row execute function public.check_qr_uploaded_file();

create table public.favorite_designs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  design_config jsonb not null check (jsonb_typeof(design_config)='object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index favorite_designs_user_idx on public.favorite_designs(user_id,created_at desc);

create table public.design_presets (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  design_config jsonb not null check (jsonb_typeof(design_config)='object'),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.daily_usage_metrics (
  date date not null,
  metric_name text not null,
  metric_value bigint not null default 0 check (metric_value >= 0),
  primary key(date,metric_name)
);

create table public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_type text,
  target_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index admin_audit_logs_created_idx on public.admin_audit_logs(created_at desc);

create or replace function public.set_updated_at() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=now();return new;end;$$;
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
create trigger qr_codes_updated before update on public.qr_codes for each row execute function public.set_updated_at();
create trigger favorite_designs_updated before update on public.favorite_designs for each row execute function public.set_updated_at();
create trigger design_presets_updated before update on public.design_presets for each row execute function public.set_updated_at();
create trigger application_settings_updated before update on public.application_settings for each row execute function public.set_updated_at();

create or replace function public.create_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into public.profiles(id,display_name) values(new.id,left(coalesce(new.raw_user_meta_data->>'full_name',split_part(new.email,'@',1),'User'),120));
  insert into public.user_usage(user_id) values(new.id);
  return new;
end;$$;
create trigger auth_user_created after insert on auth.users for each row execute function public.create_profile();
insert into public.profiles(id,display_name)
select id,left(coalesce(raw_user_meta_data->>'full_name',split_part(email,'@',1),'User'),120) from auth.users
on conflict (id) do nothing;
insert into public.user_usage(user_id) select id from auth.users on conflict (user_id) do nothing;

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path='' as $$
  select exists(
    select 1 from public.user_roles r
    join public.profiles p on p.id=r.user_id
    where r.user_id=(select auth.uid()) and r.role='admin' and p.suspended_at is null
  );
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

create or replace function public.is_active_user() returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.profiles where id=(select auth.uid()) and suspended_at is null);
$$;
revoke all on function public.is_active_user() from public;
grant execute on function public.is_active_user() to authenticated;

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.user_usage enable row level security;
alter table public.application_settings enable row level security;
alter table public.upload_reservations enable row level security;
alter table public.uploaded_files enable row level security;
alter table public.qr_codes enable row level security;
alter table public.favorite_designs enable row level security;
alter table public.design_presets enable row level security;
alter table public.daily_usage_metrics enable row level security;
alter table public.admin_audit_logs enable row level security;

create policy profiles_select on public.profiles for select to authenticated using (id=(select auth.uid()) or (select public.is_admin()));
create policy profiles_update on public.profiles for update to authenticated using (id=(select auth.uid()) and (select public.is_active_user())) with check (id=(select auth.uid()) and (select public.is_active_user()));
-- Column grants prevent owners from editing suspension state even though they can update their profile.
revoke update on public.profiles from authenticated;
grant update(display_name,avatar_url,preferred_locale,theme_preference) on public.profiles to authenticated;
create policy user_roles_select on public.user_roles for select to authenticated using (user_id=(select auth.uid()) or (select public.is_admin()));
create policy user_usage_select on public.user_usage for select to authenticated using ((user_id=(select auth.uid()) and (select public.is_active_user())) or (select public.is_admin()));
create policy application_settings_select on public.application_settings for select to authenticated using ((select public.is_admin()));
create policy reservations_select on public.upload_reservations for select to authenticated using ((user_id=(select auth.uid()) and (select public.is_active_user())) or (select public.is_admin()));
create policy files_select on public.uploaded_files for select to authenticated using ((user_id=(select auth.uid()) and (select public.is_active_user())) or (select public.is_admin()));
create policy qr_select on public.qr_codes for select to authenticated using ((user_id=(select auth.uid()) and (select public.is_active_user())) or (select public.is_admin()));
create policy qr_insert on public.qr_codes for insert to authenticated with check (user_id=(select auth.uid()) and (select public.is_active_user()));
create policy qr_update on public.qr_codes for update to authenticated using (user_id=(select auth.uid()) and (select public.is_active_user())) with check (user_id=(select auth.uid()));
create policy qr_delete on public.qr_codes for delete to authenticated using (user_id=(select auth.uid()) and (select public.is_active_user()));
create policy favorites_select on public.favorite_designs for select to authenticated using ((user_id=(select auth.uid()) and (select public.is_active_user())) or (select public.is_admin()));
create policy favorites_insert on public.favorite_designs for insert to authenticated with check (user_id=(select auth.uid()) and (select public.is_active_user()));
create policy favorites_update on public.favorite_designs for update to authenticated using (user_id=(select auth.uid()) and (select public.is_active_user())) with check (user_id=(select auth.uid()));
create policy favorites_delete on public.favorite_designs for delete to authenticated using (user_id=(select auth.uid()) and (select public.is_active_user()));
create policy presets_public_select on public.design_presets for select to anon,authenticated using (is_active);
create policy presets_admin_select on public.design_presets for select to authenticated using ((select public.is_admin()));
create policy metrics_admin_select on public.daily_usage_metrics for select to authenticated using ((select public.is_admin()));
create policy audit_admin_select on public.admin_audit_logs for select to authenticated using ((select public.is_admin()));

-- A private bucket. Clients cannot modify objects directly; the server creates short-lived signed upload URLs.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('qr-assets','qr-assets',false,10485760,array['image/jpeg','image/png','image/webp','application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.openxmlformats-officedocument.presentationml.presentation'])
on conflict (id) do nothing;
