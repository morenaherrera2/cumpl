-- Viva Trivia: esquema inicial para Supabase/PostgreSQL.
-- Ejecutar mediante `supabase db push` al conectar el proyecto online.

create extension if not exists pgcrypto;

create type public.game_mode as enum ('manual', 'automatic', 'individual');
create type public.scoring_mode as enum ('correct', 'speed', 'custom');
create type public.feedback_mode as enum ('immediate', 'after_question');
create type public.game_status as enum ('lobby', 'question', 'revealed', 'paused', 'finished');

create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '',
  cover_url text,
  mode public.game_mode not null default 'manual',
  scoring public.scoring_mode not null default 'speed',
  feedback public.feedback_mode not null default 'after_question',
  auto_advance_seconds integer not null default 5 check (auto_advance_seconds between 2 and 60),
  theme jsonb not null default '{"primary":"#f72585","secondary":"#7b2cbf","background":"#18091f"}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  prompt text not null check (char_length(prompt) between 1 and 500),
  image_url text,
  result_image_url text,
  question_type text not null check (question_type in ('multiple', 'boolean')),
  position integer not null check (position >= 0),
  seconds integer not null default 20 check (seconds between 5 and 300),
  points integer not null default 1000 check (points between 0 and 100000),
  explanation text,
  unique (quiz_id, position)
);

create table public.answer_options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 300),
  image_url text,
  position integer not null check (position >= 0),
  is_correct boolean not null default false,
  unique (question_id, position)
);

-- La instantánea evita que la edición posterior de un cuestionario altere una partida histórica.
create table public.games (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  quiz_id uuid references public.quizzes(id) on delete set null,
  code text not null unique check (code ~ '^[0-9]{6}$'),
  quiz_snapshot jsonb not null,
  status public.game_status not null default 'lobby',
  join_open boolean not null default true,
  current_question_index integer not null default 0,
  question_started_at timestamptz,
  question_ends_at timestamptz,
  auto_advance_at timestamptz,
  paused_remaining_ms integer,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create table public.participants (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  session_hash text not null,
  name text not null check (char_length(name) between 2 and 30),
  active boolean not null default true,
  joined_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (game_id, session_hash)
);

create unique index participants_unique_active_name
  on public.participants (game_id, lower(name)) where active;

create table public.answers (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  participant_id uuid not null references public.participants(id) on delete cascade,
  question_id text not null,
  option_id text not null,
  answered_at timestamptz not null default now(),
  elapsed_ms integer not null check (elapsed_ms >= 0),
  is_correct boolean not null,
  points integer not null check (points >= 0),
  unique (game_id, participant_id, question_id)
);

create index questions_quiz_position_idx on public.questions (quiz_id, position);
create index options_question_position_idx on public.answer_options (question_id, position);
create index participants_game_idx on public.participants (game_id) where active;
create index answers_game_question_idx on public.answers (game_id, question_id);
create index answers_game_participant_idx on public.answers (game_id, participant_id);

alter table public.quizzes enable row level security;
alter table public.questions enable row level security;
alter table public.answer_options enable row level security;
alter table public.games enable row level security;
alter table public.participants enable row level security;
alter table public.answers enable row level security;

create policy "owners manage quizzes" on public.quizzes
  for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owners manage questions" on public.questions
  for all to authenticated using (exists (select 1 from public.quizzes q where q.id = quiz_id and q.owner_id = auth.uid()))
  with check (exists (select 1 from public.quizzes q where q.id = quiz_id and q.owner_id = auth.uid()));
create policy "owners manage options" on public.answer_options
  for all to authenticated using (exists (select 1 from public.questions p join public.quizzes q on q.id = p.quiz_id where p.id = question_id and q.owner_id = auth.uid()))
  with check (exists (select 1 from public.questions p join public.quizzes q on q.id = p.quiz_id where p.id = question_id and q.owner_id = auth.uid()));
create policy "owners manage games" on public.games
  for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owners read participants" on public.participants
  for select to authenticated using (exists (select 1 from public.games g where g.id = game_id and g.owner_id = auth.uid()));
create policy "owners read answers" on public.answers
  for select to authenticated using (exists (select 1 from public.games g where g.id = game_id and g.owner_id = auth.uid()));

-- No hay INSERT/UPDATE público directo en participantes ni respuestas.
-- Los invitados usan exclusivamente estas funciones, que validan estado y hora del servidor.
create or replace function public.join_game(p_code text, p_name text, p_session_token text)
returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp
as $$
declare
  v_game public.games;
  v_participant public.participants;
  v_hash text := encode(digest(p_session_token, 'sha256'), 'hex');
begin
  select * into v_game from public.games where code = p_code for update;
  if not found then raise exception 'GAME_NOT_FOUND'; end if;
  if v_game.status <> 'lobby' or not v_game.join_open then raise exception 'JOIN_CLOSED'; end if;
  if char_length(trim(p_name)) not between 2 and 30 then raise exception 'INVALID_NAME'; end if;

  select * into v_participant from public.participants where game_id = v_game.id and session_hash = v_hash;
  if found then
    update public.participants set active = true, last_seen_at = now() where id = v_participant.id returning * into v_participant;
  else
    insert into public.participants (game_id, session_hash, name)
    values (v_game.id, v_hash, trim(p_name)) returning * into v_participant;
  end if;
  return jsonb_build_object('participant_id', v_participant.id, 'name', v_participant.name, 'game_id', v_game.id);
exception when unique_violation then
  raise exception 'NAME_IN_USE';
end;
$$;

create or replace function public.submit_answer(p_code text, p_session_token text, p_question_id text, p_option_id text)
returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp
as $$
declare
  v_game public.games;
  v_participant public.participants;
  v_question jsonb;
  v_option jsonb;
  v_elapsed integer;
  v_correct boolean;
  v_points integer;
  v_mode text;
  v_base integer;
begin
  select * into v_game from public.games where code = p_code for update;
  if not found then raise exception 'GAME_NOT_FOUND'; end if;
  if v_game.status <> 'question' then raise exception 'QUESTION_CLOSED'; end if;

  select * into v_participant from public.participants
    where game_id = v_game.id and session_hash = encode(digest(p_session_token, 'sha256'), 'hex') and active;
  if not found then raise exception 'INVALID_SESSION'; end if;

  select value into v_question from jsonb_array_elements(v_game.quiz_snapshot->'questions') value
    where value->>'id' = p_question_id;
  if v_question is null then raise exception 'INVALID_QUESTION'; end if;
  if (v_game.quiz_snapshot->>'mode') <> 'individual'
     and (v_game.quiz_snapshot->'questions'->v_game.current_question_index->>'id') <> p_question_id then
    raise exception 'QUESTION_NOT_ACTIVE';
  end if;
  if (v_game.quiz_snapshot->>'mode') <> 'individual' and now() > v_game.question_ends_at + interval '500 milliseconds' then
    raise exception 'TIME_EXPIRED';
  end if;

  select value into v_option from jsonb_array_elements(v_question->'options') value
    where value->>'id' = p_option_id;
  if v_option is null then raise exception 'INVALID_OPTION'; end if;

  v_elapsed := greatest(0, floor(extract(epoch from (clock_timestamp() - coalesce(v_game.question_started_at, v_game.started_at))) * 1000)::integer);
  v_correct := (v_option->>'isCorrect')::boolean;
  v_mode := v_game.quiz_snapshot->>'scoring';
  v_base := coalesce((v_question->>'points')::integer, 1000);
  v_points := case
    when not v_correct then 0
    when v_mode = 'correct' then 1000
    when v_mode = 'custom' then v_base
    else round(v_base * (0.5 + greatest(0, least(1, 1 - v_elapsed::numeric / greatest(1, (v_question->>'seconds')::integer * 1000))) * 0.5))::integer
  end;

  insert into public.answers (game_id, participant_id, question_id, option_id, elapsed_ms, is_correct, points)
  values (v_game.id, v_participant.id, p_question_id, p_option_id, v_elapsed, v_correct, v_points);

  return jsonb_build_object('accepted', true, 'correct', v_correct, 'points', v_points, 'server_time', now());
exception when unique_violation then
  raise exception 'ALREADY_ANSWERED';
end;
$$;

revoke all on function public.join_game(text, text, text) from public;
revoke all on function public.submit_answer(text, text, text, text) from public;
grant execute on function public.join_game(text, text, text) to anon, authenticated;
grant execute on function public.submit_answer(text, text, text, text) to anon, authenticated;

-- Solo se publican cambios de estado necesarios para las suscripciones en vivo.
alter publication supabase_realtime add table public.games;
alter publication supabase_realtime add table public.participants;
alter publication supabase_realtime add table public.answers;
