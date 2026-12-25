"use client";
import { useActionState } from "react";
import { loginAction, type LoginState } from "./actions";
import { Submit } from "@/components/submit";

export function LoginForm({ next }: { next: string }) {
  const [state, action] = useActionState<LoginState, FormData>(loginAction, { step: "email" });
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="next" value={next} />
      {state.step === "email" ? (
        <>
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" name="email" type="email" required autoFocus autoComplete="email" defaultValue={state.email} className="field !text-lg" placeholder="you@studio.com" />
          </div>
          <input type="hidden" name="intent" value="send" />
          <Submit className="btn-primary btn-lg w-full" pending="Sending...">Email me a code</Submit>
        </>
      ) : (
        <>
          <input type="hidden" name="email" value={state.email} />
          {state.info && <p className="text-lg">{state.info}</p>}
          <div>
            <label className="label" htmlFor="code">Code</label>
            <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required autoFocus className="field text-center font-mono text-2xl tracking-[0.5em]" placeholder="000000" />
          </div>
          <div className="flex items-center gap-3">
            <button name="intent" value="verify" className="btn-primary btn-lg">Sign in</button>
            <button name="intent" value="resend" formNoValidate className="text-[15px] text-muted underline hover:text-fg">Send a new code</button>
          </div>
        </>
      )}
      {state.error && <p className="text-[15px] text-bad">{state.error}</p>}
    </form>
  );
}
