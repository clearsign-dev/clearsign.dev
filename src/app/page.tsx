"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import Reviewer from "./reviewer";
import { base } from "./engine";

const repo = "https://github.com/clearsign-dev/clearsign";
const docs = repo + "/blob/9e2705a9153bd0071b748d71c71fc9ceded49b28/docs/";
const pilot = repo + "/issues/new?template=pilot-interest.yml";

function Arrow({out=false}:{out?:boolean}) {
  return <svg aria-hidden="true" className={out ? "out" : ""} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>;
}

function Logo() {
  return <a className="logo" href="#top"><Image alt="" src={base + "/images/clearsign.svg"} width={42} height={42}/>ClearSign</a>;
}

function GitHub() {
  return <a className="github" href={repo} aria-label="View ClearSign on GitHub"><svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" aria-hidden="true"><path d="M12 .5a11.8 11.8 0 0 0-3.73 23c.59.11.8-.25.8-.57v-2.2c-3.3.72-4-1.39-4-1.39-.53-1.38-1.32-1.75-1.32-1.75-1.08-.73.08-.72.08-.72 1.19.09 1.82 1.22 1.82 1.22 1.07 1.82 2.8 1.3 3.49 1 .1-.77.41-1.3.75-1.59-2.63-.3-5.39-1.31-5.39-5.84 0-1.29.46-2.34 1.22-3.17-.12-.3-.53-1.5.12-3.13 0 0 .99-.31 3.25 1.21a11.4 11.4 0 0 1 5.92 0c2.25-1.52 3.24-1.21 3.24-1.21.66 1.63.24 2.83.12 3.13a4.56 4.56 0 0 1 1.22 3.17c0 4.54-2.77 5.54-5.41 5.83.43.37.81 1.09.81 2.2v3.24c0 .32.21.69.81.57A11.8 11.8 0 0 0 12 .5Z"/></svg>GitHub</a>;
}

export default function Home() {
  const demo = useRef<(() => void) | null>(null);
  return <div id="top">
    <header><div className="wrap bar">
      <Logo/>
      <nav aria-label="Main"><a href="#method">How it works</a><a href="#evidence">Evidence</a><a href="#developers">Developers</a></nav>
      <div className="tools"><GitHub/><a className="button compact" href="#review">Open reviewer <Arrow/></a></div>
    </div></header>
    <main>
      <div className="stage"><section className="wrap hero">
        <div className="intro">
          <div className="label"><i/> Safe transaction review</div>
          <h1>Catch changes<br/>before you sign<span>.</span></h1>
          <p>Compare a Safe transaction with your payment list. See exactly which addresses and amounts changed, right in your browser.</p>
          <div className="actions">
            <a href="#review" className="button primary" onClick={event=>{
              if (demo.current) {
                event.preventDefault();
                document.getElementById("review")?.scrollIntoView();
                demo.current();
              }
            }}>Try an example <Arrow/></a>
            <a className="button" href={repo+"/releases"}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/></svg>Downloads</a>
          </div>
        </div>
        <div className="optic" aria-hidden="true"><Image alt="" width={1536} height={1024} src={base + "/images/aperture.webp"} preload/></div>
      </section></div>
      <div className="wrap assurances">
        <div><svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="14" rx="2"/><path d="M8 22h8m-4 0v-4M9 11l2 2 4-4"/></svg>Runs on your device</div>
        <div><svg viewBox="0 0 24 24"><path d="M7 10V7a5 5 0 1 1 10 0v3M12 14v3"/><rect x="4" y="10" width="16" height="12" rx="2"/></svg>No keys or wallet connection</div>
        <div><svg viewBox="0 0 24 24"><path d="m7 6-6 6 6 6m10-12 6 6-6 6M14 3l-4 18"/></svg>Open-source Rust engine</div>
      </div>
      <section id="review" className="wrap section">
        <div className="label"><i/>Interactive preview</div>
        <div className="heading"><h2>Review a transaction</h2><a className="text" href={docs+"17-payment-review.md"}>File format <Arrow out/></a></div>
        <Reviewer demo={demo}/>
      </section>
      <section className="wrap section" id="method">
        <div className="label"><i/>How it works</div>
        <h2>From payment list to signing hash</h2>
        <div className="steps">
          <div><b>01</b><h3>Start with a second source</h3><p>Ask the person who prepared the payout for the intended list over a separate channel. A list copied from the transaction can repeat the same mistake.</p></div>
          <div><b>02</b><h3>Check each transfer</h3><p>Compare the Safe, nonce, executor, token addresses, recipients and raw amounts in order. A changed address matters even when the total stays the same.</p></div>
          <div><b>03</b><h3>Compare the full hash</h3><p>Use an independent display. Stop on a mismatch, a blind spot or an unresolved warning. A match alone cannot prove how a contract will execute.</p></div>
        </div>
      </section>
      <section className="wrap section" id="evidence">
        <div className="label"><i/>Evidence</div>
        <h2>What the numbers mean</h2>
        <div className="steps stats">
          <div><strong>10,851</strong><p>Safe transaction hashes matched the service across all 10,851 records in the October 2026 benchmark.</p></div>
          <div><strong>27</strong><p>Networks represented in that sample. The payment demo uses one Ethereum mainnet transaction.</p></div>
          <div><strong>84.8%</strong><p>Of those historical Safe reviews returned BLIND. A hash match can coexist with unknown contract behaviour.</p></div>
        </div>
        <p className="study">In a separate payment test, ClearSign found the exact differences in 8,756 variations of one four-payment batch. All 8,758 matching controls agreed. It refused 50 unsupported cases. These tests measure field comparisons, not the share of hacks prevented.</p>
        <div className="papers">
          <a className="text" href={docs+"18-payment-benchmark.md"}>Payment comparison tests <Arrow out/></a>
          <a className="text" href={docs+"11-benchmarks.md"}>Historical benchmark <Arrow out/></a>
        </div>
      </section>
      <section className="wrap section closing" id="developers">
        <div><div className="label"><i/>Developers</div>
          <h2>Build with ClearSign</h2>
          <p>Run the example locally or integrate the review engine. Desktop downloads are unsigned evaluation builds. Keep real keys and funds out of the pilot.</p>
          <a className="button primary" href={pilot}>Join the pilot <Arrow out/></a>
        </div>
        <div className="resources">
          <a href={docs+"17-payment-review.md"}>Payment examples <Arrow out/></a>
          <a href={docs+"16-embedding.md"}>Embedding guide <Arrow out/></a>
          <a href={docs+"10-what-is-supported.md"}>Supported formats <Arrow out/></a>
          <a href={docs+"03-verification-status.md"}>Verification status <Arrow out/></a>
          <a href={repo+"/releases"}>Desktop downloads <Arrow out/></a>
        </div>
      </section>
    </main>
    <footer className="wrap"><Logo/><Link href="/privacy/">Privacy</Link><a href={repo+"/issues"}>Support</a><a href={repo+"/security/advisories/new"}>Report a vulnerability</a><GitHub/></footer>
  </div>;
}
