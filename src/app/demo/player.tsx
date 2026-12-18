"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import styles from "./demo.module.css";

const subscribe = () => () => {};
const clientReady = () => true;
const staticPage = () => false;

export default function Player({media}:{media:string}) {
  const ready = useSyncExternalStore(subscribe, clientReady, staticPage);
  const player = useRef<HTMLVideoElement>(null);
  const [frame, setFrame] = useState<"Phone" | "Wide">();
  const [failed, setFailed] = useState(false);

  function start() {
    const video = player.current;
    if (!video) return;
    // Pick a single file on the first click. Rotation keeps the current time.
    const layout = matchMedia("(max-width: 760px) and (orientation: portrait)").matches ? "Phone" : "Wide";
    video.src = media + "Taldoko-" + layout + "-Captioned.mp4";
    setFrame(layout);
    video.hidden = false;
    video.focus({preventScroll:true});
    video.scrollIntoView({block:"nearest"});
    video.play().catch(() => {
      // A browser may require another gesture on its native controls.
      if (video.error) setFailed(true);
    });
  }

  const poster = <>
    <picture>
      <source media="(max-width: 760px) and (orientation: portrait)" srcSet={media+"Phone.jpg"}/>
      <img src={media+"Wide.jpg"} alt="" width={1920} height={1080}/>
    </picture>
    <span><svg width="17" height="17" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M5 2.8v14.4L17 10z"/>
    </svg>{ready ? "Play film" : "Open film"}</span>
  </>;

  return <div className={styles.player}>
    <div className={styles.frame} data-frame={frame}>
      {!frame && (ready
        ? <button type="button" className={styles.start} onClick={start} aria-label="Play Would you sign? With sound and English captions">{poster}</button>
        : <a className={styles.start} href={media+"Taldoko-Wide-Captioned.mp4"} aria-label="Open Would you sign? With sound and English captions">{poster}</a>
      )}
      <video ref={player} hidden={!frame} controls playsInline preload="none"
        aria-label="Would you sign? English narration and open captions" onError={() => setFailed(true)}>
        <track kind="captions" src={media+"Taldoko.vtt"} srcLang="en" label="English"/>
      </video>
    </div>
    {failed && <p role="status">The film could not play here. Use the download links or read the transcript.</p>}
    <noscript>Open the film above or choose the portrait version below.</noscript>
  </div>;
}
