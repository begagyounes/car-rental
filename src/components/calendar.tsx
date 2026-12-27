import Link from "next/link";
import { en } from "@/content/en";
import { isBlocked, monthGrid, shiftMonth, type Block } from "@/lib/calendar";

export function MonthCalendar({
  month,
  blocks,
  timeZone,
  validUntil,
}: {
  month: string;
  blocks: Block[];
  timeZone: string;
  // The last day every dated document is still valid, if any is dated.
  validUntil: string | null;
}) {
  const { leading, days } = monthGrid(month);
  const text = en.calendar;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-between">
        <Link href={`?month=${shiftMonth(month, -1)}`} className="underline">
          {text.previous}
        </Link>
        <strong>{month}</strong>
        <Link href={`?month=${shiftMonth(month, 1)}`} className="underline">
          {text.next}
        </Link>
      </div>
      <ol className="grid grid-cols-7 gap-1 text-center">
        {text.weekdays.map((day) => (
          <li key={day} aria-hidden className="font-semibold">
            {day}
          </li>
        ))}
        {Array.from({ length: leading }, (_, i) => (
          <li key={i} aria-hidden />
        ))}
        {days.map((day) => {
          const blocked = isBlocked(day, blocks, timeZone);
          const expired = validUntil !== null && day > validUntil;
          const label = [blocked && text.blocked, expired && text.documentsExpired]
            .filter(Boolean)
            .join(". ");
          return (
            <li
              key={day}
              data-day={day}
              data-state={blocked ? "blocked" : expired ? "expired" : "free"}
              title={label || undefined}
              className={`rounded border py-1 ${
                blocked ? "bg-gray-600 text-white" : expired ? "bg-amber-300 text-black" : ""
              }`}
            >
              {Number(day.slice(8))}
              {label && <span className="sr-only"> {label}</span>}
            </li>
          );
        })}
      </ol>
      <p className="text-sm">
        <span className="bg-gray-600 px-2 text-white">{text.blocked}</span>{" "}
        <span className="bg-amber-300 px-2 text-black">{text.documentsExpired}</span>
      </p>
    </div>
  );
}
