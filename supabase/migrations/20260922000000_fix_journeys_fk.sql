-- Fix the foreign key on journeys to point to the new categories table instead of the old log_categories table
ALTER TABLE public.journeys
  DROP CONSTRAINT IF EXISTS journeys_category_id_fkey;

ALTER TABLE public.journeys
  ADD CONSTRAINT journeys_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE SET NULL;
