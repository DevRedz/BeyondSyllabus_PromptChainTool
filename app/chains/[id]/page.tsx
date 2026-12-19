import Link from "next/link";
import { notFound } from "next/navigation";
import { createStep, deleteChain, deleteStep, moveStep, updateChain, updateStep } from "../../actions";
import Flash from "@/components/flash";
import GenerateForm from "@/components/generate-form";
import StepFields from "@/components/step-fields";
import SubmitButton from "@/components/submit-button";
import { requireSuperadmin } from "@/lib/auth";
import { formatOutput, isJson } from "@/lib/format";
import { BUCKET, UUID, featureLabel, type Chain, type LlmCall, type Media, type Model, type Step } from "@/lib/types";

export default async function ChainPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ notice?: string; error?: string; compare?: string }>;
}) {
  const { db } = await requireSuperadmin();
  const { id } = await params;
  const flash = await searchParams;
  if (!UUID.test(id)) notFound();

  const [chainResult, stepsResult, modelsResult, mediaResult] = await Promise.all([
    db.from("prompt_chains").select("*").eq("id", id).maybeSingle<Chain>(),
    db.from("prompt_chain_steps").select("*").eq("prompt_chain_id", id).order("position").returns<Step[]>(),
    db.from("llm_models").select("*").order("name").returns<Model[]>(),
    db
      .from("ai_generated_media")
      .select("*, llm_responses(*)", { count: "exact" })
      .eq("prompt_chain_id", id)
      .order("created_at", { ascending: false })
      .limit(20)
      .returns<Media[]>(),
  ]);
  const failed = [chainResult, stepsResult, modelsResult, mediaResult].find((r) => r.error);
  if (failed?.error) throw new Error(failed.error.message);
  const chain = chainResult.data;
  if (!chain) notFound();
  const steps = stepsResult.data ?? [];
  const models = modelsResult.data ?? [];
  const media = mediaResult.data ?? [];

  let source: LlmCall | null = null;
  if (chain.source_llm_call_id) {
    const { data } = await db
      .from("llm_calls")
      .select("*, courses(course_code, title)")
      .eq("id", chain.source_llm_call_id)
      .maybeSingle<LlmCall>();
    source = data;
  }
  const compared =
    media.find((item) => item.id === flash.compare) ??
    media.find((item) => item.status === "succeeded") ??
    media[0];
  const wantsJson = steps.some((step) => step.text_format);

  const paths = media.flatMap((row) => (row.image_path ? [row.image_path] : []));
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data } = await db.storage.from(BUCKET).createSignedUrls(paths, 60 * 60);
    data?.forEach((item) => {
      if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
    });
  }

  return (
    <>
      <Link href="/">← All chains</Link>
      <h1>{chain.name}</h1>
      <Flash notice={flash.notice} error={flash.error} />
      {chain.description && <p className="muted">{chain.description}</p>}

      {source && (
        <section className="compare-section">
          <h2>Compare with the original</h2>
          <div className="compare">
            <article className="card">
              <div className="meta">
                <strong>Original · {featureLabel(source.feature)}</strong>
                <span className={`badge ${source.status}`}>{source.status}</span>
              </div>
              <small>
                {source.model}
                {source.duration_ms !== null && ` · ${(source.duration_ms / 1000).toFixed(1)}s`}
                {source.output_tokens !== null && ` · ${source.input_tokens ?? "–"} in / ${source.output_tokens} out tokens`}
                {wantsJson && source.response_text && (isJson(source.response_text) ? " · valid JSON" : " · not JSON")}
              </small>
              <pre>{source.response_text ? formatOutput(source.response_text) : source.error ?? "(no text returned)"}</pre>
              <Link href={`/calls/${source.id}`}>Open the original call</Link>
            </article>
            <article className="card">
              {compared ? (
                <>
                  <div className="meta">
                    <strong>
                      Replay ·{" "}
                      {new Date(compared.created_at).toLocaleString("en-US", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "America/New_York",
                      })} ET
                    </strong>
                    <span className={`badge ${compared.status}`}>{compared.status}</span>
                  </div>
                  <small>
                    {Array.from(new Set(compared.llm_responses.map((r) => r.model_id))).join(", ")}
                    {` · ${(compared.llm_responses.reduce((sum, r) => sum + (r.duration_ms ?? 0), 0) / 1000).toFixed(1)}s`}
                    {compared.llm_responses.some((r) => r.output_tokens !== null) &&
                      ` · ${compared.llm_responses.reduce((sum, r) => sum + (r.input_tokens ?? 0), 0)} in / ${compared.llm_responses.reduce((sum, r) => sum + (r.output_tokens ?? 0), 0)} out tokens`}
                    {wantsJson && compared.output_text && (isJson(compared.output_text) ? " · valid JSON" : " · not JSON")}
                  </small>
                  <pre>{compared.output_text ? formatOutput(compared.output_text) : compared.error ?? "(no output)"}</pre>
                </>
              ) : (
                <p className="muted">Not run yet. Change the model or prompt below, then press Generate to see the replay here.</p>
              )}
            </article>
          </div>
        </section>
      )}

      <details className="card">
        <summary>Edit or delete this chain</summary>
        <form action={updateChain} className="stack" key={chain.updated_at}>
          <input type="hidden" name="chain_id" value={chain.id} />
          <label>
            Name
            <input name="name" required maxLength={120} defaultValue={chain.name} />
          </label>
          <label>
            Description
            <textarea name="description" rows={2} defaultValue={chain.description} />
          </label>
          <SubmitButton className="primary">Save chain</SubmitButton>
        </form>
        <form action={deleteChain}>
          <input type="hidden" name="chain_id" value={chain.id} />
          <SubmitButton
            className="danger"
            confirm={`Delete "${chain.name}" with its steps and generated media?`}
          >
            Delete chain
          </SubmitButton>
        </form>
      </details>

      <div className="columns">
        <section>
          <h2>Steps</h2>
          {steps.length === 0 && <p className="muted">No steps yet.</p>}
          <ol className="steps">
            {steps.map((step, index) => (
              <li key={step.id} className="card">
                <div className="step-head">
                  <span className="number">{step.position}</span>
                  <strong>{step.name}</strong>
                  <form action={moveStep} className="move">
                    <input type="hidden" name="chain_id" value={chain.id} />
                    <input type="hidden" name="step_id" value={step.id} />
                    <button name="to" value={index} disabled={index === 0} aria-label={`Move ${step.name} up`}>↑</button>
                    <button name="to" value={index + 2} disabled={index === steps.length - 1} aria-label={`Move ${step.name} down`}>↓</button>
                  </form>
                </div>
                <p className="preview">{step.user_prompt}</p>
                <details>
                  <summary>Edit step</summary>
                  <form action={updateStep} className="stack" key={JSON.stringify(step)}>
                    <input type="hidden" name="chain_id" value={chain.id} />
                    <input type="hidden" name="step_id" value={step.id} />
                    <StepFields models={models} step={step} />
                    <SubmitButton className="primary">Save step</SubmitButton>
                  </form>
                  <form action={deleteStep}>
                    <input type="hidden" name="chain_id" value={chain.id} />
                    <input type="hidden" name="step_id" value={step.id} />
                    <SubmitButton className="danger" confirm={`Delete step "${step.name}"?`}>
                      Delete step
                    </SubmitButton>
                  </form>
                </details>
              </li>
            ))}
          </ol>
          <details className="card" open={steps.length === 0}>
            <summary>Add a step</summary>
            {models.length === 0 ? (
              <p>No models found. Run the database migration.</p>
            ) : (
              <form action={createStep} className="stack" key={steps.length}>
                <input type="hidden" name="chain_id" value={chain.id} />
                <StepFields models={models} first={steps.length === 0} />
                <SubmitButton className="primary">Add step</SubmitButton>
              </form>
            )}
          </details>
        </section>

        <section>
          <h2>Run this chain</h2>
          <div className="card">
            <GenerateForm
              chainId={chain.id}
              stepCount={steps.length}
              needsImage={steps.some((step) => step.include_image)}
            />
          </div>

          <h2>Generated media</h2>
          {media.length === 0 && <p className="muted">Nothing generated by this chain yet.</p>}
          {(mediaResult.count ?? 0) > media.length && (
            <p className="muted">Showing the latest {media.length} of {mediaResult.count}.</p>
          )}
          {media.map((item) => (
            <article key={item.id} className="card">
              <div className="meta">
                <span className={`badge ${item.status}`}>{item.status}</span>
                <time dateTime={item.created_at}>
                  {new Date(item.created_at).toLocaleString("en-US", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "America/New_York",
                  })} ET
                </time>
              </div>
              {item.image_path && urls.get(item.image_path) && (
                // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL
                <img src={urls.get(item.image_path)} alt="Input for this run" />
              )}
              {item.input_text && <p className="muted">Context: {item.input_text}</p>}
              {item.output_text && <pre>{formatOutput(item.output_text)}</pre>}
              {source && item.id !== compared?.id && (
                <Link href={`/chains/${chain.id}?compare=${item.id}`}>Compare this run with the original</Link>
              )}
              {item.error && <p className="alert error">{item.error}</p>}
              <details>
                <summary>Step by step</summary>
                {[...item.llm_responses]
                  .sort((a, b) => a.position - b.position)
                  .map((response) => (
                    <div key={response.id} className="response">
                      <strong>{response.position}. {response.step_name}</strong>
                      <small>
                        {response.model_id}
                        {response.temperature !== null && ` · temperature ${response.temperature}`}
                        {response.duration_ms !== null && ` · ${(response.duration_ms / 1000).toFixed(1)}s`}
                        {response.output_tokens !== null && ` · ${response.input_tokens ?? "–"} in / ${response.output_tokens} out tokens`}
                      </small>
                      <details>
                        <summary>Prompt sent</summary>
                        <pre>{response.user_prompt}</pre>
                      </details>
                      <pre>{response.response_text ?? response.error}</pre>
                    </div>
                  ))}
              </details>
            </article>
          ))}
        </section>
      </div>
    </>
  );
}
