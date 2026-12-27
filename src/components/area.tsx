import Link from "next/link";
import { en } from "@/content/en";
import { signOut } from "@/lib/auth/actions";
import { PageShell } from "./page-shell";

// The frame of a signed-in page. Each page checks the role before rendering it.
export function Frame({
  title,
  links = [],
  children,
}: {
  title: string;
  links?: { href: string; label: string }[];
  children: React.ReactNode;
}) {
  return (
    <PageShell title={title}>
      {links.length > 0 && (
        <nav className="flex flex-wrap gap-4 underline">
          {links.map((link) => (
            <Link key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>
      )}
      {children}
      <form action={signOut}>
        <button type="submit" className="underline">
          {en.nav.signOut}
        </button>
      </form>
    </PageShell>
  );
}

export const agencyLinks = [
  { href: "/agency", label: en.agency.nav.home },
  { href: "/agency/documents", label: en.agency.nav.documents },
  { href: "/agency/branches", label: en.agency.nav.branches },
  { href: "/agency/staff", label: en.agency.nav.staff },
  { href: "/agency/cars", label: en.agency.nav.cars },
];
