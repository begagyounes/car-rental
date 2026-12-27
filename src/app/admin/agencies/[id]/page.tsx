import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ActionForm } from "@/components/action-form";
import { Frame } from "@/components/area";
import { DocumentList } from "@/components/documents";
import { Field, Section } from "@/components/fields";
import { en } from "@/content/en";
import { reviewAgency, reviewCar } from "@/lib/admin/actions";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

async function Content({ params }: PageProps<"/admin/agencies/[id]">) {
  await requireRole("admin");
  const { id } = await params;
  const supabase = await createClient();
  const [agency, cars] = await Promise.all([
    supabase.from("agencies").select().eq("id", id).maybeSingle(),
    supabase.from("cars").select().eq("agency_id", id).order("created_at"),
  ]);
  if (!agency.data) notFound();
  if (cars.error) throw cars.error;

  const a = agency.data;
  const text = en.admin;
  return (
    <Frame title={a.name} links={[{ href: "/admin", label: text.back }]}>
      <p data-testid="agency-status">{en.agency.status[a.status]}</p>
      <p>
        {a.registration_number}, {a.country_code}, {a.contact_phone}
      </p>
      {a.status_reason && <p>{a.status_reason}</p>}

      <Section title={en.documents.title}>
        <DocumentList agencyId={a.id} admin />
      </Section>

      <Section title={en.agency.details}>
        <ActionForm
          action={reviewAgency}
          decisions={[
            { value: "approved", label: text.approve },
            { value: "rejected", label: text.reject },
            { value: "suspended", label: text.suspend },
          ]}
        >
          <input type="hidden" name="agencyId" value={a.id} />
          <Field label={text.reason} name="reason" maxLength={500} required={false} />
        </ActionForm>
      </Section>

      {cars.data.map((car) => (
        <Section key={car.id} title={`${car.make} ${car.model} (${car.plate})`}>
          <p>
            {en.cars.status[car.status]}
            {car.status_reason && `: ${car.status_reason}`}
          </p>
          <DocumentList agencyId={a.id} carId={car.id} admin />
          <ActionForm
            action={reviewCar}
            decisions={[
              { value: "approved", label: text.approve },
              { value: "rejected", label: text.reject },
              { value: "suspended", label: text.takeDown },
            ]}
          >
            <input type="hidden" name="carId" value={car.id} />
            <Field label={text.reason} name="reason" maxLength={500} required={false} />
          </ActionForm>
        </Section>
      ))}
    </Frame>
  );
}

export default function AdminAgencyPage(props: PageProps<"/admin/agencies/[id]">) {
  return (
    <Suspense>
      <Content {...props} />
    </Suspense>
  );
}
