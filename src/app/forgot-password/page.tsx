import { AuthForm } from "@/components/auth-form";
import { PageShell } from "@/components/page-shell";
import { en } from "@/content/en";
import { requestPasswordReset } from "@/lib/auth/actions";

export default function ForgotPasswordPage() {
  return (
    <PageShell title={en.forgot.title}>
      <AuthForm action={requestPasswordReset} fields={["email"]} submit={en.forgot.submit} />
    </PageShell>
  );
}
