-- GK Academy — sixth department (Programming in Python)
-- * A daily session now has one lesson and one question per department (currently 6),
--   so the fixed "exactly five" constraints become "one per lesson, up to 12".
-- * Questions can carry a Python code listing that is shown with the prompt.

alter table public.daily_sessions drop constraint daily_sessions_lesson_ids_check;
alter table public.daily_sessions add constraint daily_sessions_lesson_ids_check
  check (cardinality(lesson_ids) between 1 and 12);

alter table public.daily_sessions drop constraint daily_sessions_score_check;
alter table public.daily_sessions add constraint daily_sessions_score_check
  check (score between 0 and cardinality(lesson_ids));

alter table public.session_questions drop constraint session_questions_position_check;
alter table public.session_questions add constraint session_questions_position_check
  check (position between 0 and 11);

alter table public.session_questions add column code text
  check (code is null or char_length(code) <= 4000);

create or replace function public.create_daily_session(
  p_student_id uuid,
  p_lesson_date date,
  p_lesson_ids text[],
  p_questions jsonb -- [{position, questionId, department, lessonId, difficulty, prompt, code?, options, answerIndex, explanation}]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.daily_sessions (student_id, lesson_date, lesson_ids)
  values (p_student_id, p_lesson_date, p_lesson_ids)
  on conflict (student_id, lesson_date) do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id from public.daily_sessions
    where student_id = p_student_id and lesson_date = p_lesson_date;
    return v_id;
  end if;

  insert into public.session_questions
    (session_id, student_id, position, question_id, department_id, lesson_id, difficulty, prompt, code, options)
  select v_id, p_student_id, (q ->> 'position')::smallint, q ->> 'questionId', q ->> 'department',
         q ->> 'lessonId', (q ->> 'difficulty')::smallint, q ->> 'prompt', q ->> 'code', q -> 'options'
  from jsonb_array_elements(p_questions) q;

  insert into public.session_question_keys (session_id, position, answer_index, explanation)
  select v_id, (q ->> 'position')::smallint, (q ->> 'answerIndex')::smallint, q ->> 'explanation'
  from jsonb_array_elements(p_questions) q;

  if (select count(*) from public.session_questions where session_id = v_id) <> cardinality(p_lesson_ids) then
    raise exception 'a daily session must contain exactly one question per lesson';
  end if;
  return v_id;
end;
$$;

revoke all on function public.create_daily_session(uuid, date, text[], jsonb) from public, anon, authenticated;
grant execute on function public.create_daily_session(uuid, date, text[], jsonb) to service_role;
