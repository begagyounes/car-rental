import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { PageShell } from "@/components/page-shell";
import { en } from "@/content/en";
import { signUp } from "@/lib/auth/actions";

export default function SignUpPage() {
  return (
    <PageShell title={en.signUp.title}>
      <AuthForm
        action={signUp}
        fields={["fullName", "email", "newPassword", "accountType"]}
        submit={en.signUp.submit}
      />
      <p>
        {en.signUp.haveAccount}{" "}
        <Link href="/sign-in" className="underline">
          {en.nav.signIn}
        </Link>
      </p>
    </PageShell>
  );
}
