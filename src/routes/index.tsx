import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { App } from "@/app/App";
import { oops } from "@/app/api";

export const Route = createFileRoute("/")({ component: App, errorComponent: Loose });

/** If something breaks, say so and give a way out rather than leaving a blank screen. */
function Loose({ error }: { error?: unknown }) {
  useEffect(() => oops("the whole page", error ?? "Something came loose"), [error]);
  return (
    <main className="loose">
      <h1>Something came loose</h1>
      <p>Your page is safe. Loading it again usually sorts it out.</p>
      <button className="b pri" onClick={() => location.reload()}>Load it again</button>
      <p><a href="/#help" onClick={() => setTimeout(() => location.reload(), 50)}>Still stuck? Tell Brent</a></p>
    </main>
  );
}
