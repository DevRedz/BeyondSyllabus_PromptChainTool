"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSuperadmin } from "@/lib/auth";
import { BUCKET, UUID } from "@/lib/types";

function field(form: FormData, name: string) {
  return String(form.get(name) ?? "").trim();
}

function id(form: FormData, name: string) {
  const value = field(form, name);
  if (!UUID.test(value)) throw new Error("Invalid identifier.");
  return value;
}

function done(path: string, key: "notice" | "error", message: string): never {
  revalidatePath("/", "layout");
  redirect(`${path}?${key}=${encodeURIComponent(message)}`);
}

function chainFields(form: FormData) {
  return { name: field(form, "name"), description: field(form, "description") };
}

export async function createChain(form: FormData) {
  const { db, user } = await requireSuperadmin();
  const values = chainFields(form);
  if (!values.name) done("/", "error", "Give the chain a name.");
  const { data, error } = await db
    .from("prompt_chains")
    .insert({ ...values, created_by_user_id: user.id })
    .select("id")
    .single();
  if (error) done("/", "error", error.message);
  done(`/chains/${data.id}`, "notice", "Chain created. Add its first step.");
}

export async function updateChain(form: FormData) {
  const { db } = await requireSuperadmin();
  const chainId = id(form, "chain_id");
  const values = chainFields(form);
  if (!values.name) done(`/chains/${chainId}`, "error", "Give the chain a name.");
  const { error } = await db
    .from("prompt_chains")
    .update({ ...values, updated_at: new Date().toISOString() })
    .eq("id", chainId);
  if (error) done(`/chains/${chainId}`, "error", error.message);
  done(`/chains/${chainId}`, "notice", "Chain saved.");
}

export async function deleteChain(form: FormData) {
  const { db } = await requireSuperadmin();
  const chainId = id(form, "chain_id");
  const { data: media, error: mediaError } = await db
    .from("ai_generated_media")
    .select("image_path")
    .eq("prompt_chain_id", chainId);
  if (mediaError) done(`/chains/${chainId}`, "error", mediaError.message);
  const { error } = await db.from("prompt_chains").delete().eq("id", chainId);
  if (error) done(`/chains/${chainId}`, "error", error.message);
  const paths = (media ?? []).flatMap((row) => (row.image_path ? [row.image_path] : []));
  if (paths.length) {
    const { error: storageError } = await db.storage.from(BUCKET).remove(paths);
    if (storageError) done("/", "error", `Chain deleted, but its images remain: ${storageError.message}`);
  }
  done("/", "notice", "Chain deleted.");
}

function stepFields(form: FormData) {
  const temperature = field(form, "temperature");
  const values = {
    name: field(form, "name"),
    system_prompt: field(form, "system_prompt"),
    user_prompt: field(form, "user_prompt"),
    llm_model_id: id(form, "llm_model_id"),
    temperature: temperature === "" ? null : Number(temperature),
    include_image: form.get("include_image") === "on",
  };
  let problem = "";
  if (!values.name || !values.user_prompt) problem = "A step needs a name and a prompt.";
  else if (values.temperature !== null && !(values.temperature >= 0 && values.temperature <= 2)) {
    problem = "Temperature must be between 0 and 2.";
  }
  return { values, problem };
}

export async function createStep(form: FormData) {
  const { db } = await requireSuperadmin();
  const chainId = id(form, "chain_id");
  const path = `/chains/${chainId}`;
  const { values, problem } = stepFields(form);
  if (problem) done(path, "error", problem);
  const { data: last, error: lastError } = await db
    .from("prompt_chain_steps")
    .select("position")
    .eq("prompt_chain_id", chainId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (lastError) done(path, "error", lastError.message);
  const { error } = await db
    .from("prompt_chain_steps")
    .insert({ ...values, prompt_chain_id: chainId, position: (last?.position ?? 0) + 1 });
  if (error) done(path, "error", error.message);
  done(path, "notice", "Step added.");
}

export async function updateStep(form: FormData) {
  const { db } = await requireSuperadmin();
  const path = `/chains/${id(form, "chain_id")}`;
  const stepId = id(form, "step_id");
  const { values, problem } = stepFields(form);
  if (problem) done(path, "error", problem);
  const { error } = await db
    .from("prompt_chain_steps")
    .update({ ...values, updated_at: new Date().toISOString() })
    .eq("id", stepId);
  if (error) done(path, "error", error.message);
  done(path, "notice", "Step saved.");
}

export async function deleteStep(form: FormData) {
  const { db } = await requireSuperadmin();
  const path = `/chains/${id(form, "chain_id")}`;
  const { error } = await db.rpc("delete_prompt_chain_step", { p_step_id: id(form, "step_id") });
  if (error) done(path, "error", error.message);
  done(path, "notice", "Step deleted.");
}

export async function moveStep(form: FormData) {
  const { db } = await requireSuperadmin();
  const chainId = id(form, "chain_id");
  const stepId = id(form, "step_id");
  const path = `/chains/${chainId}`;
  const { data, error } = await db
    .from("prompt_chain_steps")
    .select("id")
    .eq("prompt_chain_id", chainId)
    .order("position");
  if (error) done(path, "error", error.message);
  const order = data.map((step) => step.id as string);
  const from = order.indexOf(stepId);
  const to = Number(field(form, "to")) - 1;
  if (from < 0 || !Number.isInteger(to) || to < 0 || to >= order.length) {
    done(path, "error", "That step cannot move there.");
  }
  order.splice(to, 0, ...order.splice(from, 1));
  const { error: reorderError } = await db.rpc("reorder_prompt_chain_steps", {
    p_chain_id: chainId,
    p_step_ids: order,
  });
  if (reorderError) done(path, "error", reorderError.message);
  done(path, "notice", `Moved to step ${to + 1}.`);
}
