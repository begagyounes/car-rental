import { en } from "@/content/en";
import { toAmount } from "@/lib/money";
import { Constants, type Database } from "@/lib/supabase/database.types";
import { Field, Select } from "./fields";

type Car = Database["public"]["Tables"]["cars"]["Row"];
type Branch = { id: string; name: string; currency: string };

function options<T extends string>(values: readonly T[], labels: Record<T, string>) {
  return values.map((value) => ({ value, label: labels[value] }));
}

export function CarFields({ branches, car }: { branches: Branch[]; car?: Car }) {
  const text = en.cars;
  const enums = Constants.public.Enums;
  const money = (minor?: number | null) =>
    car && minor != null ? toAmount(minor, car.currency) : undefined;
  return (
    <>
      <Select
        label={text.branch}
        name="branchId"
        defaultValue={car?.branch_id}
        options={branches.map((b) => ({ value: b.id, label: `${b.name} (${b.currency})` }))}
      />
      <Field label={text.make} name="make" defaultValue={car?.make} />
      <Field label={text.model} name="model" defaultValue={car?.model} />
      <Field label={text.year} name="year" type="number" min={1980} defaultValue={car?.year} />
      <Select
        label={text.category}
        name="category"
        defaultValue={car?.category}
        options={options(enums.car_category, text.categories)}
      />
      <Select
        label={text.transmission}
        name="transmission"
        defaultValue={car?.transmission}
        options={options(enums.transmission, text.transmissions)}
      />
      <Select
        label={text.fuel}
        name="fuel"
        defaultValue={car?.fuel}
        options={options(enums.fuel_type, text.fuels)}
      />
      <Field
        label={text.seats}
        name="seats"
        type="number"
        min={1}
        max={20}
        defaultValue={car?.seats}
      />
      <Field label={text.plate} name="plate" maxLength={20} defaultValue={car?.plate} />
      <Field
        label={text.dailyPrice}
        name="dailyPrice"
        inputMode="decimal"
        defaultValue={money(car?.daily_price_minor)}
      />
      <Field
        label={text.deposit}
        name="deposit"
        inputMode="decimal"
        defaultValue={money(car?.deposit_minor)}
      />
      <Select
        label={text.insurance}
        name="insurance"
        required={false}
        defaultValue={car?.insurance ?? ""}
        options={[
          { value: "", label: text.insuranceNotStated },
          ...options(enums.insurance_cover, text.insurances),
        ]}
      />
      <Field
        label={text.excess}
        name="excess"
        inputMode="decimal"
        required={false}
        defaultValue={money(car?.excess_minor)}
      />
      <fieldset>
        <legend>{text.cards}</legend>
        {enums.card_type.map((card) => (
          <label key={card} className="flex items-center gap-2">
            <input
              type="checkbox"
              name="cards"
              value={card}
              defaultChecked={car?.card_types.includes(card)}
            />
            {text.cardTypes[card]}
          </label>
        ))}
      </fieldset>
    </>
  );
}
