-- Wipes all shared data. The next browser that opens the app re-seeds the 4 demo factories.
-- Run this before recording the demo or judging, to start from a clean state.
truncate table public.factories, public.requests, public.responses, public.gate_passes,
               public.ratings, public.notifications, public.call_logs,
               public.factory_documents, public.factory_private;
