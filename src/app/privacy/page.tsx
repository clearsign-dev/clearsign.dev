import Link from "next/link";

export const metadata = {title: "Privacy | ClearSign"};

export default function Privacy() {
  return <main className="reading">
    <Link href="/">← ClearSign</Link>
    <h1>Privacy</h1>
    <h2>What stays in the browser</h2>
    <p>The reviewer reads the files or text you provide in this tab. It runs a local WebAssembly module. ClearSign does not send transaction data to a server, connect to a wallet, use analytics or save your inputs to browser storage. Clear removes the current inputs and results from the interface. It cannot guarantee memory erasure.</p>
    <h2>What goes online</h2>
    <p>GitHub Pages serves the page, scripts, images, fonts and reviewer. The host can receive ordinary web request data including your IP address. See <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub’s privacy statement</a>. External links take you to other sites.</p>
    <h2>What to keep private</h2>
    <p>Use public or synthetic records. The website, browser, extensions and computer can affect what you see. Never enter a private key, recovery phrase or confidential list. Exported reports contain transaction details and stay in your downloads until you remove them.</p>
    <p>GitHub issues are public. Report security concerns through <a href="https://github.com/clearsign-dev/clearsign/security/advisories/new">private reporting</a>.</p>
  </main>;
}
