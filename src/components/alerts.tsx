import "server-only";
import Link from "next/link";
import { en } from "@/content/en";
import { createClient } from "@/lib/supabase/server";
import { typeLabel } from "./documents";

export async function DocumentAlerts({ agencyId }: { agencyId: string }) {
  const supabase = await createClient();
  const [alerts, cars] = await Promise.all([
    supabase.rpc("document_alerts", { target: agencyId }),
    supabase.from("cars").select("id, plate").eq("agency_id", agencyId),
  ]);
  if (alerts.error) throw alerts.error;
  if (alerts.data.length === 0) return null;

  const plates = new Map(cars.data?.map((car) => [car.id, car.plate]));
  const text = en.alerts;
  return (
    <section aria-label={text.title} className="rounded border-2 border-amber-500 p-3">
      <h2 className="font-semibold">{text.title}</h2>
      <ul>
        {alerts.data.map((a) => (
          <li key={`${a.car_id}-${a.type_key}`}>
            <Link
              href={a.car_id ? `/agency/cars/${a.car_id}` : "/agency/documents"}
              className="underline"
            >
              {a.car_id ? plates.get(a.car_id) : text.agency}
            </Link>
            : {typeLabel(a.type_key)} {text[a.state as "missing" | "expired" | "expiring"]}
            {a.expires_on && ` ${a.expires_on}`}
            {a.renewal_pending && ` (${text.renewalPending})`}
          </li>
        ))}
      </ul>
    </section>
  );
}
