import { AuthForm } from "@/components/auth-form";
import { PageShell } from "@/components/page-shell";
import { en } from "@/content/en";
import { updatePassword } from "@/lib/auth/actions";

export default function ResetPasswordPage() {
  return (
    <PageShell title={en.reset.title}>
      <AuthForm action={updatePassword} fields={["newPassword"]} submit={en.reset.submit} />
    </PageShell>
  );
}
