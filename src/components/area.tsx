import { Suspense } from "react";
import { en } from "@/content/en";
import { signOut } from "@/lib/auth/actions";
import { requireRole } from "@/lib/auth/session";
import type { Role } from "@/lib/auth/roles";
import { PageShell } from "./page-shell";

type User = Awaited<ReturnType<typeof requireRole>>;

async function Content({ role, children }: AreaProps) {
  const user = await requireRole(role);
  return (
    <PageShell title={en.areas[role].title}>
      <p>{user.fullName}</p>
      <p>{en.areas[role].body}</p>
      {children?.(user)}
      <form action={signOut}>
        <button type="submit" className="underline">
          {en.nav.signOut}
        </button>
      </form>
    </PageShell>
  );
}

type AreaProps = { role: Role; children?: (user: User) => React.ReactNode };

export function Area(props: AreaProps) {
  return (
    <Suspense>
      <Content {...props} />
    </Suspense>
  );
}
