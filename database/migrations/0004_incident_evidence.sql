-- =====================================================================
-- 0004 — Evidence attachments for incidents (additive: new table only).
-- A learner can attach evidence they can see (shared lab evidence or
-- their own) to an incident they own. Nothing else can be attached.
-- =====================================================================

create table public.incident_evidence (
  incident_id uuid not null references public.incidents (id) on delete cascade,
  evidence_id uuid not null references public.evidence_items (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  note        text check (char_length(note) <= 1000),
  attached_at timestamptz not null default now(),
  primary key (incident_id, evidence_id)
);
create index incident_evidence_evidence_idx on public.incident_evidence (evidence_id);

alter table public.incident_evidence enable row level security;

revoke all on public.incident_evidence from anon, authenticated;
grant select, insert, delete on public.incident_evidence to authenticated;
grant all on public.incident_evidence to service_role;

create policy incident_evidence_read on public.incident_evidence for select to authenticated
  using (exists (select 1 from public.incidents i where i.id = incident_id and i.owner_id = (select auth.uid())));

create policy incident_evidence_attach on public.incident_evidence for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.incidents i where i.id = incident_id and i.owner_id = (select auth.uid()))
    and exists (select 1 from public.evidence_items e where e.id = evidence_id
                and (e.owner_id is null or e.owner_id = (select auth.uid()))));

create policy incident_evidence_detach on public.incident_evidence for delete to authenticated
  using (exists (select 1 from public.incidents i where i.id = incident_id and i.owner_id = (select auth.uid())));
