"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";

type Conn = { saveData?: boolean; effectiveType?: string };

/**
 * Poster always renders. The film mounts once the page has loaded, and only when motion is allowed and the
 * visitor has not asked to save data (or is on a 2G connection). Phones get the lighter 1280px file.
 * It fades in over the poster when it really plays, and stops decoding while the hero is off screen.
 */
export default function HeroVideo() {
  const [src, setSrc] = useState<string | null>(null);
  const [showing, setShowing] = useState(false);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const small = window.matchMedia("(max-width: 767px)");
    const choose = () => {
      const conn = (navigator as Navigator & { connection?: Conn }).connection;
      const frugal = !!conn && (conn.saveData === true || /2g/.test(conn.effectiveType ?? ""));
      setShowing(false);
      if (mq.matches || frugal) setSrc(null);
      else setSrc(small.matches ? "/media/hero/hero-mobile.mp4" : "/media/hero/hero.mp4");
    };
    // The film is megabytes: let the fonts, the poster and the scripts finish first.
    let raf = 0;
    if (document.readyState === "complete") raf = requestAnimationFrame(choose);
    else window.addEventListener("load", choose, { once: true });
    mq.addEventListener("change", choose);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("load", choose);
      mq.removeEventListener("change", choose);
    };
  }, []);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) v.play().catch(() => {}); // refused in low power mode: the poster stays
      else v.pause();
    });
    io.observe(v);
    return () => io.disconnect();
  }, [src]);

  return (
    <>
      <Image src="/media/hero/hero-poster.jpg" alt="" fill preload sizes="100vw" className="object-cover" />
      {src && (
        <video
          ref={video}
          key={src}
          src={src}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${showing ? "opacity-100" : "opacity-0"}`}
          onPlaying={() => setShowing(true)}
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden="true"
        />
      )}
    </>
  );
}
