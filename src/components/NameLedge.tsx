"use client";

import { useReducedMotion } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import EmailCopyLink from "@/components/EmailCopyLink";
import { CursorTag } from "@/components/ui/CursorTag";
import { type LinkTrick, trick } from "@/components/little-guy/page";
import { SittingMe } from "@/components/little-guy/SittingMe";
import { SOCIALS } from "@/content/socials";

const contactLink =
  "cursor-pointer bg-transparent p-0 text-text-light-body transition-colors hover:text-text-light-header dark:text-text-dark-headerDark dark:hover:text-white";

const external: { label: string; href: string; trick: LinkTrick }[] = [
  // The little guy knocks on one and spins the other when he's bored
  { label: "LinkedIn", href: SOCIALS.linkedin, trick: "knock" },
  { label: "X", href: SOCIALS.x, trick: "spin" },
];

// When I start peeking over the line, in ms after mount
const APPEAR = 300;
// The full show (hauling the links out) once a day; after that, the links
// are already out and I just climb up and sit
const INTRO_KEY = "little-guy-intro";
const today = () => new Date().toLocaleDateString("en-CA");

// The links come in with the rest of the page (sliding up with my name),
// except on the day's first visit, when I haul them out myself: then they
// skip that and stay hidden until I do. The server can't know which it is,
// so this runs right after the row, before the first paint, and marks it.
const MARK_HAUL = `(function(){var r=document.currentScript.previousElementSibling;try{if(localStorage.getItem(${JSON.stringify(INTRO_KEY)})!==new Date().toLocaleDateString("en-CA")&&!matchMedia("(prefers-reduced-motion: reduce)").matches)r.setAttribute("data-haul","")}catch(e){}})()`;
// The same before paint on the client, for when we get here without a full
// page load (the script above only runs on one)
const useBeforePaint =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

// My name over a line. I climb up onto it at the right, haul my links out
// from behind the end of the line, then sit down with my legs over the edge.
export const NameLedge = () => {
  const reduceMotion = useReducedMotion();
  const [climbing, setClimbing] = useState(false);
  // Seen the full intro today already
  const [seen, setSeen] = useState(false);
  const seenToday = useRef<boolean | null>(null);
  const rowRef = useRef<HTMLDivElement>(null);

  useBeforePaint(() => {
    // Decided once per mount (effects can run twice in development)
    if (seenToday.current === null) {
      try {
        seenToday.current = localStorage.getItem(INTRO_KEY) === today();
        localStorage.setItem(INTRO_KEY, today());
      } catch {
        seenToday.current = false;
      }
    }
    const haul = !seenToday.current && !reduceMotion;
    rowRef.current?.toggleAttribute("data-haul", haul);
    setSeen(!haul);
  }, [reduceMotion]);

  useEffect(() => {
    if (reduceMotion) return;
    const timer = setTimeout(() => setClimbing(true), APPEAR);
    return () => clearTimeout(timer);
  }, [reduceMotion]);

  const links = [
    <EmailCopyLink key="email" label="Email" className={contactLink} />,
    ...external.map(({ label, href, trick: t }) => (
      <CursorTag key={label} label="open in new tab ↗">
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={contactLink}
          {...trick(t)}
        >
          {label}
        </a>
      </CursorTag>
    )),
  ];

  return (
    <div className="relative flex items-end justify-between gap-4 border-b border-line-light pb-2 dark:border-neutral-800">
      <h1
        className="animate-in text-xl font-bold leading-8 text-text-light-header dark:text-text-dark-header"
        style={{ "--index": 1 } as React.CSSProperties}
      >
        Eric Xie
      </h1>

      {/* Room on the right for me. I move this row myself while I haul it
          out, so React leaves its style alone. */}
      <div
        ref={rowRef}
        className="mr-10 flex animate-in gap-4 pb-0.5 text-sm md:gap-5 md:text-base"
        style={{ "--index": 1 } as React.CSSProperties}
        suppressHydrationWarning
      >
        {links}
      </div>
      <script dangerouslySetInnerHTML={{ __html: MARK_HAUL }} />

      {/* The line is 66 of my 86 units down (about 53px of 69px), so
          that's where my feet go */}
      <div
        className="pointer-events-none absolute bottom-[-16.5px] right-0 z-10 w-8 text-text-light-body transition-opacity duration-300 dark:text-text-dark-headerDark"
        style={{ opacity: climbing || reduceMotion ? 1 : 0 }}
      >
        <SittingMe
          climbing={climbing}
          haul={!seen}
          row={rowRef}
          onRowShown={() => rowRef.current?.setAttribute("data-shown", "")}
        />
      </div>
    </div>
  );
};
