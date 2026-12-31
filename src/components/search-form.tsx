import Form from "next/form";
import { en } from "@/content/en";
import { placeLabel, RADII, type SearchQuery } from "@/lib/search";
import { Constants } from "@/lib/supabase/database.types";
import { Field, Select } from "./fields";

const text = en.search;
const enums = Constants.public.Enums;

function withAny<T extends string>(values: readonly T[], labels: Record<T, string>) {
  return [
    { value: "", label: text.any },
    ...values.map((value) => ({ value, label: labels[value] })),
  ];
}

export function SearchForm({
  query,
  places,
  currencies,
  currency,
  today,
}: {
  query: SearchQuery;
  places: { city: string; country_code: string }[];
  currencies: string[];
  currency: string;
  today: string;
}) {
  const filtered = Boolean(
    query.categories.length || query.transmission || query.fuel || query.minSeats ||
      query.maxPrice || query.maxDeposit || query.card,
  );
  return (
    <Form action="/search" className="flex flex-col gap-3">
      {!query.place && query.point && (
        <>
          <p>{text.aroundPoint}</p>
          <input type="hidden" name="lat" value={query.point.lat} />
          <input type="hidden" name="lng" value={query.point.lng} />
        </>
      )}
      {query.compare.length > 0 && (
        <input type="hidden" name="compare" value={query.compare.join(",")} />
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field
          label={text.place}
          name="place"
          list="places"
          autoComplete="off"
          placeholder={text.placeHint}
          required={false}
          defaultValue={query.place}
        />
        <datalist id="places">
          {places.map((place) => (
            <option key={placeLabel(place)} value={placeLabel(place)} />
          ))}
        </datalist>
        <Select
          label={text.radius}
          name="radius"
          defaultValue={query.radius}
          options={RADII.map((km) => ({ value: String(km), label: text.radiusOption(km) }))}
        />
        <Field
          label={text.pickup}
          name="pickup"
          type="date"
          min={today}
          defaultValue={query.pickup}
        />
        <Field
          label={text.dropoff}
          name="return"
          type="date"
          min={today}
          defaultValue={query.dropoff}
        />
      </div>
      <details open={filtered}>
        <summary className="cursor-pointer underline">{text.filters}</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <fieldset>
            <legend>{text.category}</legend>
            {enums.car_category.map((category) => (
              <label key={category} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  name="category"
                  value={category}
                  defaultChecked={query.categories.includes(category)}
                />
                {en.cars.categories[category]}
              </label>
            ))}
          </fieldset>
          <div className="flex flex-col gap-3">
            <Select
              label={en.cars.transmission}
              name="transmission"
              required={false}
              defaultValue={query.transmission ?? ""}
              options={withAny(enums.transmission, en.cars.transmissions)}
            />
            <Select
              label={en.cars.fuel}
              name="fuel"
              required={false}
              defaultValue={query.fuel ?? ""}
              options={withAny(enums.fuel_type, en.cars.fuels)}
            />
          </div>
          <div className="flex flex-col gap-3">
            <Field
              label={text.minSeats}
              name="seats"
              type="number"
              min={1}
              max={20}
              required={false}
              defaultValue={query.minSeats ?? ""}
            />
            <Select
              label={text.card}
              name="card"
              required={false}
              defaultValue={query.card ?? ""}
              options={withAny(enums.card_type, en.cars.cardTypes)}
            />
          </div>
          <div className="flex flex-col gap-3">
            <Field
              label={`${text.maxPrice}${currency && ` (${currency})`}`}
              name="maxPrice"
              inputMode="decimal"
              required={false}
              defaultValue={query.maxPrice}
            />
            <Field
              label={`${text.maxDeposit}${currency && ` (${currency})`}`}
              name="maxDeposit"
              inputMode="decimal"
              required={false}
              defaultValue={query.maxDeposit}
            />
          </div>
        </div>
      </details>
      <div className="flex flex-wrap items-end gap-3">
        <Select
          label={text.sort}
          name="sort"
          defaultValue={query.sort}
          options={(["price", "distance"] as const).map((value) => ({
            value,
            label: text.sorts[value],
          }))}
        />
        {currencies.length > 1 && (
          <Select
            label={text.currency}
            name="currency"
            defaultValue={currency}
            options={currencies.map((value) => ({ value, label: value }))}
          />
        )}
        <button type="submit" className="rounded bg-blue-700 px-4 py-2 text-white">
          {text.submit}
        </button>
      </div>
      {currencies.length > 1 && <p className="text-sm">{text.currencyNote}</p>}
    </Form>
  );
}
