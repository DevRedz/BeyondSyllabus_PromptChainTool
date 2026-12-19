import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getViewer } from "@/lib/auth";
import { generateText } from "@/lib/openai";
import { buildPrompt } from "@/lib/prompt";
import { BUCKET, UUID, type Model, type Step } from "@/lib/types";

export const maxDuration = 300;

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

function imageType(bytes: Buffer) {
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return ["image/jpeg", "jpg"];
  if (bytes.subarray(1, 4).toString() === "PNG") return ["image/png", "png"];
  if (bytes.subarray(0, 4).toString() === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP") {
    return ["image/webp", "webp"];
  }
  if (bytes.subarray(0, 4).toString() === "GIF8") return ["image/gif", "gif"];
  return null;
}

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const origin = request.headers.get("origin");
  if (!origin || new URL(origin).host !== request.headers.get("host")) {
    return fail("Request origin could not be verified.", 403);
  }
  const viewer = await getViewer();
  if (!viewer) return fail("Sign in first.", 401);
  if (!viewer.isSuperadmin) return fail("Superadmin access required.", 403);
  const { db, user } = viewer;

  const { id: chainId } = await context.params;
  if (!UUID.test(chainId)) return fail("Chain not found.", 404);
  const form = await request.formData().catch(() => null);
  if (!form) return fail("The upload could not be read.", 400);

  const { data: steps, error: stepsError } = await db
    .from("prompt_chain_steps")
    .select("*, llm_models(*)")
    .eq("prompt_chain_id", chainId)
    .order("position")
    .returns<(Step & { llm_models: Model })[]>();
  if (stepsError) return fail(stepsError.message, 500);
  if (!steps.length) return fail("Add at least one step before generating.", 400);

  const input = String(form.get("input") ?? "").trim().slice(0, 4000);
  const file = form.get("image");
  let image: { bytes: Buffer; mime: string; extension: string } | null = null;
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_IMAGE_BYTES) return fail("The image must be 4 MB or smaller.", 413);
    const bytes = Buffer.from(await file.arrayBuffer());
    const type = imageType(bytes);
    if (!type) return fail("Upload a JPEG, PNG, WebP or GIF image.", 415);
    image = { bytes, mime: type[0], extension: type[1] };
  }
  if (!image && steps.some((step) => step.include_image)) {
    return fail("This chain reads an image. Choose one first.", 400);
  }

  let imagePath: string | null = null;
  if (image) {
    imagePath = `${chainId}/${randomUUID()}.${image.extension}`;
    const { error } = await db.storage
      .from(BUCKET)
      .upload(imagePath, image.bytes, { contentType: image.mime });
    if (error) return fail(`Could not store the image: ${error.message}`, 500);
  }

  const { data: media, error: mediaError } = await db
    .from("ai_generated_media")
    .insert({
      prompt_chain_id: chainId,
      created_by_user_id: user.id,
      image_path: imagePath,
      input_text: input || null,
    })
    .select("id")
    .single();
  if (mediaError) return fail(mediaError.message, 500);

  // Stop before the platform does, so a slow run is still recorded as failed.
  const signal = AbortSignal.timeout(280_000);
  const imageUrl = image ? `data:${image.mime};base64,${image.bytes.toString("base64")}` : undefined;
  let previous: string | null = null;
  let failure = "";

  for (const step of steps) {
    const model = step.llm_models;
    const prompt = buildPrompt(step.user_prompt, previous, input);
    const temperature =
      model.supports_temperature && step.temperature !== null ? Number(step.temperature) : null;
    const record = {
      media_id: media.id,
      prompt_chain_step_id: step.id,
      position: step.position,
      step_name: step.name,
      model_id: model.model_id,
      system_prompt: step.system_prompt,
      user_prompt: prompt,
    };
    const started = Date.now();
    try {
      const result = await generateText(
        {
          model: model.model_id,
          system: step.system_prompt,
          prompt,
          imageUrl: step.include_image ? imageUrl : undefined,
          temperature,
          reasoningEffort: model.reasoning_effort,
          maxOutputTokens: step.max_output_tokens,
          textFormat: step.text_format,
        },
        signal,
      );
      previous = result.text;
      const { error } = await db.from("llm_responses").insert({
        ...record,
        temperature: result.temperature,
        response_text: result.text,
        input_tokens: result.inputTokens,
        output_tokens: result.outputTokens,
        duration_ms: Date.now() - started,
      });
      if (error) throw new Error(`Could not save the response: ${error.message}`);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "The step failed.";
      failure = `Step ${step.position} (${step.name}): ${message}`;
      await db.from("llm_responses").insert({
        ...record,
        temperature,
        error: message,
        duration_ms: Date.now() - started,
      });
      break;
    }
  }

  const { error: updateError } = await db
    .from("ai_generated_media")
    .update(
      failure
        ? { status: "failed", error: failure }
        : { status: "succeeded", output_text: previous },
    )
    .eq("id", media.id);
  if (updateError) return fail(updateError.message, 500);
  if (failure) return fail(failure, 502);
  return NextResponse.json({ id: media.id, output: previous });
}
