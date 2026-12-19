import Link from "next/link";
import Flash from "@/components/flash";
import { requireSuperadmin } from "@/lib/auth";
import { FEATURES, featureLabel, retirementFor, type LlmCall } from "@/lib/types";

const PAGE_SIZE = 25;
const SUMMARY_LIMIT = 5000;
const RANGES = { "1": "Last 24 hours", "7": "Last 7 days", "30": "Last 30 days", all: "All time" } as const;

type Filters = {
  feature?: string;
  model?: string;
  status?: string;
  email?: string;
  days?: string;
  page?: string;
  notice?: string;
  error?: string;
};

type SummaryRow = Pick<
  LlmCall,
  "model" | "status" | "duration_ms" | "input_tokens" | "output_tokens"
>;

function when(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/New_York",
  });
}

function average(values: (number | null)[]) {
  const numbers = values.filter((value): value is number => typeof value === "number");
  return numbers.length ? numbers.reduce((sum, value) => sum + value, 0) / numbers.length : null;
}

/** Start of the chosen period, or null for all time. */
function sinceFor(days: string) {
  return days === "all" ? null : new Date(Date.now() - Number(days) * 86_400_000).toISOString();
}

export default async function CallsPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const { db } = await requireSuperadmin();
  const filters = await searchParams;
  const days = filters.days && filters.days in RANGES ? filters.days : "7";
  const page = Math.max(1, Number.parseInt(filters.page ?? "1", 10) || 1);
  const feature = filters.feature && filters.feature in FEATURES ? filters.feature : "";
  const status = filters.status === "succeeded" || filters.status === "failed" ? filters.status : "";
  const model = (filters.model ?? "").trim().slice(0, 100);
  const email = (filters.email ?? "").trim().slice(0, 200);
  const since = sinceFor(days);

  // The same filters apply to the list and to the summary.
  const exact: Record<string, string> = {};
  if (feature) exact.feature = feature;
  if (status) exact.status = status;
  if (model) exact.model = model;
  const emailPattern = `%${email.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;

  const from = (page - 1) * PAGE_SIZE;
  let list = db
    .from("llm_calls")
    .select(
      "id, created_at, user_email, feature, model, status, error, duration_ms, input_tokens, output_tokens, courses(course_code, title)",
      { count: "exact" },
    )
    .match(exact);
  let totals = db
    .from("llm_calls")
    .select("model, status, duration_ms, input_tokens, output_tokens")
    .match(exact);
  if (since) {
    list = list.gte("created_at", since);
    totals = totals.gte("created_at", since);
  }
  if (email) {
    list = list.ilike("user_email", emailPattern);
    totals = totals.ilike("user_email", emailPattern);
  }

  const [listResult, summaryResult, modelsResult] = await Promise.all([
    list
      .order("created_at", { ascending: false })
      .range(from, from + PAGE_SIZE - 1)
      .returns<LlmCall[]>(),
    totals.order("created_at", { ascending: false }).limit(SUMMARY_LIMIT).returns<SummaryRow[]>(),
    db.from("llm_calls").select("model").order("created_at", { ascending: false }).limit(1000),
  ]);

  const setupError = [listResult, summaryResult, modelsResult].find((result) => result.error)?.error;
  if (setupError) {
    const missing = /llm_calls/.test(setupError.message) && /exist|find|schema cache/i.test(setupError.message);
    return (
      <>
        <h1>Consumer calls</h1>
        <p className="alert error">
          {missing
            ? "The llm_calls table isn't there yet. Run the consumer app's migration 20261219120000_create_llm_calls.sql in the same Supabase project, then this tool's 20261219130000_consumer_calls_replay.sql."
            : setupError.message}
        </p>
      </>
    );
  }

  const calls = listResult.data ?? [];
  const total = listResult.count ?? 0;
  const summary = summaryResult.data ?? [];
  const modelOptions = Array.from(new Set((modelsResult.data ?? []).map((row) => row.model as string))).sort();
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const byModel = new Map<string, SummaryRow[]>();
  for (const row of summary) byModel.set(row.model, [...(byModel.get(row.model) ?? []), row]);
  const failed = summary.filter((row) => row.status === "failed").length;
  const avgMs = average(summary.map((row) => row.duration_ms));
  const retiring = Array.from(byModel.keys()).flatMap((name) => {
    const date = retirementFor(name);
    return date ? [{ name, date }] : [];
  });

  function pageLink(target: number) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({ feature, status, model, email, days })) {
      if (value) params.set(key, value);
    }
    params.set("page", String(target));
    return `/calls?${params}`;
  }

  return (
    <>
      <div className="title">
        <h1>Consumer calls</h1>
        <span className="muted">Every model request the Beyond Syllabus app made</span>
      </div>
      <Flash notice={filters.notice} error={filters.error} />

      <form className="card filters" action="/calls">
        <label>
          Period
          <select name="days" defaultValue={days}>
            {Object.entries(RANGES).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <label>
          Feature
          <select name="feature" defaultValue={feature}>
            <option value="">All features</option>
            {Object.entries(FEATURES).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <label>
          Model
          <select name="model" defaultValue={model}>
            <option value="">All models</option>
            {modelOptions.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select name="status" defaultValue={status}>
            <option value="">Any</option>
            <option value="succeeded">Succeeded</option>
            <option value="failed">Failed</option>
          </select>
        </label>
        <label>
          Student email
          <input name="email" type="search" defaultValue={email} placeholder="Contains…" />
        </label>
        <button className="primary">Filter</button>
        <Link href="/calls">Reset</Link>
      </form>

      {retiring.map(({ name, date }) => (
        <p key={name} className="alert error">
          <strong>{name}</strong> shuts down on {date}. Calls below still use it. Open one and replay it on another
          model to test a replacement.
        </p>
      ))}

      <div className="tiles">
        <div className="card tile">
          <small>Calls</small>
          <strong>{summary.length.toLocaleString()}{summary.length === SUMMARY_LIMIT && "+"}</strong>
        </div>
        <div className="card tile">
          <small>Failure rate</small>
          <strong>{summary.length ? `${((failed / summary.length) * 100).toFixed(1)}%` : "–"}</strong>
          <small>{failed} failed</small>
        </div>
        <div className="card tile">
          <small>Average time</small>
          <strong>{avgMs === null ? "–" : `${(avgMs / 1000).toFixed(1)}s`}</strong>
        </div>
        {Array.from(byModel.entries()).map(([name, rows]) => {
          const inTokens = average(rows.map((row) => row.input_tokens));
          const outTokens = average(rows.map((row) => row.output_tokens));
          return (
            <div key={name} className="card tile">
              <small>{name}</small>
              <strong>{rows.length.toLocaleString()} calls</strong>
              <small>
                avg {inTokens === null ? "–" : Math.round(inTokens).toLocaleString()} in ·{" "}
                {outTokens === null ? "–" : Math.round(outTokens).toLocaleString()} out tokens
              </small>
            </div>
          );
        })}
      </div>

      {calls.length === 0 ? (
        <p className="muted">No calls match these filters.</p>
      ) : (
        <div className="table-wrap">
          <table className="calls">
            <thead>
              <tr>
                <th>When (ET)</th>
                <th>Feature</th>
                <th>Course</th>
                <th>Student</th>
                <th>Model</th>
                <th>Status</th>
                <th>Time</th>
                <th>Tokens in / out</th>
              </tr>
            </thead>
            <tbody>
              {calls.map((call) => (
                <tr key={call.id}>
                  <td><Link href={`/calls/${call.id}`}>{when(call.created_at)}</Link></td>
                  <td>{featureLabel(call.feature)}</td>
                  <td>{call.courses?.course_code ?? "–"}</td>
                  <td>{call.user_email ?? "–"}</td>
                  <td>
                    {call.model}
                    {retirementFor(call.model) && <span className="badge failed" title={`Shuts down ${retirementFor(call.model)}`}>retiring</span>}
                  </td>
                  <td>
                    <span className={`badge ${call.status}`} title={call.error ?? undefined}>{call.status}</span>
                  </td>
                  <td>{call.duration_ms === null ? "–" : `${(call.duration_ms / 1000).toFixed(1)}s`}</td>
                  <td>{call.input_tokens ?? "–"} / {call.output_tokens ?? "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <nav className="pager">
        {page > 1 ? <Link href={pageLink(page - 1)}>← Newer</Link> : <span />}
        <span className="muted">
          Page {page} of {pages} · {total.toLocaleString()} calls
        </span>
        {page < pages ? <Link href={pageLink(page + 1)}>Older →</Link> : <span />}
      </nav>
    </>
  );
}
