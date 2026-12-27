"use client";

import { startTransition, useActionState, useEffect, useRef, useSyncExternalStore } from "react";
import type { ActionState } from "@/lib/form";

const noChange = () => () => {};

export function ActionForm({
  action,
  submit,
  decisions,
  reset,
  children,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  submit?: string;
  // Several buttons; the pressed one is sent as "decision".
  decisions?: { value: string; label: string }[];
  // Empty the form after success, for forms that add something.
  reset?: boolean;
  children?: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);
  const origin = useSyncExternalStore(
    noChange,
    () => window.location.origin,
    () => "",
  );

  useEffect(() => {
    if (reset && state.message) ref.current?.reset();
  }, [reset, state]);

  const button = "rounded bg-blue-700 px-3 py-1.5 text-white disabled:opacity-50";

  return (
    <form
      ref={ref}
      action={formAction}
      // Submitting this way keeps what was typed when there is an error.
      onSubmit={(event) => {
        event.preventDefault();
        const submitter = (event.nativeEvent as SubmitEvent).submitter;
        const data = new FormData(event.currentTarget, submitter);
        startTransition(() => formAction(data));
      }}
      className="flex flex-col gap-3"
    >
      {children}
      {state.error && (
        <p role="alert" className="text-red-600">
          {state.error}
        </p>
      )}
      {state.message && <p role="status">{state.message}</p>}
      {state.link && (
        <input
          readOnly
          aria-label={state.message}
          value={origin + state.link}
          onFocus={(event) => event.target.select()}
          className="rounded border border-gray-400 px-3 py-2 text-sm"
        />
      )}
      <div className="flex flex-wrap gap-2">
        {decisions ? (
          decisions.map((decision) => (
            <button
              key={decision.value}
              type="submit"
              name="decision"
              value={decision.value}
              disabled={pending}
              className={button}
            >
              {decision.label}
            </button>
          ))
        ) : (
          <button type="submit" disabled={pending} className={button}>
            {submit}
          </button>
        )}
      </div>
    </form>
  );
}
