import { createFileRoute } from "@tanstack/react-router";
import { MoonApp } from "@/app/MoonApp";

export const Route = createFileRoute("/")({ component: MoonApp });
