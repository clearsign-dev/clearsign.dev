import { product } from "../brand";
import Link from "next/link";
import { pageMetadata } from "../site-metadata";

export const metadata = pageMetadata(
  "privacy/",
  "Privacy | " + product,
  "What stays on your device when you review a Safe transaction, what the website host receives and what to keep private.",
);

export default function Privacy() {
  return <main className="reading">
    <Link href="/">← {product}</Link>
    <h1>Privacy</h1>
    <h2>What stays in the browser</h2>
    <p>The reviewer reads the files or text you provide in this tab. It runs a local WebAssembly module. {product} does not send transaction data to a server, connect to a wallet, use analytics or save your inputs to browser storage. Clear removes the current inputs and results from the interface. It cannot guarantee memory erasure.</p>
    <p>If you save a report, it contains the transaction details, findings and the outcome of any manual hash comparison. It omits the text entered in the hash field. Keep the file private.</p>
    <h2>What stays on a phone</h2>
    <p>The iOS and Android test builds run the Rust reviewer on your phone. You can try the examples without an account. The app reads clipboard text when you choose Paste. Your operating system may sync that clipboard to other devices. The document picker can fetch files from cloud storage and creates a local cache copy. The app tries to delete that copy after reading. Interruptions or errors may leave it on the device. Clear removes the current inputs and results from that screen.</p>
    <p>The app does not send your review inputs to us, run advertising or analytics, or collect wallet credentials. Device backups, crash reporting, keyboards and file providers have their own privacy settings. Choose a local file and use sample data.</p>
    <h2>What goes online</h2>
    <p>GitHub Pages serves the page, scripts, images, animation, fonts and reviewer. The host can receive ordinary web request data including your IP address. See <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub’s privacy statement</a>. External links take you to other sites.</p>
    <h2>What to keep private</h2>
    <p>Use public or synthetic records. The website, browser, extensions and computer can affect what you see. Never enter a private key, recovery phrase or confidential list. Exported reports contain transaction details and stay in your downloads until you remove them.</p>
    <p>For privacy questions, use <a href="https://github.com/clearsign-dev/clearsign/issues">GitHub Issues</a> without personal details. Issues are public. Report security concerns through <a href="https://github.com/clearsign-dev/clearsign/security/advisories/new">private reporting</a>.</p>
  </main>;
}
