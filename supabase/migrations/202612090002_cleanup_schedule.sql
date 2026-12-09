-- The two named Vault secrets are provisioned separately, without storing
-- their values in source control. This runs daily at 03:00 UTC.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

select cron.schedule('qr-studio-cleanup', '0 3 * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'qr_studio_project_url') || '/functions/v1/cleanup-files',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', (select decrypted_secret from vault.decrypted_secrets where name = 'qr_studio_secret_key')
    ),
    body := '{}'::jsonb
  );
$job$);
