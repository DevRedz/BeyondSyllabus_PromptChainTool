import "server-only";

type Request = {
  model: string;
  system: string;
  prompt: string;
  imageUrl?: string;
  temperature: number | null;
  reasoningEffort: string | null;
  maxOutputTokens?: number | null;
  textFormat?: Record<string, unknown> | null;
};

type ApiResponse = {
  error?: { message?: string; param?: string };
  usage?: { input_tokens?: number; output_tokens?: number };
  output?: Array<{ content?: Array<{ type?: string; text?: string; refusal?: string }> }>;
};

export async function generateText(request: Request, signal: AbortSignal) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("Set OPENAI_API_KEY in the server environment.");
  const base = process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1";

  const content: object[] = [{ type: "input_text", text: request.prompt }];
  if (request.imageUrl) content.push({ type: "input_image", image_url: request.imageUrl });

  async function send(temperature: number | null) {
    const response = await fetch(`${base}/responses`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: request.model,
        ...(request.system ? { instructions: request.system } : {}),
        input: [{ role: "user", content }],
        ...(temperature === null ? {} : { temperature }),
        ...(request.reasoningEffort ? { reasoning: { effort: request.reasoningEffort } } : {}),
        ...(request.maxOutputTokens ? { max_output_tokens: request.maxOutputTokens } : {}),
        ...(request.textFormat ? { text: { format: request.textFormat } } : {}),
        store: false,
      }),
      signal,
    });
    const body = (await response.json().catch(() => ({}))) as ApiResponse;
    return { response, body };
  }

  let temperature = request.temperature;
  let { response, body } = await send(temperature);
  // Some models reject temperature. Retry without it and record that it was not used.
  if (response.status === 400 && temperature !== null && /temperature/i.test(body.error?.message ?? "")) {
    temperature = null;
    ({ response, body } = await send(temperature));
  }
  if (!response.ok) {
    throw new Error(body.error?.message ?? `The model request failed (${response.status}).`);
  }

  const parts = body.output?.flatMap((item) => item.content ?? []) ?? [];
  const text = parts
    .filter((part) => part.type === "output_text")
    .map((part) => part.text ?? "")
    .join("")
    .trim();
  if (!text) {
    throw new Error(parts.find((part) => part.refusal)?.refusal ?? "The model returned no text.");
  }
  return {
    text,
    temperature,
    inputTokens: body.usage?.input_tokens ?? null,
    outputTokens: body.usage?.output_tokens ?? null,
  };
}
