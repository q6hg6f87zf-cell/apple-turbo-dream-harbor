import { createFileRoute } from "@tanstack/react-router";
import { App } from "@/app/App";

export const Route = createFileRoute("/")({ component: App, errorComponent: Loose });

/** If something breaks, say so and give a way out rather than leaving a blank screen. */
function Loose() {
  return (
    <main className="loose">
      <h1>Something came loose</h1>
      <p>Your page is safe. Loading it again usually sorts it out.</p>
      <button className="b pri" onClick={() => location.reload()}>Load it again</button>
    </main>
  );
}
