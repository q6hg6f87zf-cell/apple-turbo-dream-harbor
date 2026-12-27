import { createFileRoute } from "@tanstack/react-router";
import { Rules } from "@/app/Rules";

export const Route = createFileRoute("/privacy")({ component: Rules, head: () => ({ meta: [{ title: "House rules and privacy, Moon Squad" }] }) });
