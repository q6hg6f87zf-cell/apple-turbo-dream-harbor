import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { allow } from "@/lib/home/accounts.server";
import { callOver } from "@/lib/home/calls.server";
import { cardIn } from "@/lib/home/links";
import { lookUp } from "@/lib/home/links.server";
import { readPack } from "@/lib/home/fire";
import { hisMark, markAt } from "@/lib/home/marks";
import { inBackground } from "@/lib/live/ear.server";
import { splitNotes } from "@/lib/home/docs";
import { mergeTools } from "@/lib/home/tools";
import { meter } from "@/lib/home/usage";
import { jotDown } from "@/lib/home/docs.server";
import { amend, dropSticker, endPoll, fans, hear, hush, listen, mark, mayBig, newPoll, newSticker, peek, pin, report, search, seat, settle, shared, speak, stickers, thread, vote, whosHere } from "@/lib/home/fire.server";
import { klipy, klipyOn } from "@/lib/home/gifs.server";
import { spent } from "@/lib/home/images.server";
import { eyesOn } from "@/lib/home/media.server";
import { members } from "@/lib/home/guard.server";
import { briefParts, newsFor, EVERYONE_PER_DAY, REMEMBERS } from "@/lib/home/talk.server";
import { converse, type Found } from "@/lib/home/converse.server";
import { looked, mayLook } from "@/lib/home/look.server";
import { lookedLine, pullLooked } from "@/lib/home/look";
import { setFireBack } from "@/lib/home/roles.server";
import { intoTongue } from "@/lib/home/tongue.server";

const id = (v: unknown) => (typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : null);
const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/.test(v) ? v : null);
const num = (v: string | null) => (v !== null && /^\d{1,15}$/.test(v) ? Number(v) : null);
const AWAY = "Radio's on the fritz, partner. Holler at me again in a minute.";

/** The campfire. Everybody's chat, with Tyrone within earshot. */
export const Route = createFileRoute("/api/home/fire")({
  server: {
    handlers: {
      GET: members("fire", async ({ request, sql, me }) => {
        const q = new URL(request.url).searchParams;
        if (q.has("stickers")) return json({ stickers: await stickers(sql, me) });
        if (q.has("gifs")) {
          const on = klipyOn();
          return json({ on, gifs: on && (await allow(sql, `gifs:${me.id}`, 60, 10)) ? await klipy(me.id, String(q.get("q") ?? "").trim().slice(0, 60), Math.min(20, Math.max(1, num(q.get("page")) ?? 1)), me.settings.lang) : [] });
        }
        if (q.has("shared")) return json({ said: await shared(sql, me, num(q.get("before"))) });
        if (q.get("find")) return json({ said: await search(sql, me, String(q.get("find"))) });
        if (q.has("peek")) return json(await peek(sql, me));
        if (q.has("here")) return json({ here: await whosHere(sql, me) });
        if (q.has("fans")) return json({ fans: await fans(sql, me, num(q.get("fans")) ?? 0) });
        if (q.has("thread")) return json(await thread(sql, me, num(q.get("thread")) ?? 0));
        return json(await listen(sql, me, { after: num(q.get("after")), before: num(q.get("before")), around: num(q.get("around")), open: q.has("open"), writing: q.has("writing") }));
      }),
      POST: members("fire", async ({ sql, me, body }) => {
        const at = id(body.id);
        if (body.do === "say") {
          if (!me.owner && (!(await allow(sql, `fire:${me.id}`, 15, 1)) || !(await allow(sql, `fire-day:${me.id}`, 600, 1440)))) return json({ error: "slow down" }, 429);
          const r = await speak(sql, me, body.text, body.to, { media: readPack(body.media), sticker: uuid(body.sticker), gif: body.gif, nonce: uuid(body.nonce) });
          if (!r) return json({ error: "text" }, 422);
          // Anybody they called over with an @, and whoever they answered. It never holds up the message.
          const words = typeof body.text === "string" ? body.text : "";
          if (!r.again && (r.answers || words.includes("@"))) void inBackground(callOver(sql, me, words, fetch, r.answers));
          if (!r.again && cardIn(words)) void inBackground(lookUp(sql, me, r.id));
          return json({ ok: true, id: r.id, woke: r.woke });
        }
        if (body.do === "poll") {
          if (!(await allow(sql, `poll:${me.id}`, 10, 1440))) return json({ error: "slow down" }, 429);
          const made = await newPoll(sql, me, body);
          return made ? json({ ok: true, id: made }) : json({ error: "poll" }, 422);
        }
        if (body.do === "back") return (await setFireBack(sql, me, body.back)) ? json({ ok: true }) : json({ error: "nothing to do" }, me.owner ? 422 : 403);
        const it = uuid(body.id);
        if (it && body.do === "vote") return (await vote(sql, me, it, body.pick)) ? json({ ok: true }) : json({ error: "closed" }, 409);
        if (it && body.do === "endpoll") return (await endPoll(sql, me, it)) ? json({ ok: true }) : json({ error: "nobody" }, 404);
        if (it && body.do === "sticker") {
          if (!me.owner && !(await allow(sql, `sticker:${me.id}`, 20, 1440))) return json({ error: "slow down" }, 429);
          return (await newSticker(sql, me, it, body.name)) ? json({ ok: true }) : json({ error: "name" }, 422);
        }
        if (it && body.do === "unsticker") return (await dropSticker(sql, me, it)) ? json({ ok: true }) : json({ error: "nobody" }, 404);
        if (!at) return json({ error: "nothing to do" }, 400);
        if (body.do === "edit") {
          if (!(await amend(sql, me, at, body.text))) return json({ error: "text" }, 422);
          if (typeof body.text === "string" && cardIn(body.text)) void inBackground(lookUp(sql, me, at));
          return json({ ok: true });
        }
        if (body.do === "pin" && me.owner) {
          await pin(sql, at, body.on !== false);
          return json({ ok: true });
        }
        if (body.do === "wake") {
          // The browser that said his name keeps this open while he thinks. Everybody else sees his seat fill up.
          const s = await seat(sql, me, at);
          if (!s) return json({ ok: true });
          let words = "";
          let places = "";
          let nod: string | null = null;
          try {
            if (!process.env.XAI_API_KEY?.trim()) throw new Error("no key");
            if ((!me.owner && !(await allow(sql, `fire-tyrone:${me.id}`, 80, 1440))) || !(await allow(sql, "talk:everyone", EVERYONE_PER_DAY, 1440))) words = "That's plenty out of me for one day, partner. I'll be here tomorrow.";
            else {
              const look = await mayLook(sql, me, s.asked, { fire: true });
              const found: Found = { used: new Set(), from: [] };
              const { stable: system, context } = await briefParts(sql, me, [...s.before.slice(-4).map((b) => b.body), s.asked].join("\n"), "fire", undefined, look);
              const turns = hear(s.before.slice(-REMEMBERS), me.profile.callName, s.asked);
              const news = await newsFor(sql, me, null);
              const seen = (await Promise.all(s.photos.map(async (p) => ({ ...p, url: await eyesOn(sql, p.id, me.id) })))).filter((p) => p.url);
              if (seen.length) Object.assign(turns[turns.length - 1], { images: seen.map((p) => p.url!), text: `${turns[turns.length - 1].text}\n(You can see ${seen.length === 1 ? `the picture ${seen[0].name} sent` : `these pictures, oldest first, from ${seen.map((p) => p.name).join(", ")}`}. Talk about it if that's what they're asking.)` });
              let ticks = 0;
              const count = meter((n) => { ticks = n; });
              for await (const w of converse(sql, me, turns, system, look, found, { cost: count, context, news, conversation: "campfire", room: "fire" })) words += w;
              await spent(sql, me.id, found.used.size ? "look" : "campfire", ticks, Date.now(), count.usage);
              await looked(sql, me, found.used).catch(() => undefined);
              if (found.used.size) places = lookedLine(found.from);
              const { said, notes, acts } = mergeTools(splitNotes(words), found.tools);
              nod = hisMark(acts.find((a) => a.kind === "react")?.text);
              words = pullLooked(said).said;
              if (me.settings.remember) await jotDown(sql, me.id, notes, "fire");
            }
          } catch (error) {
            console.error("[fire]", error instanceof Error ? error.message : "failed");
          }
          const line = words.trim().replace(/^Tyrone:\s*/i, "");
          // Sometimes a reaction says it all.
          await settle(sql, s.id, line ? line.slice(0, 4000 - places.length) + places : nod ? "" : AWAY, nod);
          return json({ ok: true });
        }
        if (body.do === "tongue") {
          const r = await intoTongue(sql, me, at);
          return r.ok ? json(r) : json({ error: r.error }, r.error === "slow down" ? 429 : r.error === "nobody" ? 404 : 503);
        }
        if (body.do === "mark") {
          const m = markAt(body.mark);
          if (!m) return json({ error: "nothing to do" }, 400);
          if (!me.owner && !(await allow(sql, `mark:${me.id}`, 90, 1))) return json({ error: "slow down" }, 429);
          // Out of big ones for now, it still goes on as an ordinary one.
          const big = body.big === true && body.on !== false && (await mayBig(sql, me));
          return (await mark(sql, me, at, m.k, body.on !== false, big)) ? json({ ok: true, big }) : json({ error: "full" }, 409);
        }
        if (body.do === "drop") return (await hush(sql, me, at)) ? json({ ok: true }) : json({ error: "nobody" }, 404);
        if (body.do === "flag") {
          await report(sql, at);
          return json({ ok: true });
        }
        return json({ error: "nothing to do" }, 400);
      }),
    },
  },
});
