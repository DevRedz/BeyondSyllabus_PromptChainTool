-- Consumer calls and replay. Run after the Beyond Syllabus consumer app's
-- 20261219120000_create_llm_calls.sql, in the same Supabase project.
begin;

do $$
begin
  if to_regclass('public.llm_calls') is null then
    raise exception 'public.llm_calls is missing. Run the consumer app migration 20261219120000_create_llm_calls.sql first.';
  end if;
end $$;

-- A chain made from a consumer call keeps a link to it, for side-by-side comparison.
alter table public.prompt_chains
  add column if not exists source_llm_call_id uuid references public.llm_calls (id) on delete set null;
create index if not exists prompt_chains_source_call_idx
  on public.prompt_chains (source_llm_call_id) where source_llm_call_id is not null;

-- Steps can ask for structured output and cap output length, as the consumer app does.
alter table public.prompt_chain_steps
  add column if not exists max_output_tokens integer
    check (max_output_tokens is null or max_output_tokens between 1 and 100000),
  add column if not exists text_format jsonb
    check (text_format is null or jsonb_typeof(text_format) = 'object');

-- Token counts per step, to compare with the original call.
alter table public.llm_responses
  add column if not exists input_tokens integer,
  add column if not exists output_tokens integer;

commit;
