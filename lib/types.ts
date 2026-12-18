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
