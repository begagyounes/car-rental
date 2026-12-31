import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ActionForm } from "@/components/action-form";
import { agencyLinks, Frame } from "@/components/area";
import { MonthCalendar } from "@/components/calendar";
import { CarFields } from "@/components/car-fields";
import { DocumentList } from "@/components/documents";
import { Field, Section } from "@/components/fields";
import { en } from "@/content/en";
import {
  addPrice,
  blockDates,
  deletePhoto,
  removeBlock,
  removePrice,
  saveCar,
  uploadPhoto,
} from "@/lib/agency/actions";
import { requireAgency } from "@/lib/agency/membership";
import { localDay, parseMonth } from "@/lib/calendar";
import { formatMoney } from "@/lib/money";

async function Content({ params, searchParams }: PageProps<"/agency/cars/[id]">) {
  const { supabase, agency, isOwner, suspended } = await requireAgency();
  const { id } = await params;
  const query = await searchParams;

  const found = await supabase
    .from("cars")
    .select()
    .eq("id", id)
    .eq("agency_id", agency.id)
    .maybeSingle();
  const car = found.data;
  if (!car) notFound();

  const now = new Date();
  const [branches, photos, blocks, dated, available, prices] = await Promise.all([
    supabase
      .from("branches")
      .select("id, name, currency, timezone")
      .eq("agency_id", agency.id)
      .order("name"),
    supabase.from("car_photos").select("id, storage_path").eq("car_id", id).order("created_at"),
    supabase.from("car_blocks").select().eq("car_id", id).order("starts_at"),
    supabase
      .from("documents")
      .select("expires_on")
      .eq("agency_id", agency.id)
      .eq("status", "approved")
      .or(`car_id.is.null,car_id.eq.${car.id}`)
      .not("expires_on", "is", null)
      .order("expires_on")
      .limit(1),
    supabase.rpc("car_is_available", {
      target_car: car.id,
      from_at: now.toISOString(),
      to_at: new Date(now.getTime() + 60_000).toISOString(),
    }),
    supabase.from("car_prices").select().eq("car_id", id).order("first_day"),
  ]);
  if (branches.error) throw branches.error;
  if (blocks.error) throw blocks.error;
  if (prices.error) throw prices.error;

  const timeZone = branches.data.find((b) => b.id === car.branch_id)!.timezone;
  const month = parseMonth(query.month, localDay(now, timeZone).slice(0, 7));
  const signed = photos.data?.length
    ? await supabase.storage.from("car-photos").createSignedUrls(
        photos.data.map((photo) => photo.storage_path),
        3600,
      )
    : null;

  const text = en.cars;
  const canEdit = !suspended;
  return (
    <Frame title={`${car.make} ${car.model} (${car.plate})`} links={agencyLinks}>
      <p>
        <span data-testid="car-status">{text.status[car.status]}</span>.{" "}
        <span data-testid="car-availability">
          {available.data ? text.available : text.unavailable}
        </span>
      </p>
      {car.status_reason && <p>{car.status_reason}</p>}

      <Section title={en.documents.title}>
        <p>{en.documents.replaceNote}</p>
        <DocumentList agencyId={agency.id} carId={car.id} canUpload={isOwner && canEdit} />
      </Section>

      <Section title={en.calendar.title}>
        <MonthCalendar
          month={month}
          blocks={blocks.data}
          timeZone={timeZone}
          validUntil={dated.data?.[0]?.expires_on ?? null}
        />
        <ul className="flex flex-col gap-2">
          {blocks.data.map((block) => (
            <li key={block.id} className="flex flex-wrap items-center gap-3">
              <span>
                {localDay(new Date(block.starts_at), timeZone)} –{" "}
                {localDay(new Date(new Date(block.ends_at).getTime() - 1), timeZone)} {block.reason}
              </span>
              {canEdit && (
                <ActionForm action={removeBlock} submit={en.calendar.remove}>
                  <input type="hidden" name="blockId" value={block.id} />
                </ActionForm>
              )}
            </li>
          ))}
        </ul>
        {canEdit && (
          <ActionForm action={blockDates} submit={en.calendar.block} reset>
            <input type="hidden" name="carId" value={car.id} />
            <Field label={en.calendar.firstDay} name="firstDay" type="date" />
            <Field label={en.calendar.lastDay} name="lastDay" type="date" />
            <Field label={en.calendar.reason} name="reason" maxLength={200} required={false} />
          </ActionForm>
        )}
      </Section>

      <Section title={text.prices.title}>
        <p>{text.prices.note}</p>
        {prices.data.length === 0 && <p>{text.prices.none}</p>}
        <ul className="flex flex-col gap-2">
          {prices.data.map((price) => (
            <li key={price.id} className="flex flex-wrap items-center gap-3">
              <span>
                {price.first_day} – {price.last_day}:{" "}
                {formatMoney(price.daily_price_minor, price.currency)}
              </span>
              {canEdit && (
                <ActionForm action={removePrice} submit={text.prices.remove}>
                  <input type="hidden" name="priceId" value={price.id} />
                </ActionForm>
              )}
            </li>
          ))}
        </ul>
        {canEdit && (
          <ActionForm action={addPrice} submit={text.prices.add} reset>
            <input type="hidden" name="carId" value={car.id} />
            <Field label={en.calendar.firstDay} name="firstDay" type="date" />
            <Field label={en.calendar.lastDay} name="lastDay" type="date" />
            <Field label={text.dailyPrice} name="price" inputMode="decimal" />
          </ActionForm>
        )}
      </Section>

      <Section title={text.photos}>
        <ul className="flex flex-wrap gap-3">
          {photos.data?.map((photo, i) => (
            <li key={photo.id} className="flex flex-col gap-1">
              {signed?.data?.[i]?.signedUrl && (
                <Image
                  src={signed.data[i].signedUrl}
                  alt={text.photoAlt}
                  width={160}
                  height={120}
                  unoptimized
                />
              )}
              {canEdit && (
                <ActionForm action={deletePhoto} submit={text.removePhoto}>
                  <input type="hidden" name="photoId" value={photo.id} />
                </ActionForm>
              )}
            </li>
          ))}
        </ul>
        {canEdit && (
          <ActionForm action={uploadPhoto} submit={text.addPhoto} reset>
            <input type="hidden" name="carId" value={car.id} />
            <Field
              label={text.photoFile}
              name="file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
            />
          </ActionForm>
        )}
      </Section>

      {canEdit && (
        <Section title={text.details}>
          <p>{text.plateWarning}</p>
          <ActionForm action={saveCar} submit={text.save}>
            <input type="hidden" name="carId" value={car.id} />
            <CarFields branches={branches.data} car={car} />
          </ActionForm>
        </Section>
      )}
    </Frame>
  );
}

export default function CarPage(props: PageProps<"/agency/cars/[id]">) {
  return (
    <Suspense>
      <Content {...props} />
    </Suspense>
  );
}
