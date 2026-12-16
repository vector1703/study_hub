ALTER TABLE public.entries ADD COLUMN IF NOT EXISTS idempotency_key TEXT UNIQUE;
