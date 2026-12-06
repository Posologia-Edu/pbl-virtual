-- Tipos de problema PBL e guia do tutor. Aditivo: cenários existentes ficam com NULL.
ALTER TABLE public.scenarios
  ADD COLUMN IF NOT EXISTS problem_type text,
  ADD COLUMN IF NOT EXISTS generation_params jsonb,
  ADD COLUMN IF NOT EXISTS tutor_guide jsonb,
  ADD COLUMN IF NOT EXISTS objective_map jsonb;
