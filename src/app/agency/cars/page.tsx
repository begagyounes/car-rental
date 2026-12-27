import Link from "next/link";
import { Suspense } from "react";
import { ActionForm } from "@/components/action-form";
import { agencyLinks, Frame } from "@/components/area";
import { CarFields } from "@/components/car-fields";
import { Section } from "@/components/fields";
import { en } from "@/content/en";
import { saveCar } from "@/lib/agency/actions";
import { requireAgency } from "@/lib/agency/membership";
import { formatMoney } from "@/lib/money";

async function Content() {
  const { supabase, agency, suspended } = await requireAgency();
  const [cars, branches] = await Promise.all([
    supabase.from("cars").select().eq("agency_id", agency.id).order("created_at"),
    supabase.from("branches").select("id, name, currency").eq("agency_id", agency.id).order("name"),
  ]);
  if (cars.error) throw cars.error;
  if (branches.error) throw branches.error;

  const text = en.cars;
  return (
    <Frame title={text.title} links={agencyLinks}>
      {cars.data.length === 0 && <p>{text.none}</p>}
      <ul className="flex flex-col gap-2">
        {cars.data.map((car) => (
          <li key={car.id}>
            <Link href={`/agency/cars/${car.id}`} className="underline">
              {car.make} {car.model} ({car.plate})
            </Link>
            : {formatMoney(car.daily_price_minor, car.currency)}, {text.status[car.status]}
          </li>
        ))}
      </ul>
      {!suspended && (
        <Section title={text.add}>
          {branches.data.length === 0 ? (
            <p>{text.needBranch}</p>
          ) : (
            <ActionForm action={saveCar} submit={text.save}>
              <CarFields branches={branches.data} />
            </ActionForm>
          )}
        </Section>
      )}
    </Frame>
  );
}

export default function CarsPage() {
  return (
    <Suspense>
      <Content />
    </Suspense>
  );
}
