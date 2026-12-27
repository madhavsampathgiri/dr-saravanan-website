import { useMemo, useState } from "react";
import { db } from "../../../lib/supabase";
import { istDate, istDay, istTime, viewerIsInIndia } from "../../../lib/time";
import type { Slot, SlotKind } from "../../../lib/types";
import { Empty, ErrorNote, Spinner, must, prefetch, useLoad } from "./ui";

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

  if (loading) return <Spinner label="Finding open times…" />;
  if (error) return <ErrorNote error={error} />;
  if (!days.length) return <Empty>No times are open right now. New times are added every week, so please check back soon.</Empty>;

  return (
    <div>
      <div className="text-xs text-muted-foreground mb-2">Choose a day</div>
      <div className="flex gap-2 overflow-x-auto pb-2 mb-3">
        {days.map(([d, list]) => (
          <button key={d} type="button" onClick={() => { setDay(d); onSelect(null); }}
            className={`shrink-0 px-3 py-2 rounded-lg text-xs border text-left ${activeDay === d ? "bg-primary text-white border-primary" : "border-border hover:border-primary"}`}>
            <div>{istDay(list[0].starts_at)}</div>
            <div className="opacity-70">{list.length} {list.length === 1 ? "time" : "times"}</div>
          </button>
        ))}
      </div>
      <div className="text-xs text-muted-foreground mb-2">Choose a time (India time, IST)</div>
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {slots.map(s => (
          <button key={s.id} type="button" onClick={() => onSelect(s)} aria-pressed={selected?.id === s.id}
            className={`py-2 text-sm rounded-lg border ${selected?.id === s.id ? "bg-primary text-white border-primary" : "border-border hover:border-primary"}`}>
            {istTime(s.starts_at)}
          </button>
        ))}
      </div>
      {!viewerIsInIndia && selected && (
        <p className="text-xs text-muted-foreground mt-2">
          That is {new Date(selected.starts_at).toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit", timeZoneName: "short" })} where you are.
        </p>
      )}
    </div>
  );
}
