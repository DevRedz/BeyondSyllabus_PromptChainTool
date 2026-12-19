export type Model = {
  id: string;
  name: string;
  model_id: string;
  supports_temperature: boolean;
  reasoning_effort: string | null;
};

export type Chain = {
  id: string;
  name: string;
  description: string;
  updated_at: string;
  source_llm_call_id: string | null;
};

export type Step = {
  id: string;
  prompt_chain_id: string;
  position: number;
  name: string;
  system_prompt: string;
  user_prompt: string;
  llm_model_id: string;
  temperature: number | null;
  include_image: boolean;
  max_output_tokens: number | null;
  text_format: Record<string, unknown> | null;
};

export type StepResponse = {
  id: string;
  position: number;
  step_name: string;
  model_id: string;
  temperature: number | null;
  user_prompt: string;
  response_text: string | null;
  error: string | null;
  duration_ms: number | null;
  input_tokens: number | null;
  output_tokens: number | null;
};

export type Media = {
  id: string;
  image_path: string | null;
  input_text: string | null;
  output_text: string | null;
  status: "running" | "succeeded" | "failed";
  error: string | null;
  created_at: string;
  llm_responses: StepResponse[];
};

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const BUCKET = "prompt-chain-media";

/** One request the Beyond Syllabus consumer app sent to a model (table llm_calls). */
export type LlmCall = {
  id: string;
  created_at: string;
  user_id: string | null;
  user_email: string | null;
  feature: string;
  course_id: string | null;
  offering_id: string | null;
  provider: string;
  model: string;
  response_model: string | null;
  system_prompt: string;
  user_prompt: string;
  request_params: Record<string, unknown>;
  response_text: string | null;
  status: "succeeded" | "failed";
  http_status: number | null;
  error: string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  duration_ms: number | null;
  courses?: { course_code: string; title: string } | null;
};

export const FEATURES: Record<string, string> = {
  role_check: "Target-role check",
  syllabus_analysis: "Syllabus analysis",
  assignment_prepare: "Assignment checklist",
  course_import: "Course history import",
};

export function featureLabel(feature: string) {
  return FEATURES[feature] ?? feature;
}

/** Announced shutdown dates for models the consumer app may use. */
export const MODEL_RETIREMENTS: Record<string, string> = {
  "gpt-4o-mini": "2027-01-14",
};

export function retirementFor(model: string) {
  const match = Object.keys(MODEL_RETIREMENTS).find(
    (name) => model === name || model.startsWith(`${name}-20`),
  );
  return match ? MODEL_RETIREMENTS[match] : null;
}
