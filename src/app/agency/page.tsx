import { Suspense } from "react";
import { ActionForm } from "@/components/action-form";
import { DocumentAlerts } from "@/components/alerts";
import { agencyLinks, Frame } from "@/components/area";
import { Field, Section } from "@/components/fields";
import { en } from "@/content/en";
import { registerAgency, submitAgency, updateAgency } from "@/lib/agency/actions";
import { getMembership } from "@/lib/agency/membership";

async function Content() {
  const { user, membership } = await getMembership();
  const text = en.agency;

  const details = (values?: { name?: string; number?: string | null; phone?: string | null }) => (
    <>
      <Field label={text.name} name="name" maxLength={200} defaultValue={values?.name} />
      <Field
        label={text.registrationNumber}
        name="registrationNumber"
        maxLength={100}
        defaultValue={values?.number ?? undefined}
      />
      <Field label={text.phone} name="phone" type="tel" defaultValue={values?.phone ?? undefined} />
    </>
  );

  if (!membership) {
    return (
      <Frame title={en.areas.agency.title}>
        <p>{user.fullName}</p>
        <p>{text.register.intro}</p>
        <ActionForm action={registerAgency} submit={text.register.submit}>
          {details()}
          <Field label={text.country} name="country" pattern="[A-Za-z]{2}" maxLength={2} />
        </ActionForm>
      </Frame>
    );
  }

  const { agency, isOwner, suspended } = membership;
  const draft = agency.status === "pending" && !agency.submitted_at;

  return (
    <Frame title={en.areas.agency.title} links={agencyLinks}>
      <p>
        <strong>{agency.name}</strong>:{" "}
        <span data-testid="agency-status">{text.status[draft ? "draft" : agency.status]}</span> (
        {text.memberRole[isOwner ? "owner" : "staff"]})
      </p>
      {agency.status_reason && <p>{agency.status_reason}</p>}
      {suspended && <p>{text.suspendedNote}</p>}
      <DocumentAlerts agencyId={agency.id} />
      {isOwner && (draft || agency.status === "rejected") && (
        <ActionForm action={submitAgency} submit={text.submit} />
      )}
      {isOwner && !suspended && (
        <Section title={text.details}>
          <p>{text.detailsWarning}</p>
          <ActionForm action={updateAgency} submit={text.saveDetails}>
            {details({
              name: agency.name,
              number: agency.registration_number,
              phone: agency.contact_phone,
            })}
          </ActionForm>
        </Section>
      )}
    </Frame>
  );
}

export default function AgencyPage() {
  return (
    <Suspense>
      <Content />
    </Suspense>
  );
}
