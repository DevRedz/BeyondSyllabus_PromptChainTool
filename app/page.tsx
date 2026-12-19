import Link from "next/link";
import { createChain } from "./actions";
import Flash from "@/components/flash";
import SubmitButton from "@/components/submit-button";
import { requireSuperadmin } from "@/lib/auth";

type Row = {
  id: string;
  name: string;
  description: string;
  source_llm_call_id: string | null;
  prompt_chain_steps: { count: number }[];
  ai_generated_media: { count: number }[];
};

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>;
}) {
  const { db, user } = await requireSuperadmin();
  const flash = await searchParams;
  const { data: chains, error } = await db
    .from("prompt_chains")
    .select("id, name, description, source_llm_call_id, prompt_chain_steps(count), ai_generated_media(count)")
    .order("created_at", { ascending: false })
    .returns<Row[]>();

  return (
    <>
      <div className="title">
        <h1>Prompt chains</h1>
        <form action="/auth/sign-out" method="post">
          <span className="muted">{user.email}</span> <button>Sign out</button>
        </form>
      </div>
      <Flash notice={flash.notice} error={error?.message ?? flash.error} />
      <div className="columns">
        <section>
          {chains?.length === 0 && <p className="muted">No chains yet. Create one to start.</p>}
          <ul className="chains">
            {chains?.map((chain) => (
              <li key={chain.id}>
                <Link href={`/chains/${chain.id}`} className="card">
                  <strong>
                    {chain.name} {chain.source_llm_call_id && <span className="badge running">replay</span>}
                  </strong>
                  <span>{chain.description}</span>
                  <small>
                    {chain.prompt_chain_steps[0]?.count ?? 0} steps ·{" "}
                    {chain.ai_generated_media[0]?.count ?? 0} runs
                  </small>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <section className="card">
          <h2>New chain</h2>
          <form action={createChain} className="stack">
            <label>
              Name
              <input name="name" required maxLength={120} />
            </label>
            <label>
              Description
              <textarea name="description" rows={3} />
            </label>
            <SubmitButton className="primary">Create chain</SubmitButton>
          </form>
        </section>
      </div>
    </>
  );
}
