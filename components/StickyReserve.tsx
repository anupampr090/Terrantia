"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

/** Phones only (md:hidden). Shows once the hero has scrolled away, hides over the CTA band and footer. */
export default function StickyReserve() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const blockers = ["#top", "#request", "footer"].map((s) => document.querySelector(s)).filter(Boolean) as Element[];
    const visible = new Set<Element>();
    // No scroll handler: the observer only fires when one of the three enters or leaves the screen.
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visible.add(e.target);
        else visible.delete(e.target);
      }
      setShow(visible.size === 0);
    });
    blockers.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div
      aria-hidden={!show}
      className={`fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-canvas px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 transition-[transform,visibility] duration-300 ease-out motion-reduce:transition-none md:hidden ${
        show ? "visible translate-y-0" : "invisible translate-y-full"
      }`}
    >
      <Link href="/book" tabIndex={show ? 0 : -1} className="btn btn-primary w-full !text-on-accent">Request your stay</Link>
    </div>
  );
}
