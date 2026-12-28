import { createContext, useContext } from "react";
import { inSlot, owns, type Slot, type Stats } from "../lib/home/goods";

/** Opens the Store on top of wherever they are, at one shelf. What they pick is handed straight back, so nothing half done is lost. */
export type OpenStore = (slot: Slot, use?: (id: string) => void) => void;
export const StoreDoor = createContext<{ open: OpenStore; /** It's open right now, so whatever's under it can rest. */ up: boolean }>({ open: () => undefined, up: false });
export const useStore = () => useContext(StoreDoor);
/** What's theirs in one slot. Anything they don't have yet is in the Store. */
export const mine = (slot: Slot, stats: Stats) => inSlot(slot).filter((g) => owns(g.id, stats));
/** The last tile on every shelf that has more to it. */
export function More({ slot, stats, use }: { slot: Slot; stats: Stats; use?: (id: string) => void }) {
  const { open } = useStore();
  const n = inSlot(slot).filter((g) => !owns(g.id, stats)).length;
  return n ? <button type="button" className="tostore" onClick={() => open(slot, use)}><img src="/icons/store.webp" alt="" /><b>More in the Store</b><small>{`${n} to get`}</small></button> : null;
}
