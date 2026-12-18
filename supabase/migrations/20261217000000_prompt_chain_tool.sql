-- Prompt chain tool schema. Safe to run more than once.
begin;

-- 1. Superadmin flag. Only the SQL editor / service key may change it, so that a
--    signed-in user cannot promote themselves through the public API.
alter table public.profiles add column if not exists is_superadmin boolean not null default false;

create or replace function public.protect_is_superadmin() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') then
    if (tg_op = 'INSERT' and new.is_superadmin)
       or (tg_op = 'UPDATE' and new.is_superadmin is distinct from old.is_superadmin) then
      raise exception 'is_superadmin cannot be changed by this role';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists protect_is_superadmin on public.profiles;
create trigger protect_is_superadmin before insert or update on public.profiles
for each row execute function public.protect_is_superadmin();

-- 2. Models
create table if not exists public.llm_providers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.llm_models (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.llm_providers(id),
  name text not null unique,
  model_id text not null,
  supports_temperature boolean not null default true,
  reasoning_effort text check (reasoning_effort in ('none', 'low', 'medium', 'high')),
  created_at timestamptz not null default now()
);

-- 3. Chains and steps
create table if not exists public.prompt_chains (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120),
  description text not null default '',
  created_by_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.prompt_chain_steps (
  id uuid primary key default gen_random_uuid(),
  prompt_chain_id uuid not null references public.prompt_chains(id) on delete cascade,
  position integer not null check (position > 0),
  name text not null check (length(btrim(name)) between 1 and 120),
  system_prompt text not null default '',
  user_prompt text not null check (length(btrim(user_prompt)) > 0),
  llm_model_id uuid not null references public.llm_models(id),
  temperature numeric(3,2) check (temperature between 0 and 2),
  include_image boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (prompt_chain_id, position) deferrable initially deferred
);

-- 4. Generated media and the response of every step
create table if not exists public.ai_generated_media (
  id uuid primary key default gen_random_uuid(),
  prompt_chain_id uuid not null references public.prompt_chains(id) on delete cascade,
  created_by_user_id uuid references auth.users(id) on delete set null,
  image_path text,
  input_text text,
  output_text text,
  status text not null default 'running' check (status in ('running', 'succeeded', 'failed')),
  error text,
  created_at timestamptz not null default now()
);
create index if not exists ai_generated_media_chain_idx
  on public.ai_generated_media (prompt_chain_id, created_at desc);

create table if not exists public.llm_responses (
  id uuid primary key default gen_random_uuid(),
  media_id uuid not null references public.ai_generated_media(id) on delete cascade,
  prompt_chain_step_id uuid references public.prompt_chain_steps(id) on delete set null,
  position integer not null,
  step_name text not null,
  model_id text not null,
  temperature numeric(3,2),
  system_prompt text not null default '',
  user_prompt text not null,
  response_text text,
  error text,
  duration_ms integer,
  created_at timestamptz not null default now()
);
create index if not exists llm_responses_media_idx on public.llm_responses (media_id, position);

-- 5. Atomic reorder and delete
create or replace function public.reorder_prompt_chain_steps(p_chain_id uuid, p_step_ids uuid[])
returns void language plpgsql set search_path = '' as $$
declare total integer; matched integer;
begin
  perform 1 from public.prompt_chains where id = p_chain_id for update;
  select count(*), count(*) filter (where id = any(p_step_ids)) into total, matched
    from public.prompt_chain_steps where prompt_chain_id = p_chain_id;
  if total <> matched or total <> coalesce(cardinality(p_step_ids), 0) then
    raise exception 'The steps changed. Reload the page and try again.';
  end if;
  update public.prompt_chain_steps
    set position = array_position(p_step_ids, id), updated_at = now()
    where prompt_chain_id = p_chain_id;
end $$;

create or replace function public.delete_prompt_chain_step(p_step_id uuid)
returns void language plpgsql set search_path = '' as $$
declare chain uuid; removed integer;
begin
  select prompt_chain_id into chain from public.prompt_chain_steps where id = p_step_id;
  if chain is null then return; end if;
  perform 1 from public.prompt_chains where id = chain for update;
  delete from public.prompt_chain_steps where id = p_step_id returning position into removed;
  update public.prompt_chain_steps set position = position - 1
    where prompt_chain_id = chain and position > removed;
end $$;

revoke all on function public.reorder_prompt_chain_steps(uuid, uuid[]) from public, anon, authenticated;
revoke all on function public.delete_prompt_chain_step(uuid) from public, anon, authenticated;
grant execute on function public.reorder_prompt_chain_steps(uuid, uuid[]) to service_role;
grant execute on function public.delete_prompt_chain_step(uuid) to service_role;

-- 6. Lock the tables to the server (service key). No browser access.
alter table public.llm_providers enable row level security;
alter table public.llm_models enable row level security;
alter table public.prompt_chains enable row level security;
alter table public.prompt_chain_steps enable row level security;
alter table public.ai_generated_media enable row level security;
alter table public.llm_responses enable row level security;
grant all on public.llm_providers, public.llm_models, public.prompt_chains,
  public.prompt_chain_steps, public.ai_generated_media, public.llm_responses to service_role;

insert into storage.buckets (id, name, public)
values ('prompt-chain-media', 'prompt-chain-media', false)
on conflict (id) do nothing;

-- 7. Starting data: two models and the three-step example chain.
insert into public.llm_providers (name) values ('OpenAI') on conflict (name) do nothing;

insert into public.llm_models (provider_id, name, model_id, supports_temperature, reasoning_effort)
select p.id, m.name, m.model_id, true, m.effort
from public.llm_providers p,
  (values ('GPT-6 Luna', 'gpt-6-luna', 'none'),
          ('GPT-4o mini (retires 2027-01-14)', 'gpt-4o-mini', null)) as m(name, model_id, effort)
where p.name = 'OpenAI'
on conflict (name) do nothing;

with chain as (
  insert into public.prompt_chains (name, description)
  select 'Image to captions', 'Describe an image, find the joke, write five captions.'
  where not exists (select 1 from public.prompt_chains where name = 'Image to captions')
  returning id
)
insert into public.prompt_chain_steps
  (prompt_chain_id, position, name, system_prompt, user_prompt, llm_model_id, include_image)
select chain.id, s.position, s.name, s.system_prompt, s.user_prompt, m.id, s.include_image
from chain, public.llm_models m,
  (values
    (1, 'Describe the image', 'You describe images accurately and concretely.',
     'Describe this image in one short paragraph.', true),
    (2, 'Find the funny angle', 'You are a sharp, kind comedy writer.',
     E'Say something funny about this scene:\n\n{{previous_output}}', false),
    (3, 'Write captions', 'You write short, punchy captions.',
     E'Write five short, funny captions based on this. Number them 1 to 5.\n\n{{previous_output}}', false)
  ) as s(position, name, system_prompt, user_prompt, include_image)
where m.name = 'GPT-6 Luna';

commit;
