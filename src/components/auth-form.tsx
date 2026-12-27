"use client";

import Link from "next/link";
import { useActionState } from "react";
import { en } from "@/content/en";
import type { FormState } from "@/lib/auth/actions";

type Field = "fullName" | "email" | "password" | "newPassword" | "accountType";

const inputs = {
  fullName: { name: "fullName", type: "text", autoComplete: "name" },
  email: { name: "email", type: "email", autoComplete: "email" },
  password: { name: "password", type: "password", autoComplete: "current-password" },
  newPassword: { name: "password", type: "password", autoComplete: "new-password" },
} as const;

export function AuthForm({
  action,
  fields,
  submit,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  fields: Field[];
  submit: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});

  if (state.message) {
    return (
      <div role="status" className="flex flex-col gap-2">
        <p>{state.message}</p>
        {state.accountLinks && (
          <p className="flex gap-4 underline">
            <Link href="/sign-in">{en.nav.signIn}</Link>
            <Link href="/forgot-password">{en.signIn.forgot}</Link>
          </p>
        )}
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {fields.map((field) => {
        if (field === "accountType") {
          return (
            <fieldset key={field} className="flex flex-col gap-1">
              <legend className="mb-1">{en.fields.accountType}</legend>
              {(["customer", "agency"] as const).map((role) => (
                <label key={role} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="role"
                    value={role}
                    defaultChecked={(state.values?.role ?? "customer") === role}
                  />
                  {en.fields[role]}
                </label>
              ))}
            </fieldset>
          );
        }
        const input = inputs[field];
        return (
          <label key={field} className="flex flex-col gap-1">
            {en.fields[field]}
            <input
              {...input}
              required
              defaultValue={state.values?.[input.name]}
              className="rounded border border-gray-400 px-3 py-2"
            />
          </label>
        );
      })}
      {state.error && (
        <p role="alert" className="text-red-600">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded bg-blue-700 px-4 py-2 text-white disabled:opacity-50"
      >
        {submit}
      </button>
    </form>
  );
}
