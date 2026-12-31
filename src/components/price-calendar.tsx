import Link from "next/link";
import { en } from "@/content/en";
import { monthGrid, shiftMonth } from "@/lib/calendar";
import { formatMoney } from "@/lib/money";
import { cheaperDays } from "@/lib/search";

export function PriceCalendar({
  month,
  firstMonth,
  prices,
  currency,
  range,
  monthHref,
  dayHref,
}: {
  month: string;
  // Earlier months are in the past.
  firstMonth: string;
  prices: { day: string; lowest_price_minor: number | null }[];
  currency: string;
  range: { pickup: string; dropoff: string };
  monthHref: (month: string) => string;
  dayHref: (day: string) => string;
}) {
  const { leading, days } = monthGrid(month);
  const byDay = new Map(prices.map((row) => [row.day, row.lowest_price_minor]));
  const cheaper = cheaperDays(prices);
  const text = en.priceCalendar;
  return (
    <div className="flex max-w-2xl flex-col gap-2">
      <div className="flex justify-between">
        {month > firstMonth ? (
          <Link href={monthHref(shiftMonth(month, -1))} scroll={false} className="underline">
            {en.calendar.previous}
          </Link>
        ) : (
          <span />
        )}
        <strong>{month}</strong>
        <Link href={monthHref(shiftMonth(month, 1))} scroll={false} className="underline">
          {en.calendar.next}
        </Link>
      </div>
      <ol className="grid grid-cols-7 gap-1 text-center text-xs sm:text-sm">
        {en.calendar.weekdays.map((day) => (
          <li key={day} aria-hidden className="font-semibold">
            {day}
          </li>
        ))}
        {Array.from({ length: leading }, (_, i) => (
          <li key={i} aria-hidden />
        ))}
        {days.map((day) => {
          const price = byDay.get(day) ?? null;
          const isCheaper = cheaper.has(day);
          const chosen = range.pickup <= day && day <= range.dropoff;
          return (
            <li
              key={day}
              data-day={day}
              data-state={price === null ? "none" : isCheaper ? "cheaper" : "normal"}
              className={`rounded border py-1 ${chosen ? "border-2 border-blue-700" : "border-gray-300"} ${
                isCheaper ? "bg-green-200 text-black" : ""
              }`}
            >
              {price === null ? (
                <span className="text-gray-500">
                  {Number(day.slice(8))}
                  <span className="sr-only"> {text.notFree}</span>
                  <span aria-hidden className="block">
                    –
                  </span>
                </span>
              ) : (
                <Link href={dayHref(day)} scroll={false} className="block">
                  {Number(day.slice(8))}
                  <span className="block">{formatMoney(price, currency)}</span>
                  {isCheaper && <span className="sr-only"> {text.cheaper}</span>}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
      <p className="text-sm">
        <span className="bg-green-200 px-2 text-black">{text.cheaper}</span>
      </p>
    </div>
  );
}
