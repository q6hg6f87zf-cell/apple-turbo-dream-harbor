import { useEffect, useRef, useState } from "react";
import { giveFile } from "./framing";

export const CAMERA = "M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 10.2a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z";
/** A picture they've just taken, to keep or send on. */
export function Photo({ blob, name, alt, close }: { blob: Blob; name: string; alt: string; close(): void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [src, setSrc] = useState("");
  useEffect(() => { box.current?.showModal(); const u = URL.createObjectURL(blob); setSrc(u); return () => URL.revokeObjectURL(u); }, [blob]);
  return <dialog ref={box} className="lore sheet photo2" aria-label="Your photo" onClose={close} onClick={(e) => e.target === e.currentTarget && box.current?.close()}>{src && <img src={src} alt={alt} />}<div className="row2"><button className="b pri" onClick={() => void giveFile(blob, name)}>Save or share</button><button className="b sec" onClick={() => box.current?.close()}>Done</button></div></dialog>;
}
