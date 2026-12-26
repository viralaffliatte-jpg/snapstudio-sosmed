create table if not exists public.resolved_links (
  id bigint generated always as identity primary key,
  workspace_id text not null check (char_length(workspace_id) between 16 and 64),
  source_url text not null check (char_length(source_url) between 8 and 2048),
  platform text not null check (platform in ('tiktok', 'instagram', 'facebook', 'youtube', 'rednote', 'shopee', 'other')),
  title text,
  author text,
  thumbnail_url text,
  metadata jsonb not null default '{}'::jsonb,
  extractor_status text not null default 'metadata_only' check (extractor_status in ('metadata_only', 'extracted', 'error')),
  created_at timestamptz not null default now()
);

create table if not exists public.video_projects (
  id bigint generated always as identity primary key,
  workspace_id text not null check (char_length(workspace_id) between 16 and 64),
  title text not null check (char_length(title) between 1 and 200),
  target_platforms text[] not null default array['tiktok']::text[],
  aspect_ratio text not null check (aspect_ratio in ('9:16', '3:4', '1:1', '16:9')),
  resolution text not null,
  fps integer not null default 30 check (fps between 24 and 60),
  duration_seconds numeric(6,2) not null default 6.00 check (duration_seconds > 0),
  slides jsonb not null default '[]'::jsonb,
  caption_kit jsonb not null default '{}'::jsonb,
  source_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_resolved_links_workspace_created
  on public.resolved_links (workspace_id, created_at desc);

create index if not exists idx_video_projects_workspace_updated
  on public.video_projects (workspace_id, updated_at desc);

alter table public.resolved_links enable row level security;
alter table public.video_projects enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.resolved_links to anon, authenticated;
grant select, insert, update, delete on public.video_projects to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;

create policy resolved_links_select on public.resolved_links
  for select to anon, authenticated
  using (workspace_id = (select nullif((current_setting('request.headers', true)::jsonb ->> 'x-workspace-id'), '')));

create policy resolved_links_insert on public.resolved_links
  for insert to anon, authenticated
  with check (workspace_id = (select nullif((current_setting('request.headers', true)::jsonb ->> 'x-workspace-id'), '')));

create policy resolved_links_update on public.resolved_links
  for update to anon, authenticated
  using (workspace_id = (select nullif((current_setting('request.headers', true)::jsonb ->> 'x-workspace-id'), '')))
  with check (workspace_id = (select nullif((current_setting('request.headers', true)::jsonb ->> 'x-workspace-id'), '')));

create policy resolved_links_delete on public.resolved_links
  for delete to anon, authenticated
  using (workspace_id = (select nullif((current_setting('request.headers', true)::jsonb ->> 'x-workspace-id'), '')));

create policy video_projects_select on public.video_projects
  for select to anon, authenticated
  using (workspace_id = (select nullif((current_setting('request.headers', true)::jsonb ->> 'x-workspace-id'), '')));

create policy video_projects_insert on public.video_projects
  for insert to anon, authenticated
  with check (workspace_id = (select nullif((current_setting('request.headers', true)::jsonb ->> 'x-workspace-id'), '')));

create policy video_projects_update on public.video_projects
  for update to anon, authenticated
  using (workspace_id = (select nullif((current_setting('request.headers', true)::jsonb ->> 'x-workspace-id'), '')))
  with check (workspace_id = (select nullif((current_setting('request.headers', true)::jsonb ->> 'x-workspace-id'), '')));

create policy video_projects_delete on public.video_projects
  for delete to anon, authenticated
  using (workspace_id = (select nullif((current_setting('request.headers', true)::jsonb ->> 'x-workspace-id'), '')));
