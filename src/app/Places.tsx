import { placeName } from "../lib/home/look";

/** Where Tyrone's answer came from, when he went and looked. */
export function Places({ from }: { from: string[] }) {
  if (!from.length) return null;
  return <p className="wherefrom"><span>Found on</span>{from.map((u) => <a key={u} href={u} target="_blank" rel="noopener noreferrer nofollow" translate="no">{placeName(u)}</a>)}</p>;
}
