"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function GenerateForm({
  chainId,
  needsImage,
  stepCount,
}: {
  chainId: string;
  needsImage: boolean;
  stepCount: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [output, setOutput] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setOutput("");
    try {
      const response = await fetch(`/api/chains/${chainId}/generate`, { method: "POST", body });
      const result = await response.json().catch(() => null);
      if (!response.ok) setError(result?.error ?? `The run failed (${response.status}).`);
      else setOutput(result.output);
    } catch {
      setError("The connection was lost. Check the history below before retrying.");
    } finally {
      setBusy(false);
      router.refresh();
    }
  }

  return (
    <form onSubmit={submit} className="stack">
      <label>
        Image {needsImage ? "(required)" : "(optional)"}
        <input
          type="file"
          name="image"
          accept="image/jpeg,image/png,image/webp,image/gif"
          required={needsImage}
        />
        <small>JPEG, PNG, WebP or GIF, up to 4 MB.</small>
      </label>
      <label>
        Extra context (optional)
        <textarea name="input" rows={2} maxLength={4000} />
      </label>
      <button className="primary" disabled={busy || stepCount === 0}>
        {busy ? `Running ${stepCount} step${stepCount === 1 ? "" : "s"}…` : "Generate"}
      </button>
      {stepCount === 0 && <small>Add a step first.</small>}
      {error && <p className="alert error" role="alert">{error}</p>}
      {output && (
        <div className="output" aria-live="polite">
          <strong>Result</strong>
          <pre>{output}</pre>
        </div>
      )}
    </form>
  );
}
