import "server-only";
import { en } from "@/content/en";
import { uploadDocument } from "@/lib/agency/actions";
import { reviewDocument } from "@/lib/admin/actions";
import { createClient } from "@/lib/supabase/server";
import { ActionForm } from "./action-form";
import { Field } from "./fields";

export function typeLabel(key: string): string {
  const labels: Record<string, string> = en.documents.types;
  // A type added in the database without a label still reads sensibly.
  return labels[key] ?? key.replaceAll("_", " ");
}

// The required documents of an agency (no carId) or of one car.
export async function DocumentList({
  agencyId,
  carId = null,
  canUpload = false,
  admin = false,
}: {
  agencyId: string;
  carId?: string | null;
  canUpload?: boolean;
  admin?: boolean;
}) {
  const supabase = await createClient();
  let query = supabase
    .from("documents")
    .select("id, type_key, status, expires_on, file_name, rejection_reason")
    .eq("agency_id", agencyId)
    .neq("status", "superseded")
    .order("uploaded_at", { ascending: false });
  query = carId ? query.eq("car_id", carId) : query.is("car_id", null);
  const [documents, required] = await Promise.all([
    query,
    supabase.rpc("required_documents", { target: agencyId }),
  ]);
  if (documents.error) throw documents.error;
  if (required.error) throw required.error;

  const text = en.documents;
  return (
    <ul className="flex flex-col gap-4">
      {required.data
        .filter((need) => (need.car_id ?? null) === carId)
        .map((need) => {
          const all = documents.data.filter((d) => d.type_key === need.type_key);
          // The newest rejection is only of interest while nothing newer replaced it.
          const shown = all.filter((d, i) => d.status !== "rejected" || i === 0);
          return (
            <li
              key={need.type_key}
              aria-label={typeLabel(need.type_key)}
              className="flex flex-col gap-2 rounded border border-gray-300 p-3"
            >
              <h3 className="font-semibold">{typeLabel(need.type_key)}</h3>
              {shown.length === 0 && <p>{text.none}</p>}
              {shown.map((d) => (
                <div key={d.id} className="flex flex-col gap-1">
                  <p>
                    {text.status[d.status]}
                    {d.expires_on && `, ${text.validUntil} ${d.expires_on}`}
                    {d.rejection_reason && `: ${d.rejection_reason}`}
                  </p>
                  <a href={`/documents/${d.id}`} target="_blank" className="underline">
                    {text.view}
                  </a>
                  {admin && d.status === "pending" && (
                    <ActionForm
                      action={reviewDocument}
                      decisions={[
                        { value: "approved", label: text.approve },
                        { value: "rejected", label: text.reject },
                      ]}
                    >
                      <input type="hidden" name="documentId" value={d.id} />
                      <Field label={en.admin.reason} name="reason" required={false} />
                    </ActionForm>
                  )}
                </div>
              ))}
              {canUpload && (
                <ActionForm action={uploadDocument} submit={text.upload} reset>
                  <input type="hidden" name="type" value={need.type_key} />
                  <input type="hidden" name="carId" value={carId ?? ""} />
                  <Field
                    label={text.file}
                    name="file"
                    type="file"
                    accept="application/pdf,image/jpeg,image/png"
                  />
                  {need.has_expiry && (
                    <Field label={text.expiresOn} name="expiresOn" type="date" />
                  )}
                </ActionForm>
              )}
            </li>
          );
        })}
    </ul>
  );
}
