import { useMemo, useState } from "react";
import { db } from "../../../lib/supabase";
import { istDate, istDay, istTime, viewerIsInIndia } from "../../../lib/time";
import type { Slot, SlotKind } from "../../../lib/types";
import { Empty, ErrorNote, Spinner, must, prefetch, useLoad } from "./ui";
import { t } from "../../../lib/i18n";

export async function fetchSlots(kind: SlotKind): Promise<Slot[]> {
  const rows = must(await db().rpc("available_slots", { p_kind: kind })) as Omit<Slot, "kind">[];
  return rows.map(r => ({ ...r, kind }));
}

/** Start finding open times early (e.g. on the home page) so the booking page opens instantly. */
export const prefetchSlots = (kind: SlotKind) => prefetch(`slots:${kind}`, () => fetchSlots(kind));

/** Shows the open times for one kind of appointment and lets the visitor pick one. */
export function SlotPicker({ kind, selected, onSelect, reloadKey = 0 }: {
  kind: SlotKind;
  selected: Slot | null;
  onSelect: (s: Slot | null) => void;
  reloadKey?: number;
}) {
  const { data, error, loading } = useLoad(() => fetchSlots(kind), [kind, reloadKey], `slots:${kind}`);

  const days = useMemo(() => {
    const map = new Map<string, Slot[]>();
    for (const s of data ?? []) {
      const d = istDate(s.starts_at);
      map.set(d, [...(map.get(d) ?? []), s]);
    }
    return [...map.entries()];
  }, [data]);
  const [day, setDay] = useState<string | null>(null);
  const activeDay = day && days.some(([d]) => d === day) ? day : days[0]?.[0] ?? null;
  const slots = days.find(([d]) => d === activeDay)?.[1] ?? [];

  if (loading) return <Spinner label={t("Finding open times…")} />;
  if (error) return <ErrorNote error={error} />;
  if (!days.length) return <Empty>{t("No times are open right now. New times are added every week, so please check back soon.")}</Empty>;

  return (
    <div>
      <div className="text-base text-muted-foreground mb-2">{t("Choose a day")}</div>
      <div className="flex gap-2 overflow-x-auto pb-2 mb-3">
        {days.map(([d, list]) => (
          <button key={d} type="button" onClick={() => { setDay(d); onSelect(null); }}
            className={`shrink-0 px-4 py-2.5 rounded-xl text-base border text-left ${activeDay === d ? "bg-primary text-white border-primary" : "border-border hover:border-primary"}`}>
            <div>{istDay(list[0].starts_at)}</div>
            <div className="opacity-75 text-sm">{t(list.length === 1 ? "{n} time" : "{n} times", { n: list.length })}</div>
          </button>
        ))}
      </div>
      <div className="text-base text-muted-foreground mb-2">{t("Choose a time (India time, IST)")}</div>
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
        {slots.map(s => (
          <button key={s.id} type="button" onClick={() => onSelect(s)} aria-pressed={selected?.id === s.id}
            className={`py-3 text-lg rounded-xl border ${selected?.id === s.id ? "bg-primary text-white border-primary" : "border-border hover:border-primary"}`}>
            {istTime(s.starts_at)}
          </button>
        ))}
      </div>
      {!viewerIsInIndia && selected && (
        <p className="text-sm text-muted-foreground mt-2">
          {t("That is {time} where you are.", { time: new Date(selected.starts_at).toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit", timeZoneName: "short" }) })}
        </p>
      )}
    </div>
  );
}
