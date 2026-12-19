-- API de ejecución para celulares y control del anfitrión.

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.quizzes, public.questions, public.answer_options to authenticated;
grant select, insert, update, delete on public.games to authenticated;
grant select, update on public.participants to authenticated;
grant select on public.answers to authenticated;

create policy "owners update participants" on public.participants
  for update to authenticated
  using (exists (select 1 from public.games g where g.id = game_id and g.owner_id = auth.uid()))
  with check (exists (select 1 from public.games g where g.id = game_id and g.owner_id = auth.uid()));

create or replace function public.get_game_state(p_code text, p_session_token text default null)
returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp
as $$
declare
  v_game public.games;
  v_participant_id uuid;
  v_snapshot jsonb;
  v_participants jsonb;
  v_answers jsonb;
begin
  select * into v_game from public.games where code = upper(trim(p_code));
  if not found then raise exception 'GAME_NOT_FOUND'; end if;

  if p_session_token is not null and p_session_token <> '' then
    select id into v_participant_id
    from public.participants
    where game_id = v_game.id
      and session_hash = encode(digest(p_session_token, 'sha256'), 'hex');
  end if;

  v_snapshot := v_game.quiz_snapshot;
  if auth.uid() is distinct from v_game.owner_id
     and v_game.status not in ('revealed', 'finished') then
    select jsonb_set(v_snapshot, '{questions}', coalesce(jsonb_agg(
      jsonb_set(q.item, '{options}', (
        select coalesce(jsonb_agg(o.item - 'isCorrect' order by o.position), '[]'::jsonb)
        from jsonb_array_elements(q.item->'options') with ordinality as o(item, position)
      )) order by q.position
    ), '[]'::jsonb))
    into v_snapshot
    from jsonb_array_elements(v_snapshot->'questions') with ordinality as q(item, position);
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id,
    'sessionId', '',
    'name', p.name,
    'joinedAt', p.joined_at,
    'active', p.active
  ) order by p.joined_at), '[]'::jsonb)
  into v_participants
  from public.participants p
  where p.game_id = v_game.id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id,
    'participantId', a.participant_id,
    'questionId', a.question_id,
    'optionId', a.option_id,
    'answeredAt', a.answered_at,
    'elapsedMs', a.elapsed_ms,
    'correct', a.is_correct,
    'points', a.points
  ) order by a.answered_at), '[]'::jsonb)
  into v_answers
  from public.answers a
  where a.game_id = v_game.id
    and (
      auth.uid() = v_game.owner_id
      or v_game.status in ('revealed', 'finished')
      or a.participant_id = v_participant_id
    );

  return jsonb_build_object(
    'id', v_game.id,
    'code', v_game.code,
    'quizId', coalesce(v_game.quiz_id::text, v_game.quiz_snapshot->>'id', ''),
    'quizSnapshot', v_snapshot,
    'createdAt', v_game.created_at,
    'startedAt', v_game.started_at,
    'finishedAt', v_game.finished_at,
    'status', v_game.status,
    'joinOpen', v_game.join_open,
    'currentQuestionIndex', v_game.current_question_index,
    'questionStartedAt', v_game.question_started_at,
    'questionEndsAt', v_game.question_ends_at,
    'pausedRemainingMs', v_game.paused_remaining_ms,
    'autoAdvanceAt', v_game.auto_advance_at,
    'participants', v_participants,
    'answers', v_answers
  );
end;
$$;

revoke all on function public.get_game_state(text, text) from public;
grant execute on function public.get_game_state(text, text) to anon, authenticated;

