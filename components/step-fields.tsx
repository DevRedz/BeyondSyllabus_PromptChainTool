import type { Model, Step } from "@/lib/types";

export default function StepFields({
  models,
  step,
  first,
}: {
  models: Model[];
  step?: Step;
  first?: boolean;
}) {
  return (
    <>
      <label>
        Step name
        <input name="name" required maxLength={120} defaultValue={step?.name} />
      </label>
      <div className="row">
        <label>
          Model
          <select name="llm_model_id" required defaultValue={step?.llm_model_id ?? models[0]?.id}>
            {models.map((model) => (
              <option key={model.id} value={model.id}>{model.name}</option>
            ))}
          </select>
        </label>
        <label>
          Temperature
          <input
            name="temperature"
            type="number"
            min="0"
            max="2"
            step="0.05"
            placeholder="Model default"
            defaultValue={step?.temperature ?? ""}
          />
        </label>
      </div>
      <label>
        System prompt
        <textarea name="system_prompt" rows={2} defaultValue={step?.system_prompt} />
      </label>
      <label>
        User prompt
        <textarea name="user_prompt" rows={4} required defaultValue={step?.user_prompt} />
        <small>
          <code>{"{{previous_output}}"}</code> is the prior step&rsquo;s result;{" "}
          <code>{"{{input}}"}</code> is the extra context. Left out, each is added at the end.
        </small>
      </label>
      <label className="check">
        <input type="checkbox" name="include_image" defaultChecked={step?.include_image ?? first} />
        Send the uploaded image to this step
      </label>
    </>
  );
}
