-- Kashier is the only card payment provider.
alter table public.payments add constraint payments_provider_check check (provider = 'kashier');
