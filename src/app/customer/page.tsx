import { Suspense } from "react";
import { customerLinks, Frame } from "@/components/area";
import { en } from "@/content/en";
import { requireRole } from "@/lib/auth/session";

async function Content() {
  const user = await requireRole("customer");
  return (
    <Frame title={en.areas.customer.title} links={customerLinks}>
      <p>{user.fullName}</p>
      <p>{en.areas.customer.body}</p>
    </Frame>
  );
}

export default function CustomerPage() {
  return (
    <Suspense>
      <Content />
    </Suspense>
  );
}
