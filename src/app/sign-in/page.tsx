import Link from "next/link";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { PageShell } from "@/components/page-shell";
import { en } from "@/content/en";
import { signIn } from "@/lib/auth/actions";

async function LinkError({ searchParams }: Pick<PageProps<"/sign-in">, "searchParams">) {
  const { error } = await searchParams;
  if (error !== "link") return null;
  return (
    <p role="alert" className="text-red-600">
      {en.errors.link}
    </p>
  );
}

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <PageShell title={en.signIn.title}>
      <Suspense>
        <LinkError searchParams={searchParams} />
      </Suspense>
      <AuthForm action={signIn} fields={["email", "password"]} submit={en.signIn.submit} />
      <Link href="/forgot-password" className="underline">
        {en.signIn.forgot}
      </Link>
      <p>
        {en.signIn.noAccount}{" "}
        <Link href="/sign-up" className="underline">
          {en.nav.signUp}
        </Link>
      </p>
    </PageShell>
  );
}
