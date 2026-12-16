-- =============================================================================
-- DOCKO â€” Phase A / Task 1
-- DB-level category_id NOT NULL
-- =============================================================================

DO $$ 
DECLARE
  other_category_id UUID;
BEGIN
  -- 1. Find the fallback category ('other')
  SELECT id INTO other_category_id FROM public.categories WHERE slug = 'other' LIMIT 1;
  
  -- If 'other' doesn't exist for some reason, we fall back to the first available category
  IF other_category_id IS NULL THEN
    SELECT id INTO other_category_id FROM public.categories ORDER BY sort_order ASC LIMIT 1;
  END IF;

  -- 2. Backfill existing records that have a NULL category_id
  IF other_category_id IS NOT NULL THEN
    UPDATE public.entries
    SET category_id = other_category_id
    WHERE category_id IS NULL;
  END IF;
END $$;

-- 3. Apply the NOT NULL constraint
ALTER TABLE public.entries ALTER COLUMN category_id SET NOT NULL;
