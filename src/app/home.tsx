"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { docs, pilot, product, repo } from "./brand";
import { scenarios, type Scenario } from "./examples";
import Instrument from "./instrument";
import Reviewer from "./reviewer";

function Arrow({out=false}:{out?:boolean}) {
  return <svg aria-hidden="true" className={out ? "out" : ""} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>;
}

function Logo() {
  return <a className="logo" href="#top">
    <svg viewBox="0 0 40 40" width="36" height="36" fill="none" aria-hidden="true">
      <path d="M32.5 10.5A15.5 15.5 0 1 0 32.5 29.5" stroke="currentColor" strokeWidth="5.5"/>
    <path d="M26 14.6a8 8 0 1 0 0 10.8M29 20h10" stroke="var(--blue)" strokeWidth="4.8"/>
    </svg>{product}
  </a>;
}

function GitHub() {
  return <a className="github" href={repo} aria-label={"View " + product + " on GitHub"}><svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" aria-hidden="true"><path d="M12 .5a11.8 11.8 0 0 0-3.73 23c.59.11.8-.25.8-.57v-2.2c-3.3.72-4-1.39-4-1.39-.53-1.38-1.32-1.75-1.32-1.75-1.08-.73.08-.72.08-.72 1.19.09 1.82 1.22 1.82 1.22 1.07 1.82 2.8 1.3 3.49 1 .1-.77.41-1.3.75-1.59-2.63-.3-5.39-1.31-5.39-5.84 0-1.29.46-2.34 1.22-3.17-.12-.3-.53-1.5.12-3.13 0 0 .99-.31 3.25 1.21a11.4 11.4 0 0 1 5.92 0c2.25-1.52 3.24-1.21 3.24-1.21.66 1.63.24 2.83.12 3.13a4.56 4.56 0 0 1 1.22 3.17c0 4.54-2.77 5.54-5.41 5.83.43.37.81 1.09.81 2.2v3.24c0 .32.21.69.81.57A11.8 11.8 0 0 0 12 .5Z"/></svg>GitHub</a>;
}

type LoadExample = (example: Scenario) => void;

function Navigation() {
  const [menu, setMenu] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!menu) return;
    // Keyboard users enter the disclosure at its first real destination.
    if (trigger.current === document.activeElement) {
      header.current?.querySelector<HTMLAnchorElement>("nav a")?.focus();
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenu(false);
        trigger.current?.focus();
      }
    }
    function outside(event: Event) {
      if (!header.current?.contains(event.target as Node)) setMenu(false);
    }
    document.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [menu]);

  return <header ref={header} onClick={event => {
    if ((event.target as Element).closest("a")) setMenu(false);
  }}>
    <div className="wrap bar">
      <Logo/>
      <nav aria-label="Main" id="main-nav" data-open={menu}>
        <a href="#method">How it works</a>
        <a href="#evidence">Benchmarks</a>
        <a href="#developers">Developers</a>
        <GitHub/>
      </nav>
      <div className="tools"><GitHub/><a className="button compact" href="#review">Open reviewer <Arrow/></a></div>
      <button className="menu-toggle" ref={trigger} type="button" aria-controls="main-nav"
        aria-label={menu ? "Close menu" : "Open menu"} aria-expanded={menu}
        onClick={() => setMenu(!menu)}><span/><span/></button>
    </div>
  </header>;
}

function Example({load,ready}:{load:LoadExample;ready:boolean}) {
  const [selected, setSelected] = useState<Scenario>("recipient");
  const active = scenarios[selected];
  function value(text: string) {
    return <code>{text.slice(0,-4)}<span className="address-tail">{text.slice(-4,-1)}<mark>{text.slice(-1)}</mark></span></code>;
  }
  return <section id="method" className="sheet" aria-labelledby="method-title">
    <div className="wrap exhibit">
      <div className="example-title">
        <div className="label"><span>01</span> How it works</div>
        <h2 id="method-title">Two records. <br/>One change.</h2>
        <p>Start with four public payments. Change one field in a copy and run it through the reviewer.</p>
        <div className="switch" role="group" aria-label="Choose a field to change">
          {(Object.keys(scenarios) as Scenario[]).map(key =>
            <button key={key} type="button" disabled={!ready} aria-pressed={key===selected}
              onClick={() => setSelected(key)}>{scenarios[key].name}</button>)}
        </div>
      </div>
      <div className="annotation" aria-live="polite">
        <div className="paper-header"><span>Payment 01 / 04</span><span>ENS · test copy</span></div>
        <div className="values">
          <div><span>Payment list · {active.name.toLowerCase()}</span>{value(active.base)}</div>
          <div><span>Proposed {active.name.toLowerCase()}</span>{value(active.display)}</div>
        </div>
        <div className="explain">
          <span className="connector" key={selected} aria-hidden="true"/>
          <p>{active.reason}</p>
        </div>
        <button type="button" className="text" disabled={!ready} onClick={() => load(selected)}>Run this comparison <Arrow/></button>
      </div>
    </div>
  </section>;
}

// Keep the static form disabled until React can handle its first input.
const subscribe = () => () => {};
const clientReady = () => true;
const staticPage = () => false;

export default function Home() {
  const ready = useSyncExternalStore(subscribe, clientReady, staticPage);
  const demo = useRef<LoadExample | null>(null);
  function showExample(key: Scenario) {
    document.getElementById("review")?.scrollIntoView();
    demo.current?.(key);
  }
  return <div id="top">
    <a className="skip" href="#review">Skip to reviewer</a>
    <Navigation/>
    <main>
      <div className="stage">
        <section className="wrap hero" aria-labelledby="hero-title">
          <div className="intro">
            <div className="label"><i/> Safe transaction review</div>
            <h1 id="hero-title">One digit can<br/>change who<br/>gets paid<span>.</span></h1>
            <p>Check a Safe transaction against your payment list before you sign. Compare recipients, tokens and amounts in your browser.</p>
            <div className="actions">
              <a href="#review" className="button primary" onClick={event => {
                if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && demo.current) {
                  event.preventDefault();
                  showExample("recipient");
                }
              }}>Try an example <Arrow/></a>
              <a className="text" href={repo+"/releases"}>Unsigned builds <Arrow out/></a>
            </div>
          </div>
          <Instrument/>
        </section>
        <div className="wrap stage-base">
          <a href="#method" className="down"><Arrow/> Explore the comparison</a>
          <span>Runs locally <b>·</b> No wallet connection <b>·</b> Open source</span>
        </div>
      </div>
      <Example load={showExample} ready={ready}/>
      <section id="review" className="wrap section" aria-labelledby="review-title">
        <div className="label"><span>02</span> Developer preview</div>
        <div className="heading"><h2 id="review-title">Review a transaction</h2>
          <a className="text" href={docs+"17-payment-review.md"}>File format <Arrow out/></a></div>
        <p className="instructions">Use public examples only. Get the intended list from a separate source. Compare the full hash on an independent display and stop on any unresolved warning.</p>
        <noscript>Enable JavaScript to run the local comparison, or use the offline command-line reviewer.</noscript>
        <Reviewer demo={demo} ready={ready}/>
      </section>
      <section className="wrap section evidence" id="evidence" aria-labelledby="evidence-title">
        <div className="label"><span>03</span> Benchmarks</div>
        <h2 id="evidence-title">What the tests covered</h2>
        <div className="metrics">
          <div><strong>10,851</strong>
            <h3>Safe records replayed</h3>
            <p>Hashes agreed across 27 networks. Confirmations selected the domain for 8,693 records. The remaining 2,158 relied on the service hash itself.</p>
            <a className="text" href={docs+"11-benchmarks.md"}>Historical sample <Arrow out/></a>
          </div>
          <div><strong>1,773</strong>
            <h3>Records in payment scope</h3>
            <p>The payment checker accepted 1,773 of those records and refused the other 9,078. The test reconstructed the lists from the records.</p>
            <a className="text" href={docs+"18-payment-benchmark.md#historical-coverage-across-27-networks"}>Coverage by network <Arrow out/></a>
          </div>
          <div><strong>8,756</strong>
            <h3>Deliberate changes found</h3>
            <p>The engine identified every change generated from one four-payment example. All 8,758 unchanged controls agreed.</p>
            <a className="text" href={docs+"18-payment-benchmark.md"}>Comparison tests <Arrow out/></a>
          </div>
        </div>
        <div className="limit">
          <span>What a match means</span>
          <p>The decoder marked 84.8% of the historical records <strong>BLIND</strong> because it could not fully interpret them. A matching payment list does not clear that warning. A hash cannot tell you how a contract will behave. The tests cannot estimate how many hacks a review would prevent.</p>
        </div>
      </section>
      <section className="wrap section closing" id="developers">
        <div>
          <div className="label"><span>04</span> Developers</div>
          <h2>Use the engine</h2>
          <p>Test the Rust library or embed it in a review workflow. The desktop downloads are older, unsigned evaluation builds. Use only public examples. The pilot form opens a public GitHub issue. Leave out contact details and transaction data.</p>
          <a className="button primary" href={pilot}>Pilot interest on GitHub <Arrow out/></a>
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
    <footer className="wrap"><Logo/><Link href="/privacy/">Privacy</Link>
      <a href={repo+"/issues"}>Support</a><a href={repo+"/security/advisories/new"}>Report a vulnerability</a><GitHub/>
    </footer>
  </div>;
}
