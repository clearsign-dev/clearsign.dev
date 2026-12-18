import Link from "next/link";
import { product } from "../brand";
import { pageMetadata } from "../site-metadata";
import styles from "./demo.module.css";
import Player from "./player";

export const metadata = pageMetadata(
  "demo/",
  "Would you sign? | " + product,
  "Watch a four-payment example. One address changes, the amounts stay the same and the reviewer tells you to stop.",
);

const media = (process.env.NEXT_PUBLIC_BASE_PATH ?? "") + "/videos/";

export default function Demo() {
  return <>
    <header>
      <div className="wrap bar">
        <Link className="logo" href="/" prefetch={false}>
          <svg viewBox="0 0 40 40" width="36" height="36" fill="none" aria-hidden="true">
            <path d="M1 5H39L33 11H1ZM14 14H21V32L14 39Z" fill="currentColor"/>
            <path d="M24 14H31V24L24 31Z" fill="var(--blue)"/>
          </svg>
          {product}
        </Link>
        <Link className="button compact" href="/#review" prefetch={false}>Try the example</Link>
      </div>
    </header>
    <main className={"wrap " + styles.demo}>
      <div className={styles.intro}>
        <div className="label">Public example · 33.5 seconds</div>
        <h1>Would you sign<span>?</span></h1>
        <p>Four payments, one changed address. See what happens when you compare a team’s list with a proposal from Safe, a shared crypto wallet.</p>
      </div>
      <Player media={media}/>
      <section className={styles.notes} aria-label="About this comparison">
        <p>We rebuilt a list from a public proposal, then changed one digit in a copy of the proposal. No money moved.</p>
        <p><strong>BLIND means stop.</strong> Even when all four rows match, Taldoko cannot verify how the payment code will behave. Use public examples only.</p>
        <details>
          <summary>Read the transcript</summary>
          <p>Four payments. Same amounts. Would you sign? In Taldoko, choose Changed recipient. We copied four public payments and changed one address.</p>
          <p>Payment one. Six became seven. Stop here. Check the full address against a list you got separately from finance.</p>
          <p>Now try the original. All four match. The warning stays. Blind means we can’t tell what the contract will do.</p>
          <p>Try the example in Taldoko. No wallet needed.</p>
          <p>English narration uses a synthetic voice with original music.</p>
        </details>
        <div className={styles.files}>
          <span>Save the film</span>
          <a download href={media+"Taldoko-Wide-Captioned.mp4"}>Landscape</a>
          <a download href={media+"Taldoko-Phone-Captioned.mp4"}>Portrait</a>
        </div>
      </section>
    </main>
  </>;
}
