import Link from "next/link";
import { notFound } from "next/navigation";
import { replayCall } from "../../actions";
import Flash from "@/components/flash";
import SubmitButton from "@/components/submit-button";
import { requireSuperadmin } from "@/lib/auth";
import { formatOutput } from "@/lib/format";
import { UUID, featureLabel, retirementFor, type LlmCall } from "@/lib/types";

type Replay = {
  id: string;
  name: string;
  created_at: string;
  ai_generated_media: { status: string; created_at: string }[];
};

export default async function CallPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ notice?: string; error?: string }>;
}) {
  const { db } = await requireSuperadmin();
  const { id } = await params;
  const flash = await searchParams;
  if (!UUID.test(id)) notFound();

  const [callResult, replaysResult] = await Promise.all([
    db.from("llm_calls").select("*, courses(course_code, title)").eq("id", id).maybeSingle<LlmCall>(),
    db
      .from("prompt_chains")
      .select("id, name, created_at, ai_generated_media(status, created_at)")
      .eq("source_llm_call_id", id)
      .order("created_at", { ascending: false })
      .returns<Replay[]>(),
  ]);
  if (callResult.error) throw new Error(callResult.error.message);
  const call = callResult.data;
  if (!call) notFound();
  const replays = replaysResult.data ?? [];
  const retires = retirementFor(call.model);
  const { text: format, ...otherParams } = call.request_params as { text?: unknown } & Record<string, unknown>;
  const hasImages = call.user_prompt.includes("[image omitted");

  return (
    <>
      <Link href="/calls">← Consumer calls</Link>
      <h1>{featureLabel(call.feature)}</h1>
      <Flash notice={flash.notice} error={flash.error} />

      <div className="card">
        <div className="meta">
          <span className={`badge ${call.status}`}>{call.status}</span>
          <time dateTime={call.created_at}>
            {new Date(call.created_at).toLocaleString("en-US", {
              dateStyle: "medium",
              timeStyle: "medium",
              timeZone: "America/New_York",
            })} ET
          </time>
        </div>
        <dl className="facts">
          <dt>Student</dt>
          <dd>{call.user_email ?? "–"}</dd>
          <dt>Course</dt>
          <dd>{call.courses ? `${call.courses.course_code} · ${call.courses.title}` : "–"}</dd>
          <dt>Model requested</dt>
          <dd>
            {call.model}
            {retires && <span className="badge failed">shuts down {retires}</span>}
          </dd>
          <dt>Model that answered</dt>
          <dd>{call.response_model ?? "–"}</dd>
          <dt>Time</dt>
          <dd>{call.duration_ms === null ? "–" : `${(call.duration_ms / 1000).toFixed(1)}s`}</dd>
          <dt>Tokens in / out</dt>
          <dd>{call.input_tokens ?? "–"} / {call.output_tokens ?? "–"}</dd>
          {call.http_status !== null && (
            <>
              <dt>HTTP status</dt>
              <dd>{call.http_status}</dd>
            </>
          )}
        </dl>
        {call.error && <p className="alert error">{call.error}</p>}
      </div>

      <div className="columns">
        <section>
          <h2>Request</h2>
          <div className="card">
            <h3>System prompt</h3>
            <pre>{call.system_prompt || "(none)"}</pre>
            <h3>User prompt</h3>
            <pre>{call.user_prompt || "(none)"}</pre>
            {hasImages && <p className="muted">Images the student uploaded are not stored, only noted.</p>}
            <details>
              <summary>Settings</summary>
              <pre>{JSON.stringify({ ...otherParams, ...(format ? { text: format } : {}) }, null, 2)}</pre>
            </details>
          </div>
        </section>

        <section>
          <h2>Response</h2>
          <div className="card">
            <pre>{call.response_text ? formatOutput(call.response_text) : "(no text returned)"}</pre>
          </div>

          <h2>Test it in the chain tool</h2>
          <div className="card stack">
            <p>
              Make a one-step chain with this exact model, prompts and settings. Change the model or wording, run it,
              and compare the result with this response side by side.
              {hasImages && " This call included images, so the replay sends text only."}
            </p>
            <form action={replayCall}>
              <input type="hidden" name="call_id" value={call.id} />
              <SubmitButton className="primary">Open in chain tool</SubmitButton>
            </form>
            {replays.length > 0 && (
              <>
                <h3>Earlier replays</h3>
                <ul className="replays">
                  {replays.map((replay) => {
                    const latest = [...replay.ai_generated_media].sort((a, b) =>
                      b.created_at.localeCompare(a.created_at),
                    )[0];
                    return (
                      <li key={replay.id}>
                        <Link href={`/chains/${replay.id}`}>{replay.name}</Link>{" "}
                        {latest ? (
                          <span className={`badge ${latest.status}`}>{latest.status}</span>
                        ) : (
                          <span className="muted">not run yet</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
