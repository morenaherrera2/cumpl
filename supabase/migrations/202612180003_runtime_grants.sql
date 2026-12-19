-- Permisos de tabla para el usuario administrador.
-- Las políticas RLS siguen limitando el acceso a sus propias partidas.

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.quizzes, public.questions, public.answer_options to authenticated;
grant select, insert, update, delete on public.games to authenticated;
grant select, update on public.participants to authenticated;
grant select on public.answers to authenticated;

