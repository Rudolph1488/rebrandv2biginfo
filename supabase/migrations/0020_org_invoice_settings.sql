-- 0020_org_invoice_settings.sql
-- Adds invoice requisites (FOP, EDRPOU, IBAN, bank, address, phone, tax note) to organizations

alter table public.organizations
  add column if not exists invoice_settings jsonb not null default '{}'::jsonb;

notify pgrst, 'reload schema';
