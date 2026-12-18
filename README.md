# Taldoko website

[Open the site](https://clearsign-dev.github.io/clearsign.dev/) · [Review engine](https://github.com/clearsign-dev/taldoko) · [Older unsigned builds](https://github.com/clearsign-dev/taldoko/releases) · [Security reports](SECURITY.md)

**Check who gets paid before you approve a crypto payment.** Taldoko compares the payments your team planned with the instructions in a shared Safe wallet. It highlights a change to the recipient address, amount or token. It cannot move money.

[Try the public example](https://clearsign-dev.github.io/clearsign.dev/#review). Choose **Changed recipient**. In the first payment, the address on the list ends in 6 and the proposed address ends in 7. Choose **Original batch** to see all four rows match. **BLIND** still means stop. The instructions alone cannot tell you what the contract will do.

The comparison runs in your browser using Rust compiled to WebAssembly. You can also compare two records or inspect one. No account, wallet connection or signature is required. The project previously used the name ClearSign. The GitHub Pages address and historical downloads keep their original spelling.

**Developer preview.** Use public test data. The host, browser and computer can alter the result. A match says which fields agree. The reviewer cannot authenticate a payment list, verify deployed code or predict execution. The older desktop downloads are unsigned and predate payment comparison.

[Watch the 33.5-second example](https://clearsign-dev.github.io/clearsign.dev/demo/) with English captions or read the transcript. The video is served from this site. The reviewer does not load it.

[Request a public exercise](https://github.com/clearsign-dev/taldoko/issues/new?template=pilot-interest.yml) for a reply on GitHub. Your username and request will be public. Choose only the exercise. Leave out personal details and payment records. You can run the example above without opening an issue.

## Saved reports

A payment list uses a positive integer for `chainId`. In the downloaded report, `chainId` is a decimal **string**, including on Ethereum (`"1"`). This preserves all 64 bits in browsers. Older reports used a number and were limited to JavaScript’s safe integer range. The browser passes the original list to Rust unchanged.

The browser adds a `userHashCheck` field to downloaded JSON. Its status is `not_entered`, `invalid`, `mismatch` or `match` for the proposed transaction. This is a manual comparison with the text the user entered. The report omits that input. The browser cannot authenticate its source. The engine’s own `hashConfirmed` field describes the hash supplied in the file. A match in either check leaves every finding in force. The report has no signature and cannot serve as approval.

If a file cannot be read, the previous text stays in place and the old report disappears. Edit or replace that field, or explicitly keep its previous contents before reviewing again.

## Local development

Use Node.js 24, npm, Git and rustup. From the repository root, run

```sh
npm ci
node scripts/engine.mjs
npm run dev
```

The engine script fetches [the pinned source](https://github.com/clearsign-dev/taldoko/tree/afc1e928115212e3cd385e93cfd0b77b25d3a211), checks the commit, uses the Rust toolchain and Cargo lockfile in that checkout and checks the WebAssembly exports. The generated module is ignored by Git. For local development use `node scripts/engine.mjs --local /path/to/clearsign`. Only the pinned path is used in CI. Run the engine build before starting Next.js. Rebuild the site whenever you replace the engine.

## Check which reviewer you have

The build [remaps compiler paths](https://doc.rust-lang.org/rustc/remap-source-paths.html), removes symbols, rejects local path remnants and checks the memory and five functions used by the app. The module cannot request host imports. Each build writes a SHA-256 digest to `public/reviewer-sha256.txt`. Run `node --test scripts/wasm-build.test.mjs scripts/review-adapter.test.mjs` after building it. The adapter tests use the compiled module and bundled examples to check domain selection, chain IDs and payment list handling. After export, run `(cd out && shasum -a 256 -c reviewer-sha256.txt)`.

Both GitHub workflows check the module before and after export against the [recorded Ubuntu 24.04 x86-64 checksum](scripts/reviewer-ubuntu-24.04.sha256). This covers the pinned Rust reviewer on that compiler host. To change the pin, review the engine source and rebuild twice on clean hosts with the same toolchain and architecture. Investigate any difference. Include the revised checksum with the reviewed change. CI never updates the pin.

The browser checks the downloaded module against the digest baked into the page before compiling it. This requires HTTPS or a trusted local origin such as `http://127.0.0.1`. A mixed release or stale cache stops review. If this happens, keep the source files, reload and try again. The [deployed checksum](https://clearsign-dev.github.io/clearsign.dev/reviewer-sha256.txt) describes the hosted bytes. Anyone able to replace the page can also replace its embedded digest. Compare against an independently trusted checkout or build record when assurance matters. Compiler hosts can produce different bytes from the same source.

## Page addresses

The Pages deployment supplies `SITE_URL` including the project path. This sets the canonical address and social preview for each page. On a custom domain set it to the final HTTPS site root. Pass the same value to the build and browser check. `BASE_PATH` controls local routes and asset paths.

## Test the static export

```sh
npm audit
BASE_PATH=/clearsign.dev npm run check
mkdir -p build/preview
ln -sfn ../../out build/preview/clearsign.dev
python3 -m http.server 3187 --bind 127.0.0.1 --directory build/preview
```

From a second terminal, run `node scripts/browser-check.mjs` and `node scripts/layout-check.mjs`. Set `CHROME_PATH` for nonstandard Chrome installations. The first check opens four viewport widths, runs the examples, disconnects the browser from the network after the initial review, checks refusals and export, and verifies that editing invalidates the result. The layout check covers 26 viewport sizes from a 280-pixel phone to 3840 × 2160, keyboard navigation, reduced motion and data saving. Both tests use local files and public fixtures. The optional `TEST_BROWSER` setting selects `firefox` or `webkit` when those Playwright engines are installed. GitHub Pages serves the exported files under the base path reported at deployment time.

## Example data

- [Safe nonce 250](https://discuss.ens.domains/t/metagov-transaction-transparency-term-7-index/22401/6) supplies a four-payment public example. The list is reconstructed from the transaction. Try the recipient, amount or token example. Each changes one field in a copy of the proposal and removes its old hash. The original record remains unchanged. No endorsement is implied.
- [Bybit](https://github.com/clearsign-dev/taldoko/tree/afc1e928115212e3cd385e93cfd0b77b25d3a211/signing-core/crates/clearsign-cli/tests/fixtures) uses only the transaction fields and hash of the historical Safe service record.
- [Payment comparison scope](https://github.com/clearsign-dev/taldoko/blob/afc1e928115212e3cd385e93cfd0b77b25d3a211/docs/17-payment-review.md) describes input limits, domain assumptions and refusals.
- [Visual assets and provenance](docs/visual-assets.md) describes the site artwork. The [design archive](docs/research/README.md) preserves the earlier site brief and research.

Use GitHub issues for ordinary problems. Send sensitive findings through the [private advisory form](https://github.com/clearsign-dev/taldoko/security/advisories/new). Never include keys, recovery phrases or confidential payment records.

The source is licensed under MIT OR Apache-2.0. The site serves Geist Sans and Geist Mono locally under the [SIL Open Font License](public/geist-LICENSE.txt).
