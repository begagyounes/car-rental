import { Suspense } from "react";
import { ActionForm } from "@/components/action-form";
import { agencyLinks, Frame } from "@/components/area";
import { Field, Section, Select } from "@/components/fields";
import { en } from "@/content/en";
import { deleteBranch, saveBranch } from "@/lib/agency/actions";
import { requireAgency } from "@/lib/agency/membership";
import type { Database } from "@/lib/supabase/database.types";

type Branch = Database["public"]["Tables"]["branches"]["Row"];

const options = (values: string[]) => values.map((value) => ({ value, label: value }));

function BranchFields({ branch }: { branch?: Branch }) {
  const text = en.branches;
  return (
    <>
      <Field label={text.name} name="name" defaultValue={branch?.name} />
      <Field label={text.address} name="address" defaultValue={branch?.address} />
      <Field label={text.city} name="city" defaultValue={branch?.city} />
      <Field
        label={en.agency.country}
        name="country"
        pattern="[A-Za-z]{2}"
        maxLength={2}
        defaultValue={branch?.country_code}
      />
      <Field
        label={text.latitude}
        name="latitude"
        inputMode="decimal"
        defaultValue={branch?.latitude}
      />
      <Field
        label={text.longitude}
        name="longitude"
        inputMode="decimal"
        defaultValue={branch?.longitude}
      />
      <Select
        label={text.timezone}
        name="timezone"
        defaultValue={branch?.timezone ?? "UTC"}
        options={options(["UTC", ...Intl.supportedValuesOf("timeZone")])}
      />
      <Field label={en.agency.phone} name="phone" type="tel" defaultValue={branch?.phone} />
    </>
  );
}

async function Content() {
  const { supabase, agency, isOwner, suspended } = await requireAgency();
  const { data: branches, error } = await supabase
    .from("branches")
    .select()
    .eq("agency_id", agency.id)
    .order("name");
  if (error) throw error;

  const text = en.branches;
  const canEdit = isOwner && !suspended;
  return (
    <Frame title={text.title} links={agencyLinks}>
      {branches.length === 0 && <p>{text.none}</p>}
      <ul className="flex flex-col gap-3">
        {branches.map((branch) => (
          <li key={branch.id} className="rounded border border-gray-300 p-3">
            <p>
              <strong>{branch.name}</strong>: {branch.address}, {branch.city},{" "}
              {branch.country_code} ({branch.currency})
            </p>
            {canEdit && (
              <details>
                <summary className="cursor-pointer underline">{text.edit}</summary>
                <ActionForm action={saveBranch} submit={text.save}>
                  <input type="hidden" name="branchId" value={branch.id} />
                  <BranchFields branch={branch} />
                </ActionForm>
                <ActionForm action={deleteBranch} submit={text.delete}>
                  <input type="hidden" name="branchId" value={branch.id} />
                </ActionForm>
              </details>
            )}
          </li>
        ))}
      </ul>
      {canEdit && (
        <Section title={text.add}>
          <ActionForm action={saveBranch} submit={text.save} reset>
            <BranchFields />
            <Select
              label={text.currency}
              name="currency"
              defaultValue=""
              options={[{ value: "", label: "" }, ...options(Intl.supportedValuesOf("currency"))]}
            />
          </ActionForm>
        </Section>
      )}
    </Frame>
  );
}

export default function BranchesPage() {
  return (
    <Suspense>
      <Content />
    </Suspense>
  );
}
