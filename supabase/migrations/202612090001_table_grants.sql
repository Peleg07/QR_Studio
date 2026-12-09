-- PostgREST checks table privileges before RLS. New tables must receive
-- explicit grants so the policies in the initial migration can take effect.
grant usage on schema public to anon, authenticated, service_role;

-- The trusted server uses a secret API key and still needs table grants.
grant all on table
  public.profiles,
  public.user_roles,
  public.user_usage,
  public.application_settings,
  public.upload_reservations,
  public.uploaded_files,
  public.qr_codes,
  public.favorite_designs,
  public.design_presets,
  public.daily_usage_metrics,
  public.admin_audit_logs
to service_role;

-- Browser clients receive only the verbs needed by the application.
-- Every granted operation is further restricted by the existing RLS policies.
grant select on table public.profiles to authenticated;
grant update(display_name, avatar_url, preferred_locale, theme_preference)
  on table public.profiles to authenticated;
grant select on table
  public.user_roles,
  public.user_usage,
  public.application_settings,
  public.upload_reservations,
  public.uploaded_files,
  public.daily_usage_metrics,
  public.admin_audit_logs
to authenticated;
grant select, insert, update, delete on table public.qr_codes, public.favorite_designs
to authenticated;
grant select on table public.design_presets to anon, authenticated;

-- Trigger functions do not need direct API execution privileges.
revoke all on function public.create_profile() from public, anon, authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.check_qr_uploaded_file() from public, anon, authenticated;
