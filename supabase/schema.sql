-- ============================================================================
-- AutoPilot PM — Multi-Tenant PostgreSQL + Row-Level Security (RLS) Schema
-- Security Model: "Read-Autonomous, Write-Gated" + Immutable Audit Trail
-- ============================================================================

create extension if not exists "pgcrypto";

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  plan_tier text not null default 'starter' check (plan_tier in ('starter', 'pro', 'agency')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'pm' check (role in ('owner', 'admin', 'pm', 'viewer')),
  created_at timestamptz not null default now(),
  unique (workspace_id, user_id)
);

create table if not exists public.oauth_connections (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  provider text not null check (provider in ('jira', 'linear', 'github', 'slack', 'email')),
  account_label text not null,
  encrypted_access_token text not null,
  token_fingerprint text not null,
  scopes text[] not null default '{}',
  status text not null default 'active' check (status in ('active', 'revoked', 'expired')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, provider)
);

create table if not exists public.sow_baselines (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  client_name text not null,
  project_name text not null,
  hourly_rate_usd numeric(10, 2) not null default 165.00,
  included_deliverables text not null,
  explicit_exclusions text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.agent_proposals (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  workflow text not null check (workflow in ('sprint_radar', 'meeting_to_stories', 'scope_guard')),
  target_system text not null check (target_system in ('jira', 'github', 'slack', 'email')),
  action_type text not null,
  risk_level text not null default 'medium' check (risk_level in ('low', 'medium', 'high', 'critical')),
  title text not null,
  rationale text not null,
  target_identifier text not null,
  payload jsonb not null,
  status text not null default 'pending_approval'
    check (status in ('pending_approval', 'approved', 'executed', 'rejected', 'failed')),
  proposed_by text not null default 'autopilot-agent-v1',
  decided_by uuid references auth.users(id) on delete set null,
  decided_by_email text,
  decision_reason text,
  execution_receipt jsonb,
  decided_at timestamptz,
  executed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  proposal_id uuid references public.agent_proposals(id) on delete set null,
  actor_type text not null check (actor_type in ('agent', 'human_pm', 'system')),
  actor_identifier text not null,
  event_type text not null,
  target_system text not null,
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  previous_hash text not null,
  entry_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_workspace_members_user on public.workspace_members(user_id);
create index if not exists idx_proposals_workspace_status on public.agent_proposals(workspace_id, status, created_at desc);
create index if not exists idx_audit_logs_workspace_created on public.audit_logs(workspace_id, created_at desc);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_workspaces_updated on public.workspaces;
create trigger trg_workspaces_updated before update on public.workspaces
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_oauth_updated on public.oauth_connections;
create trigger trg_oauth_updated before update on public.oauth_connections
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_proposals_updated on public.agent_proposals;
create trigger trg_proposals_updated before update on public.agent_proposals
  for each row execute function public.touch_updated_at();

create or replace function public.prevent_audit_log_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'SECURITY VIOLATION: audit_logs is immutable and append-only (% blocked)', tg_op;
end;
$$;

drop trigger if exists trg_audit_no_update on public.audit_logs;
create trigger trg_audit_no_update
  before update on public.audit_logs
  for each row execute function public.prevent_audit_log_mutation();

drop trigger if exists trg_audit_no_delete on public.audit_logs;
create trigger trg_audit_no_delete
  before delete on public.audit_logs
  for each row execute function public.prevent_audit_log_mutation();

create or replace function public.is_workspace_member(target_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = target_workspace_id
      and wm.user_id = auth.uid()
  );
$$;

create or replace function public.is_workspace_pm_or_admin(target_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = target_workspace_id
      and wm.user_id = auth.uid()
      and wm.role in ('owner', 'admin', 'pm')
  );
$$;

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.oauth_connections enable row level security;
alter table public.sow_baselines enable row level security;
alter table public.agent_proposals enable row level security;
alter table public.audit_logs enable row level security;

create policy "Members can view their workspaces"
  on public.workspaces for select
  using (public.is_workspace_member(id));

create policy "Authenticated users can create workspaces"
  on public.workspaces for insert
  with check (auth.uid() is not null and created_by = auth.uid());

create policy "Members can view workspace roster"
  on public.workspace_members for select
  using (public.is_workspace_member(workspace_id));

create policy "Members can view masked connection metadata"
  on public.oauth_connections for select
  using (public.is_workspace_member(workspace_id));

create policy "PMs/Admins can manage encrypted OAuth connections"
  on public.oauth_connections for all
  using (public.is_workspace_pm_or_admin(workspace_id))
  with check (public.is_workspace_pm_or_admin(workspace_id));

create policy "Members can read SOW baselines"
  on public.sow_baselines for select
  using (public.is_workspace_member(workspace_id));

create policy "PMs/Admins can manage SOW baselines"
  on public.sow_baselines for all
  using (public.is_workspace_pm_or_admin(workspace_id))
  with check (public.is_workspace_pm_or_admin(workspace_id));

create policy "Members can view proposals"
  on public.agent_proposals for select
  using (public.is_workspace_member(workspace_id));

create policy "PMs/Admins can insert proposals"
  on public.agent_proposals for insert
  with check (public.is_workspace_pm_or_admin(workspace_id) and status = 'pending_approval');

create policy "PMs/Admins can approve or reject proposals"
  on public.agent_proposals for update
  using (public.is_workspace_pm_or_admin(workspace_id))
  with check (public.is_workspace_pm_or_admin(workspace_id));

create policy "Members can read workspace audit logs"
  on public.audit_logs for select
  using (public.is_workspace_member(workspace_id));

create policy "Members/Server can append audit logs"
  on public.audit_logs for insert
  with check (public.is_workspace_member(workspace_id));
