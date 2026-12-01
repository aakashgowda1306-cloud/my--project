-- GK Academy — initial schema
-- Security model:
--   * Students may only READ their own rows (RLS). They never write directly.
--   * All writes go through the Next.js server using the service-role key, after the
--     server has verified the caller with Supabase Auth.
--   * Answer keys (question_bank answers, session_question_keys) have RLS enabled and
--     NO policies, so they are unreachable with the anon/authenticated keys.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- roles & profiles
create type public.app_role as enum ('student', 'admin');

create table public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  email           text not null,
  display_name    text not null check (char_length(display_name) between 1 and 80),
  role            public.app_role not null default 'student',
  email_reminders boolean not null default true,
  timezone        text not null default 'Asia/Kolkata',
  created_at      timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
  );
$$;

-- Create a profile automatically when someone signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), split_part(coalesce(new.email, 'Student'), '@', 1)), 80)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- content catalogue
-- Lesson content is authored as code (src/lib/content), validated by the test suite,
-- and mirrored here by `npm run content:sync` for reporting and administration.
create table public.departments (
  id          text primary key,
  name        text not null,
  description text not null,
  sort_order  smallint not null
);

create table public.chapters (
  id            text primary key,
  department_id text not null references public.departments (id) on delete cascade,
  title         text not null,
  sort_order    smallint not null,
  unique (department_id, title)
);
create index chapters_department_idx on public.chapters (department_id);

create table public.lessons (
  id              text primary key,
  department_id   text not null references public.departments (id) on delete cascade,
  chapter_id      text not null references public.chapters (id) on delete cascade,
  title           text not null,
  summary         text not null,
  minutes         smallint not null check (minutes > 0),
  content         jsonb not null,
  content_version text not null,
  published_at    timestamptz not null default now()
);
create index lessons_department_idx on public.lessons (department_id);
create index lessons_chapter_idx on public.lessons (chapter_id);

create table public.question_bank (
  id           text primary key,
  lesson_id    text not null references public.lessons (id) on delete cascade,
  kind         text not null check (kind in ('static', 'generated')),
  difficulty   smallint not null check (difficulty between 1 and 3),
  -- populated for static questions only; generated questions are parameterised templates
  prompt       text,
  options      jsonb check (options is null or jsonb_array_length(options) = 4),
  answer_index smallint check (answer_index between 0 and 3),
  explanation  text,
  check (kind = 'generated' or (prompt is not null and options is not null and answer_index is not null))
);
create index question_bank_lesson_idx on public.question_bank (lesson_id);

-- ---------------------------------------------------------------- daily learning
create table public.daily_sessions (
  id                 uuid primary key default gen_random_uuid(),
  student_id         uuid not null references public.profiles (id) on delete cascade,
  lesson_date        date not null,
  lesson_ids         text[] not null check (cardinality(lesson_ids) = 5),
  completed_sections smallint[] not null default '{}',
  created_at         timestamptz not null default now(),
  submitted_at       timestamptz,
  score              smallint check (score between 0 and 5),
  unique (student_id, lesson_date),
  check ((submitted_at is null) = (score is null))
);

create table public.session_questions (
  session_id    uuid not null references public.daily_sessions (id) on delete cascade,
  student_id    uuid not null references public.profiles (id) on delete cascade,
  position      smallint not null check (position between 0 and 4),
  question_id   text not null,
  department_id text not null references public.departments (id),
  lesson_id     text not null,
  difficulty    smallint not null check (difficulty between 1 and 3),
  prompt        text not null,
  options       jsonb not null check (jsonb_array_length(options) = 4),
  primary key (session_id, position),
  -- The no-repeat guarantee, enforced by the database.
  unique (student_id, question_id)
);
create index session_questions_department_idx on public.session_questions (department_id);

create table public.session_question_keys (
  session_id   uuid not null,
  position     smallint not null,
  answer_index smallint not null check (answer_index between 0 and 3),
  explanation  text not null,
  primary key (session_id, position),
  foreign key (session_id, position) references public.session_questions (session_id, position) on delete cascade
);

create table public.attempt_answers (
  session_id     uuid not null,
  position       smallint not null,
  student_id     uuid not null references public.profiles (id) on delete cascade,
  selected_index smallint check (selected_index between 0 and 3),
  answer_index   smallint not null check (answer_index between 0 and 3),
  is_correct     boolean not null,
  explanation    text not null,
  answered_at    timestamptz not null default now(),
  primary key (session_id, position),
  foreign key (session_id, position) references public.session_questions (session_id, position) on delete cascade
);
create index attempt_answers_student_idx on public.attempt_answers (student_id);

-- ---------------------------------------------------------------- delivery
create table public.notifications (
  id          bigint generated always as identity primary key,
  student_id  uuid not null references public.profiles (id) on delete cascade,
  lesson_date date not null,
  channel     text not null check (channel in ('email')),
  status      text not null check (status in ('pending', 'sent', 'failed', 'skipped')),
  detail      text,
  created_at  timestamptz not null default now(),
  sent_at     timestamptz,
  unique (student_id, lesson_date, channel)
);
create index notifications_date_status_idx on public.notifications (lesson_date, status);

-- ---------------------------------------------------------------- row-level security
alter table public.profiles              enable row level security;
alter table public.departments           enable row level security;
alter table public.chapters              enable row level security;
alter table public.lessons               enable row level security;
alter table public.question_bank         enable row level security;
alter table public.daily_sessions        enable row level security;
alter table public.session_questions     enable row level security;
alter table public.session_question_keys enable row level security;
alter table public.attempt_answers       enable row level security;
alter table public.notifications         enable row level security;

create policy "profiles: read own or admin" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
-- Students can change only these columns; role is never self-assignable.
revoke update on public.profiles from authenticated;
grant update (display_name, email_reminders, timezone) on public.profiles to authenticated;

create policy "catalogue: read departments" on public.departments for select to authenticated using (true);
create policy "catalogue: read chapters"    on public.chapters    for select to authenticated using (true);
create policy "catalogue: read lessons"     on public.lessons     for select to authenticated using (published_at <= now());
-- question_bank: no policies (contains answers).

create policy "sessions: read own or admin" on public.daily_sessions
  for select to authenticated using (student_id = (select auth.uid()) or (select public.is_admin()));
create policy "session questions: read own or admin" on public.session_questions
  for select to authenticated using (student_id = (select auth.uid()) or (select public.is_admin()));
-- session_question_keys: no policies (answer key, server-only).
create policy "answers: read own or admin" on public.attempt_answers
  for select to authenticated using (student_id = (select auth.uid()) or (select public.is_admin()));
create policy "notifications: read own or admin" on public.notifications
  for select to authenticated using (student_id = (select auth.uid()) or (select public.is_admin()));

-- ---------------------------------------------------------------- server-side procedures
-- Both run in a single transaction and are executable only by the service role.

-- Creates a session with its questions and hidden keys atomically.
-- Returns the session id; if a session already exists for that date, returns it unchanged.
create or replace function public.create_daily_session(
  p_student_id uuid,
  p_lesson_date date,
  p_lesson_ids text[],
  p_questions jsonb -- [{position, questionId, department, lessonId, difficulty, prompt, options, answerIndex, explanation}]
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
    (session_id, student_id, position, question_id, department_id, lesson_id, difficulty, prompt, options)
  select v_id, p_student_id, (q ->> 'position')::smallint, q ->> 'questionId', q ->> 'department',
         q ->> 'lessonId', (q ->> 'difficulty')::smallint, q ->> 'prompt', q -> 'options'
  from jsonb_array_elements(p_questions) q;

  insert into public.session_question_keys (session_id, position, answer_index, explanation)
  select v_id, (q ->> 'position')::smallint, (q ->> 'answerIndex')::smallint, q ->> 'explanation'
  from jsonb_array_elements(p_questions) q;

  if (select count(*) from public.session_questions where session_id = v_id) <> 5 then
    raise exception 'a daily session must contain exactly five questions';
  end if;
  return v_id;
end;
$$;

-- Grades a submission against the hidden key exactly once.
create or replace function public.submit_attempt(
  p_student_id uuid,
  p_lesson_date date,
  p_selections smallint[] -- length 5, null for unanswered
)
returns smallint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.daily_sessions%rowtype;
  v_score smallint;
begin
  select * into v_session from public.daily_sessions
  where student_id = p_student_id and lesson_date = p_lesson_date
  for update;

  if not found then
    raise exception 'session not found' using errcode = 'P0002';
  end if;
  if v_session.submitted_at is not null then
    raise exception 'already submitted' using errcode = 'P0001';
  end if;

  insert into public.attempt_answers (session_id, position, student_id, selected_index, answer_index, is_correct, explanation)
  select k.session_id, k.position, p_student_id,
         case when p_selections[k.position + 1] between 0 and 3 then p_selections[k.position + 1] end,
         k.answer_index,
         coalesce(p_selections[k.position + 1] = k.answer_index, false),
         k.explanation
  from public.session_question_keys k
  where k.session_id = v_session.id;

  select count(*) filter (where is_correct) into v_score
  from public.attempt_answers where session_id = v_session.id;

  update public.daily_sessions set submitted_at = now(), score = v_score where id = v_session.id;
  return v_score;
end;
$$;

revoke all on function public.create_daily_session(uuid, date, text[], jsonb) from public, anon, authenticated;
revoke all on function public.submit_attempt(uuid, date, smallint[]) from public, anon, authenticated;
grant execute on function public.create_daily_session(uuid, date, text[], jsonb) to service_role;
grant execute on function public.submit_attempt(uuid, date, smallint[]) to service_role;
