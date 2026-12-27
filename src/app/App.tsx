import { useCallback, useEffect, useState } from "react";
import type { Home } from "../lib/home/shape";
import { loadHome } from "./api";
import { Wordmark } from "./bits";
import { Gate } from "./Gate";
import { MoonApp } from "./MoonApp";

/** Nobody sees the moon until Tyrone knows them: first the woods, then the site. */
export function App() {
  const [home, setHome] = useState<Home | null>(null);
  const [stuck, setStuck] = useState(false);
  const [fresh, setFresh] = useState(false);
  const refresh = useCallback(async () => {
    const h = await loadHome();
    if (h) setHome(h);
    setStuck(!h);
  }, []);
  useEffect(() => void refresh(), [refresh]);
  if (!home)
    return (
      <div className="splash">
        <h1><Wordmark /></h1>
        {stuck ? <><p>The gate's stuck, partner. Give it a second.</p><button className="b pri" onClick={() => void refresh()}>Try again</button></> : <p role="status">Lighting the lanterns</p>}
      </div>
    );
  if (home.state === "in") return <MoonApp home={home} refresh={refresh} fresh={fresh} />;
  return <Gate home={home} onIn={async (first) => { setFresh(first); await refresh(); }} />;
}
