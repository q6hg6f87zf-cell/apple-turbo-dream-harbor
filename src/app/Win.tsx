import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { Icon } from "./bits";

/** An app window. It grows out of the icon you tapped, fills the screen, and shrinks back into it when you leave. */
export type Come = "icon" | "side" | "none";
export type Go = "" | "icon" | "side";
type Props = {
  app: string;
  title: string;
  /** The icon's picture and where it sits, for the way in and out. */
  icon?: string;
  spot?(): DOMRect | null;
  come: Come;
  leave: Go;
  sky?: string;
  /** Lets what's behind show through: Tyrone stands over his own chat. */
  clear?: boolean;
  /** The app draws its own bar, because its pages have names of their own. */
  own?: boolean;
  onHome(): void;
  onBack?: () => void;
  onHelp?: () => void;
  /** Ran its way in (false) or out (true). */
  onDone(gone: boolean): void;
  extra?: ReactNode;
  children: ReactNode;
};
const EASE = "cubic-bezier(.22,.9,.24,1)";
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;

type BarProps = Pick<Props, "app" | "title" | "onHome" | "onBack" | "onHelp" | "extra"> & {
  /** One page further in: the way out goes back to the page before, and not all the way Home. */
  up?(): void;
  /** Nothing behind it and no name showing. What's under it says where they are. */
  quiet?: boolean;
};
/** The strip along the top: the way out, where they are, and the way to ask about it. */
export function Bar({ app, title, onHome, onBack, onHelp, extra, up, quiet }: BarProps) {
  const head = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { head.current?.focus({ preventScroll: true }); }, []);
  // A long name on a small phone, or with the phone's text turned up: Home drops to its little house, then the name gets smaller.
  // It's cut short only if it still won't go, and it never runs under a button.
  useLayoutEffect(() => {
    const h = head.current;
    const bar = h?.parentElement;
    if (!h || !bar) return;
    // Measured to the hair: a browser rounds scrollWidth, and half a dot too wide is enough to lose the last two letters.
    const words = document.createRange();
    const over = () => { words.selectNodeContents(h); return words.getBoundingClientRect().width > h.getBoundingClientRect().width + 0.02; };
    const fit = () => {
      bar.classList.remove("tight");
      h.style.fontSize = "";
      if (quiet || !over()) return; // Nobody's reading it yet, so there's nothing to make room for.
      bar.classList.add("tight");
      const full = parseFloat(getComputedStyle(h).fontSize);
      for (let k = 0.97; over() && k > 0.6; k -= 0.03) h.style.fontSize = `${full * k}px`;
    };
    fit();
    const look = new ResizeObserver(fit);
    look.observe(bar);
    look.observe(h); // Turning the phone's text up changes this and not the bar.
    void document.fonts?.ready.then(() => h.isConnected && fit());
    return () => look.disconnect();
  }, [title, quiet, Boolean(onBack), Boolean(onHelp)]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <header className={`bar${quiet ? " hqbare" : ""}`}>
      {up ? <button className="back" onClick={up} aria-label="Back one page"><Icon d="M15 5l-7 7 7 7" /><span>Back</span></button> : <button className="back" onClick={onHome} aria-label="Back to Home"><Icon d="M4 11.5L12 4.5l8 7M6.5 10v9h11v-9" /><span>Home</span></button>}
      <h2 id={`w-${app}`} ref={head} tabIndex={-1} translate={title.startsWith("@") ? "no" : undefined}>{title}</h2>
      <span className="extra">{extra}{onBack && !up && <button aria-label="Back one page" onClick={onBack}><Icon d="M15 5l-7 7 7 7" /></button>}{onHelp && <button aria-label="How this page works" onClick={onHelp}><Icon d="M8.5 9a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1.1-1.5 2.3M12 18.5v.1" /></button>}</span>
    </header>
  );
}
export function Win({ app, title, icon, spot, come, leave, sky, clear, own, onHome, onBack, onHelp, onDone, extra, children }: Props) {
  const el = useRef<HTMLElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  const where = useRef(spot);
  where.current = spot;

  const run = (out: boolean, how: Come | Go) => {
    const w = el.current;
    const end = () => done.current(out);
    if (!w) return end();
    if (how === "none" || !how || calm()) return end();
    let a: Animation;
    if (how === "side") a = w.animate([{ transform: "translateX(100%)" }, { transform: "none" }], { duration: 340, easing: EASE, direction: out ? "reverse" : "normal" });
    else {
      const r = where.current?.();
      const [W, H] = [innerWidth, innerHeight];
      if (!r || clear) a = w.animate([{ opacity: 0, transform: clear ? "none" : "translateY(24px) scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 240, easing: EASE, direction: out ? "reverse" : "normal" });
      else {
        const m = Math.min(W, H);
        const small = { transform: `translate(${r.left + r.width / 2 - W / 2}px,${r.top + r.height / 2 - H / 2}px) scale(${r.width / m})`, clipPath: `inset(${(H - m) / 2}px ${(W - m) / 2}px round ${m * 0.29}px)` };
        const full = { transform: "none", clipPath: "inset(0px 0px round 0px)" };
        const o: KeyframeAnimationOptions = { duration: out ? 340 : 460, easing: EASE };
        a = w.animate(out ? [full, small] : [small, full], o);
        cover.current?.animate(out ? [{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0, offset: 0.45 }, { opacity: 0 }], o);
      }
    }
    if (out) a.effect?.updateTiming({ fill: "both" });
    a.onfinish = end;
    // A tab that's hidden mid-way never finishes its animations.
    setTimeout(() => a.playState !== "finished" && a.finish(), 700);
  };
  useLayoutEffect(() => {
    run(false, come);
    // Once, on the way in.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (leave) run(true, leave);
  }, [leave]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section ref={el} className={`win${clear ? " clear" : ""}`} data-app={app} data-sky={sky || undefined} aria-labelledby={`w-${app}`} inert={Boolean(leave)}>
      {!own && <Bar {...{ app, title, onHome, onBack, onHelp, extra }} />}
      {children}
      {icon && !clear && <div ref={cover} className="cover" aria-hidden="true"><img src={icon} alt="" /></div>}
    </section>
  );
}
/** The part of an app that scrolls. */
export const Page = ({ children, foot, className = "" }: { children: ReactNode; foot?: ReactNode; className?: string }) => <><div className={`page-in ${className}`}><div className="col">{children}</div></div>{foot}</>;
