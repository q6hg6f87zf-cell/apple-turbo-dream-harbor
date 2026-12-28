import { MOST_LINE, MOST_MEMORY, PARTS, readMemo, writeMemo, type Memo, type Memory, type Part } from "./docs";

/**
 * Bringing what another AI already knows about somebody over to Tyrone. They copy a prompt into whichever one they use,
 * paste the answer back here, look it over line by line, and only what they tick goes on their page.
 *
 * Everything starts private. Another AI was told these things in private, so nothing here is ever fit for the campfire
 * until the person says so themselves, line by line or a section at a time.
 */
export const ASK = `I'm setting up a new assistant called Tyrone and I want him to know me the way you do. Go through everything you remember about me: your saved memories, my custom instructions, and our past conversations. Then write it down for him.

Reply with only this page, inside one code block. Keep the headings exactly as they are, in English:

# My memory

## Likes and dislikes
- food, music, games, shows, sports and hobbies I enjoy, and what I can't stand

## Squad lore
- what I'm making or working on, stories I tell, running jokes, things I'm proud of

## Just between us
- how I like to be talked to, what I'm working towards, what's going on in my life, and the people and pets who matter to me

Rules:
- Replace those example lines with real ones about me. One fact per line, starting with "- ", as one plain sentence under 25 words, the way a friend would jot it down.
- Only what I actually told you or what clearly shows in our conversations. If you're not sure, leave it out. Never guess, and never fill space.
- The things that matter most come first, and no more than 40 lines altogether.
- Use names and details where you have them. "Has a cat called Toast" is better than "likes animals".
- Leave out anything that's finished or out of date.
- Leave out passwords, account, card and ID numbers, street addresses, and private things about other people.
- If you don't have any memory of me, say so in one line, and then ask me ten short questions, one at a time, so you can fill the page in from my answers.`;

const ASK_ES = `Estoy configurando un asistente nuevo que se llama Tyrone y quiero que me conozca como me conoces tú. Repasa todo lo que recuerdas de mí: tus recuerdos guardados, mis instrucciones personalizadas y nuestras conversaciones anteriores. Después, escríbeselo.

Responde solo con esta página, dentro de un único bloque de código. Deja los títulos exactamente como están, en inglés:

# My memory

## Likes and dislikes
- comida, música, juegos, series, deportes y pasatiempos que me gustan, y lo que no soporto

## Squad lore
- lo que estoy creando o en lo que trabajo, historias que cuento, bromas de siempre, cosas de las que me siento orgulloso

## Just between us
- cómo me gusta que me hablen, qué quiero lograr, qué pasa en mi vida, y las personas y mascotas que me importan

Reglas:
- Cambia esas líneas de ejemplo por líneas reales sobre mí, en español. Un dato por línea, empezando con "- ", en una frase sencilla de menos de 25 palabras, como lo anotaría un amigo.
- Solo lo que te he contado de verdad o lo que se ve claramente en nuestras conversaciones. Si no estás seguro, no lo pongas. Nunca adivines ni rellenes.
- Primero lo que más importa, y no más de 40 líneas en total.
- Usa nombres y detalles cuando los tengas. "Tiene un gato que se llama Toast" es mejor que "le gustan los animales".
- Deja fuera lo que ya terminó o ya no es cierto.
- Deja fuera contraseñas, números de cuenta, tarjeta o identificación, direcciones y cosas privadas de otras personas.
- Si no tienes ningún recuerdo de mí, dilo en una línea y luego hazme diez preguntas cortas, una por una, para poder llenar la página con mis respuestas.`;
const ASK_FR = `Je configure un nouvel assistant qui s'appelle Tyrone et je veux qu'il me connaisse comme toi tu me connais. Passe en revue tout ce que tu retiens de moi : tes souvenirs enregistrés, mes instructions personnalisées et nos conversations passées. Ensuite, écris-le pour lui.

Réponds uniquement avec cette page, dans un seul bloc de code. Garde les titres exactement comme ils sont, en anglais :

# My memory

## Likes and dislikes
- nourriture, musique, jeux, séries, sports et loisirs que j'aime, et ce que je ne supporte pas

## Squad lore
- ce que je crée ou ce sur quoi je travaille, les histoires que je raconte, les blagues récurrentes, ce dont je suis fier

## Just between us
- comment j'aime qu'on me parle, ce que je vise, ce qui se passe dans ma vie, et les gens et les animaux qui comptent pour moi

Règles :
- Remplace ces lignes d'exemple par de vraies lignes sur moi, en français. Un fait par ligne, en commençant par "- ", en une phrase simple de moins de 25 mots, comme un ami le noterait.
- Seulement ce que je t'ai vraiment dit ou ce qui ressort clairement de nos conversations. Si tu n'es pas sûr, laisse-le de côté. Ne devine jamais et ne remplis pas pour remplir.
- Le plus important d'abord, et pas plus de 40 lignes en tout.
- Mets des noms et des détails quand tu en as. « A un chat qui s'appelle Toast » vaut mieux que « aime les animaux ».
- Laisse de côté ce qui est terminé ou dépassé.
- Laisse de côté les mots de passe, les numéros de compte, de carte ou d'identité, les adresses et les choses privées sur d'autres personnes.
- Si tu n'as aucun souvenir de moi, dis-le en une ligne, puis pose-moi dix questions courtes, une à la fois, pour remplir la page avec mes réponses.`;
/** The prompt, in the language they're reading the site in. */
export const askIn = (lang: string) => (lang.startsWith("es") ? ASK_ES : lang.startsWith("fr") ? ASK_FR : ASK);
/** Where they might have been talking until now. */
export const OTHERS: [string, string][] = [["ChatGPT", "https://chatgpt.com/"], ["Gemini", "https://gemini.google.com/app"], ["Claude", "https://claude.ai/new"], ["Grok", "https://grok.com/"], ["Copilot", "https://copilot.microsoft.com/"], ["Meta AI", "https://www.meta.ai/"]];

export type Brought = { part: Part; text: string; /** They've said it's fine to bring up at the campfire. */ open?: boolean };
/** Things nobody should have written down anywhere, however they got into the answer. */
const NEVER = [
  /\b(?:\d[ -]?){13,19}\b/, // cards
  /\b\d{3}[- ]\d{2}[- ]\d{4}\b|\b\d{3}[- ]\d{3}[- ]\d{3}\b/, // SSN, SIN
  /\b(pass\s?(word|code|phrase)|pin( number| code)?|secret key|api key|recovery code|contrase\u00f1a|mot de passe)\b\s*(is|are|:|=|es|est)/i,
  /\b(sk|pk|xai|ghp|key)[-_][A-Za-z0-9_-]{12,}/,
  /\b(passport|licen[cs]e|account|routing|iban|social (security|insurance))\b[^.]{0,24}\d{5,}/i,
];
/** The lines they were shown as examples. An AI with nothing to say sometimes hands them straight back. */
const EXAMPLES = [ASK, ASK_ES, ASK_FR].flatMap((a) => a.split("\n").filter((l) => /^- /.test(l)).slice(0, 3).map((l) => l.slice(2, 40)));
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const HEADS: [RegExp, Part][] = [
  [/\b(likes?|dislikes?|preferences?|interests?|hobbies|favou?rites?|gustos|gouts?)\b/, "likes"],
  [/\b(lore|projects?|work|building|stories|jokes|proyectos|projets)\b/, "lore"],
];
/**
 * Reads whatever came back, tidy or not: code blocks, bold headings, numbered lists, a chatty hello and goodbye.
 * `shed` counts lines left behind because they looked like a password or a number that should never be kept.
 */
export function readBrought(answer: string): { lines: Brought[]; shed: number } {
  const all = answer.replace(/\r\n?/g, "\n").slice(0, 60_000);
  // If it kept to the code block, what's outside it is only chatter.
  const boxed = [...all.matchAll(/```[a-z]*\n([\s\S]*?)```/gi)].map((m) => m[1]).filter((b) => /^\s*(#|[-*•]|\d+[.)])/m.test(b));
  const rows = (boxed.length ? boxed.join("\n") : all.replace(/```[a-z]*/gi, "")).split("\n");
  let at: Part = "us";
  let shed = 0;
  let headed = false;
  const out: Brought[] = [];
  const seen = new Set<string>();
  for (const raw of rows) {
    const l = raw.trim();
    if (!l) continue;
    const head = /^#{1,6}\s+(.+?)\s*#*$/.exec(l) ?? /^\*\*([^*]{3,60})\*\*:?$/.exec(l) ?? /^([^.!?:*-]{3,40}):$/.exec(l);
    if (head) {
      const h = plain(head[1]);
      headed = true;
      at = PARTS.find((p) => plain(p.name) === h)?.id ?? HEADS.find(([re]) => re.test(h))?.[1] ?? "us";
      if (at === "basics" || at === "fire") at = "us";
      continue;
    }
    const bullet = /^(?:[-*•–]|\d{1,2}[.)])\s+(.+)$/.exec(l);
    // Loose sentences only count under a heading, and never the ones an AI says to be polite.
    if (!bullet && (!headed || boxed.length === 0) && (/^(here|sure|of course|certainly|absolutely|let me know|would you|i hope|feel free|want me|if you)\b/i.test(l) || !headed)) continue;
    const text = [...(bullet ? bullet[1] : l).replace(/\*\*|__|`/g, "").replace(/\s*\[[^\]]*\]\([^)]*\)/g, "").replace(/\[\[|\]\]/g, "").replace(/\s*\((?:just|only) (?:between )?us\)\s*$/i, "").replace(/\s+/g, " ").trim()].slice(0, MOST_LINE).join("");
    if (text.length < 4 || EXAMPLES.some((e) => plain(text).startsWith(plain(e)))) continue;
    if (NEVER.some((re) => re.test(text))) { shed += 1; continue; }
    const key = plain(text);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({ part: at, text });
    if (out.length >= 80) break;
  }
  return { lines: out, shed };
}
/** The ones that aren't on their page already. */
export function newOnes(md: string, lines: Brought[]): Brought[] {
  const m = readMemo(md);
  const have = PARTS.flatMap((p) => m[p.id].map((x) => plain(x.text)));
  return lines.filter((l) => { const t = plain(l.text); return !have.some((h) => h === t || (t.length > 9 && h.includes(t))); });
}
/** Puts them on the page until it's full, private unless they've opened it up. `left` is how many there was no room for. */
export function addBrought(md: string, lines: Brought[]): { memory: string; left: number } {
  const m: Memory = readMemo(md);
  let left = 0;
  for (const l of newOnes(md, lines)) {
    const memo: Memo = { text: l.text, quiet: !l.open };
    // "Just between us" can't hold anything public, so that goes with the campfire notes.
    const part: Part = l.open && l.part === "us" ? "fire" : l.part;
    m[part].push(memo);
    if (writeMemo(m).length > MOST_MEMORY - 40) { m[part].pop(); left += 1; }
  }
  return { memory: writeMemo(m), left };
}
