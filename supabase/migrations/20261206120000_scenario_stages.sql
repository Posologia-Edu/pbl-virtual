-- Liberação progressiva por etapas (tipo "Caso em etapas"). Aditivo: NULL = cenário comum.
-- As etapas completas ficam só em scenarios (alunos não leem). room_scenarios.scenario_content
-- recebe apenas as etapas já liberadas.
ALTER TABLE public.scenarios
  ADD COLUMN IF NOT EXISTS stages jsonb;
ALTER TABLE public.room_scenarios
  ADD COLUMN IF NOT EXISTS stages_total integer,
  ADD COLUMN IF NOT EXISTS stages_released integer;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'room_scenarios') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.room_scenarios;
  END IF;
END $$;
