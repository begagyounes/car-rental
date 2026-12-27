import Link from "next/link";
import { Suspense } from "react";
import { ActionForm } from "@/components/action-form";
import { PageShell } from "@/components/page-shell";
import { en } from "@/content/en";
import { acceptInvitation } from "@/lib/agency/actions";
import { getCurrentUser } from "@/lib/auth/session";

// Accepting takes a button press, so opening a link never changes anything.
async function Content({ params }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  const user = await getCurrentUser();

  if (!user) {
    return (
      <>
        <p>{en.invite.signedOut}</p>
        <p className="flex gap-4 underline">
          <Link href="/sign-in">{en.nav.signIn}</Link>
          <Link href="/sign-up">{en.nav.signUp}</Link>
        </p>
      </>
    );
  }
  if (user.role !== "agency") return <p>{en.errors.wrong_account_type}</p>;

  return (
    <ActionForm action={acceptInvitation} submit={en.invite.accept}>
      <input type="hidden" name="token" value={token} />
    </ActionForm>
  );
}

export default function InvitePage(props: PageProps<"/invite/[token]">) {
  return (
    <PageShell title={en.invite.title}>
      <Suspense>
        <Content {...props} />
      </Suspense>
    </PageShell>
  );
}
