"use client";
import { useActionState } from "react";
import { createDna, type FormState } from "./actions";
import { Submit } from "@/components/submit";

export function NewDnaForm() {
  const [state, action] = useActionState<FormState, FormData>(createDna, {});
  return (
    <form action={action} className="card space-y-5 self-start p-7">
      <input type="hidden" name="source" value="upload" />
      <div className="space-y-1">
        <h2 className="h-section">New DNA</h2>
        <p className="text-[15px] text-muted">Give it a name. You&apos;ll upload your works on the next screen. They stay private, and the originals are deleted once learning finishes.</p>
      </div>
      <div>
        <label className="label" htmlFor="name">Name</label>
        <input id="name" name="name" required maxLength={60} className="field !text-lg" placeholder="e.g. Night Harbor" />
      </div>
      <Submit className="btn-primary btn-lg w-full" pending="Creating...">Create and add works</Submit>
      {state.error && <p className="text-[15px] text-bad">{state.error}</p>}
    </form>
  );
}
