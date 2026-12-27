import Link from "next/link";
import { Suspense } from "react";
import { Frame } from "@/components/area";
import { typeLabel } from "@/components/documents";
import { Section } from "@/components/fields";
import { en } from "@/content/en";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

function Queue({ title, items }: { title: string; items: { id: string; to: string; label: string }[] }) {
  return (
    <Section title={title}>
      {items.length === 0 && <p>{en.admin.none}</p>}
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <Link href={`/admin/agencies/${item.to}`} className="underline">
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}

async function Content() {
  await requireRole("admin");
  const supabase = await createClient();
  const [agencies, cars, documents] = await Promise.all([
    supabase.from("agencies").select("id, name, status, submitted_at").order("name"),
    supabase
      .from("cars")
      .select("id, plate, agency_id")
      .eq("status", "pending")
      .order("created_at"),
    supabase
      .from("documents")
      .select("id, agency_id, type_key")
      .eq("status", "pending")
      .order("uploaded_at"),
  ]);
  if (agencies.error) throw agencies.error;
  if (cars.error) throw cars.error;
  if (documents.error) throw documents.error;

  const names = new Map(agencies.data.map((a) => [a.id, a.name]));
  return (
    <Frame title={en.areas.admin.title}>
      <p>{en.areas.admin.body}</p>
      <Queue
        title={en.admin.agencies}
        items={agencies.data
          .filter((a) => a.status === "pending" && a.submitted_at)
          .map((a) => ({ id: a.id, to: a.id, label: a.name }))}
      />
      <Queue
        title={en.admin.cars}
        items={cars.data.map((c) => ({
          id: c.id,
          to: c.agency_id,
          label: `${c.plate}, ${names.get(c.agency_id)}`,
        }))}
      />
      <Queue
        title={en.admin.documents}
        items={documents.data.map((d) => ({
          id: d.id,
          to: d.agency_id,
          label: `${typeLabel(d.type_key)}, ${names.get(d.agency_id)}`,
        }))}
      />
      <Queue
        title={en.admin.all}
        items={agencies.data.map((a) => ({
          id: a.id,
          to: a.id,
          label: `${a.name}: ${en.agency.status[a.status]}`,
        }))}
      />
    </Frame>
  );
}

export default function AdminPage() {
  return (
    <Suspense>
      <Content />
    </Suspense>
  );
}
