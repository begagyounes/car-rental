import Link from "next/link";
import { PageShell } from "@/components/page-shell";
import { en } from "@/content/en";

export default function Home() {
  return (
    <PageShell title={en.appName}>
      <p>{en.tagline}</p>
      <nav className="flex gap-4 underline">
        <Link href="/search">{en.nav.search}</Link>
        <Link href="/sign-in">{en.nav.signIn}</Link>
        <Link href="/sign-up">{en.nav.signUp}</Link>
      </nav>
    </PageShell>
  );
}
