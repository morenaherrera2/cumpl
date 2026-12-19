-- Supabase instala pgcrypto en el esquema extensions.
-- Las funciones necesitan incluir ese esquema para resolver digest().

alter function public.join_game(text, text, text)
  set search_path = public, extensions, pg_temp;

alter function public.submit_answer(text, text, text, text)
  set search_path = public, extensions, pg_temp;

alter function public.get_game_state(text, text)
  set search_path = public, extensions, pg_temp;

