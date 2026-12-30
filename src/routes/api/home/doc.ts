import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { SKILLS_MD } from "@/lib/home/coach";
import { FILM_MD } from "@/lib/home/author.server";
import { readEdits } from "@/lib/home/book";
import { amendMemory, readLibrary, saveLibrary, readFilmMd, saveFilmMd, forgetAll, keepBasics, memoryPages, readAbout, readMemory, readSkills, readSoul, saveAbout, saveMemory, saveSkills, saveSoul } from "@/lib/home/docs.server";
import { LIBRARY_MD } from "@/lib/home/library";
import { SOUL_MD } from "@/lib/home/soul";
import { members } from "@/lib/home/guard.server";
import { learn, lessons, setLesson } from "@/lib/home/lessons.server";

/** memory.md and "about my LIVEs" for everybody, soul.md and skills.md for Brent. */
export const Route = createFileRoute("/api/home/doc")({
  server: {
    handlers: {
      GET: members("doc", async ({ request, sql, me }) => {
        if (new URL(request.url).searchParams.has("soul")) return me.owner ? json({ soul: await readSoul(sql), first: SOUL_MD, skills: await readSkills(sql), firstSkills: SKILLS_MD, film: await readFilmMd(sql), firstFilm: FILM_MD, library: await readLibrary(sql), firstLibrary: LIBRARY_MD }) : json({ error: "not yours" }, 403);
        if (new URL(request.url).searchParams.has("lessons")) return me.owner ? json({ lessons: await lessons(sql) }) : json({ error: "not yours" }, 403);
        if (new URL(request.url).searchParams.has("live")) return json({ about: await readAbout(sql, me.id) });
        return json({ memory: await readMemory(sql, me.id), pages: await memoryPages(sql, me.id) });
      }),
      POST: members("doc", async ({ sql, me, body }) => {
        if (typeof body.memory === "string") return json({ ok: true, memory: await saveMemory(sql, me.id, body.memory) });
        if (body.edits !== undefined) {
          const edits = readEdits(body.edits);
          if (!edits) return json({ error: "nothing to do" }, 400);
          const memory = await amendMemory(sql, me.id, edits);
          return memory === null ? json({ error: "full" }, 422) : json({ ok: true, memory });
        }
        if (body.forget === true) {
          await forgetAll(sql, me.id);
          await keepBasics(sql, me.id, me.profile);
          return json({ ok: true });
        }
        if (typeof body.about === "string") return json({ ok: true, about: await saveAbout(sql, me.id, body.about) });
        if (typeof body.skills === "string" && me.owner) return (await saveSkills(sql, body.skills)) ? json({ ok: true }) : json({ error: "short" }, 422);
        if (typeof body.film === "string" && me.owner) return (await saveFilmMd(sql, body.film)) ? json({ ok: true }) : json({ error: "short" }, 422);
        if (typeof body.learn === "string" && me.owner) return (await learn(sql, body.learn, "brent")) ? json({ ok: true, lessons: await lessons(sql) }) : json({ error: "short" }, 422);
        if (Number.isSafeInteger(body.lesson) && me.owner) return (await setLesson(sql, Number(body.lesson), body.off === true)) ? json({ ok: true, lessons: await lessons(sql) }) : json({ error: "nobody" }, 404);
        if (typeof body.library === "string" && me.owner) return (await saveLibrary(sql, body.library)) ? json({ ok: true }) : json({ error: "short" }, 422);
        if (typeof body.soul === "string" && me.owner) return (await saveSoul(sql, body.soul)) ? json({ ok: true }) : json({ error: "short" }, 422);
        return json({ error: "nothing to do" }, 400);
      }, { most: 200_000 }),
    },
  },
});
