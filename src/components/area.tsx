import Link from "next/link";
import { en } from "@/content/en";
import { signOut } from "@/lib/auth/actions";
import { homeFor, type Role } from "@/lib/auth/roles";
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

// The frame of a page that visitors can open without an account.
export function PublicFrame({
  title,
  user,
  children,
}: {
  title: string;
  user: { role: Role } | null;
  children: React.ReactNode;
}) {
  return (
    <PageShell title={title} wide>
      <nav className="flex flex-wrap gap-4 underline">
        <Link href="/search">{en.nav.search}</Link>
        {user?.role === "customer" && (
          <Link href="/customer/favorites">{en.areas.customer.favorites}</Link>
        )}
        {user ? (
          <Link href={homeFor(user.role)}>{en.areas[user.role].title}</Link>
        ) : (
          <Link href="/sign-in">{en.nav.signIn}</Link>
        )}
      </nav>
      {children}
    </PageShell>
  );
}

export const customerLinks = [
  { href: "/customer", label: en.areas.customer.title },
  { href: "/search", label: en.nav.search },
  { href: "/customer/favorites", label: en.areas.customer.favorites },
];

export const agencyLinks = [
  { href: "/agency", label: en.agency.nav.home },
  { href: "/agency/documents", label: en.agency.nav.documents },
  { href: "/agency/branches", label: en.agency.nav.branches },
  { href: "/agency/staff", label: en.agency.nav.staff },
  { href: "/agency/cars", label: en.agency.nav.cars },
];
