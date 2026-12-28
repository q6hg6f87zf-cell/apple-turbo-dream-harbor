import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { allow } from "@/lib/home/accounts.server";
import { members } from "@/lib/home/guard.server";
import { addToMine, answer, deskTickets, dropTicket, myTickets, openTicket, readDeskOne, readMine, setState } from "@/lib/home/tickets.server";
import { readAsk, readWords, STATES, type State } from "@/lib/home/tickets";

/** Help tickets, from both sides of the desk. */
export const Route = createFileRoute("/api/home/help")({
  server: {
    handlers: {
      GET: members("help", async ({ request, sql, me }) => {
        if (new URL(request.url).searchParams.has("desk")) return me.owner ? json({ tickets: await deskTickets(sql) }) : json({ error: "not yours" }, 403);
        return json({ tickets: await myTickets(sql, me) });
      }),
      POST: members("help", async ({ sql, me, body }) => {
        const id = typeof body.id === "string" && /^[0-9a-f-]{36}$/.test(body.id) ? body.id : "";
        const text = readWords(body.text);
        const done = (ok: boolean) => (ok ? json({ ok: true }) : json({ error: "nobody" }, 404));
        if (body.do === "ask") {
          const a = readAsk(body);
          if (!a) return json({ error: "text" }, 422);
          if (!(await allow(sql, `ticket:${me.id}`, 10, 1440))) return json({ error: "slow down" }, 429);
          return json({ ok: true, id: await openTicket(sql, me, a) });
        }
        if (body.do === "add" && id) {
          if (!text) return json({ error: "text" }, 422);
          if (!(await allow(sql, `ticket-say:${me.id}`, 40, 1440))) return json({ error: "slow down" }, 429);
          return done(await addToMine(sql, me, id, text));
        }
        if (body.do === "read" && id) {
          await readMine(sql, me, id);
          return json({ ok: true });
        }
        if (!me.owner) return json({ error: "not yours" }, 403);
        const state = typeof body.state === "string" && Object.hasOwn(STATES, body.state) ? (body.state as State) : null;
        if (body.do === "seen" && id) {
          await readDeskOne(sql, id);
          return json({ ok: true });
        }
        if (body.do === "answer" && id) {
          if (!text) return json({ error: "text" }, 422);
          const r = await answer(sql, id, text, state ?? "looking");
          return r ? json({ ok: true, ...r }) : json({ error: "nobody" }, 404);
        }
        if (body.do === "state" && id && state) return done(await setState(sql, id, state));
        if (body.do === "drop" && id) return done(await dropTicket(sql, id));
        return json({ error: "nothing to do" }, 400);
      }),
    },
  },
});
