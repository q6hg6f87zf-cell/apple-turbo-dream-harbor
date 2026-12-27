import { createFileRoute, notFound, redirect } from "@tanstack/react-router";

/** Old game links (/vault, /region/ironclad, ...) that Tyrone posted in Discord land on the new home. */
export const Route = createFileRoute("/$")({
  beforeLoad: ({ params }) => {
    if (/^(vault|inventory|world|profile|region)(\/|$)/.test(params._splat ?? "")) throw redirect({ to: "/" });
    throw notFound();
  },
});
