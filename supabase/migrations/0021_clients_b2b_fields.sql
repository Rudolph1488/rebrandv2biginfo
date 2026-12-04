-- 0021_clients_b2b_fields.sql
-- Adds B2B/B2C type, EDRPOU, legal address, and IBAN to clients

alter table public.clients
  add column if not exists client_type text not null default 'b2c',
  add column if not exists edrpou text,
  add column if not exists legal_address text,
  add column if not exists iban text;

create index if not exists idx_clients_org_type
  on public.clients (org_id, client_type);

notify pgrst, 'reload schema';
