/**
 * Fills {{previous_output}} and {{input}}. When a template leaves one out, the
 * value is appended so each step still receives what came before it.
 */
export function buildPrompt(template: string, previous: string | null, input: string) {
  let prompt = template;
  const append: string[] = [];

  if (template.includes("{{previous_output}}")) {
    prompt = prompt.split("{{previous_output}}").join("\u0000");
  } else if (previous !== null) {
    append.push(`Output from the previous step:\n${previous}`);
  }

  if (template.includes("{{input}}")) {
    prompt = prompt.split("{{input}}").join(input);
  } else if (previous === null && input) {
    append.push(`Additional context:\n${input}`);
  }

  // Inserted last, so placeholders inside a model's output are left untouched.
  prompt = prompt.split("\u0000").join(previous ?? "");
  return [prompt, ...append].join("\n\n");
}
