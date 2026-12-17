"use client";

import { useEffect, useRef, useState } from "react";
import { base } from "./engine";

// The illustration has no access to review state. The still is visible before
// hydration, if playback fails and whenever the user prefers less motion.
export default function Instrument() {
  const root = useRef<HTMLDivElement>(null);
  const reel = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const paused = useRef(false);
  const playNow = useRef<() => void>(() => {});

  useEffect(() => {
    const el = reel.current!;
    const panel = root.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (navigator as Navigator & {connection?: EventTarget & {saveData?: boolean}}).connection;
    let fallback = false;
    let visible = false;
    let manual = false;
    let live = true;
    function update() {
      const automatic = !reduced.matches && !connection?.saveData;
      if (!visible || document.hidden || paused.current || (!manual && !automatic)) {
        el.pause();
        return;
      }
      if (!el.hasAttribute("src")) {
        // Pick once. Resizing an open review must not start a second download.
        const dpr = Math.min(window.devicePixelRatio || 1, 3);
        const pixels = panel.clientWidth * dpr;
        const small = connection?.saveData || pixels <= 740 || (dpr < 2.5 && panel.clientWidth <= 500);
        const size = fallback ? "" : small ? "-704" : pixels > 1536 && panel.clientWidth > 700 ? "-2304" : "";
        el.src = base + "/images/registration" + size + ".mp4";
      }
      void el.play().catch((error: DOMException) => {
        if (live && error.name === "NotSupportedError" && !el.src.endsWith("registration-2304.mp4")) setPlaying(false);
      });
    }
    function missing() {
      if (!el.hasAttribute("src")) return;
      delete el.dataset.ready;
      setPlaying(false);
      if (!fallback && el.src.endsWith("registration-2304.mp4")) {
        fallback = true;
        el.removeAttribute("src");
        update();
      } else {
        setFailed(true);
      }
    }
    function preference() {
      manual = false;
      update();
    }
    playNow.current = () => {
      manual = true;
      update();
    };
    const observer = new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      update();
    }, {threshold: 0});
    el.addEventListener("error", missing);
    observer.observe(panel);
    reduced.addEventListener("change", preference);
    connection?.addEventListener?.("change", preference);
    document.addEventListener("visibilitychange", update);
    return () => {
      live = false;
      observer.disconnect();
      el.removeEventListener("error", missing);
      reduced.removeEventListener("change", preference);
      connection?.removeEventListener?.("change", preference);
      document.removeEventListener("visibilitychange", update);
      el.pause();
    };
  }, []);

  return <div className="instrument" ref={root}>
    <div className="optic" aria-hidden="true">
      <picture>
        {/* A static export has no image server. Ship each size once and let the browser pick. */}
        <source type="image/webp"
          srcSet={[704, 1408, 2304, 3840].map(size =>
            base + "/images/registration" + (size === 1408 ? "" : "-" + size) + ".webp " + size + "w"
          ).join(", ")}
          sizes="(max-width: 710px) min(98vw, 540px), (min-width: 1840px) min(51vw, 1700px), min(54vw, 890px)" />
        <img src={base + "/images/registration.webp"} alt="" width={1408} height={1144} fetchPriority="high" />
      </picture>
      <video muted playsInline loop preload="none" ref={reel} tabIndex={-1}
        onPlaying={event => {
          event.currentTarget.dataset.ready = "true";
          setPlaying(true);
        }}
        onPause={() => setPlaying(false)}
        hidden={failed}/>
    </div>
    {!failed && <button type="button" className="motion" aria-label={playing ? "Pause animation" : "Play animation"}
      onClick={() => {
        paused.current = playing;
        if (playing) reel.current?.pause();
        else playNow.current();
      }}>
      <svg width="16" height="16" fill="currentColor" viewBox="0 0 16 16" aria-hidden="true">
        <path d={playing ? "M4 3h2.5v10H4zm5.5 0H12v10H9.5z" : "M4 2l10 6-10 6Z"}/>
      </svg>
    </button>}
  </div>;
}
