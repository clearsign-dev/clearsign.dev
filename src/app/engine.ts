export type Mode = "list" | "pair" | "single";
export type Review = {
  ok: boolean;
  apiVersion: number;
  severity: string;
  hash: string;
  domain: string;
  hashConfirmed: boolean;
  chainBound: boolean;
  findings?: {code: string; severity: string; message: string}[];
  sections?: {title: string; fields: [string,string][]}[];
};
export type Report = {
  candidate: Review;
  reference?: Review;
  changes?: {field:string;before:string;after:string}[];
  payments?: {token:string;recipient:string;amount:string}[];
  chainId?: string;
};
export type Input = { mode: Mode; left: string; right: string; chain: string; version: string };

type Engine = {
  memory: WebAssembly.Memory;
  cs_alloc(n:number): number;
  cs_free(ptr:number, n:number): void;
  cs_review(a:number, b:number, chain:bigint, domain:number): number;
  cs_compare(a:number, b:number, c:number, d:number, chain:bigint, domain:number): number;
  cs_payments(a:number, b:number, c:number, d:number): number;
};

export const limit = (plan:boolean) => plan ? 32768 : 1048576;
export const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
let modulePromise: Promise<WebAssembly.Module> | undefined;
async function load() {
  if (!modulePromise) {
    modulePromise = fetch(base + "/reviewer.wasm", { credentials: "omit", redirect: "error" })
      .then(async r => {
        if (!r.ok) throw Error();
        const bytes = await r.arrayBuffer();
        // A cache can serve an older, valid engine alongside newer UI code.
        // Never run it. The page and browser themselves must still be trusted.
        const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
        const sha = Array.from(digest, b => b.toString(16).padStart(2,"0")).join("");
        if (sha !== process.env.NEXT_PUBLIC_REVIEWER_SHA256) throw Error();
        return WebAssembly.compile(bytes);
      }).catch(() => {
        modulePromise = undefined;
        throw Error("The local reviewer could not load or be verified. Reload the page over HTTPS or localhost.");
      });
  }
  return modulePromise;
}

function validChain(value:unknown): value is string {
  return typeof value === "string" && /^[1-9][0-9]{0,19}$/.test(value)
    && BigInt(value) <= BigInt("18446744073709551615");
}

export async function review({mode,left,right,chain,version}:Input):Promise<Report> {
  if (mode !== "single" && mode !== "pair" && mode !== "list") throw Error("Choose a supported review mode.");
  if (!right.trim() || (mode !== "single" && !left.trim())) throw Error("Add the required JSON files or paste their contents.");
  if (mode !== "list" && !validChain(chain)) {
    throw Error("Enter a positive chain ID within the 64-bit range.");
  }
  const id = mode === "list" ? BigInt(0) : BigInt(chain);
  // Validate the source value before Number or Wasm can coerce it to another domain.
  if (mode !== "list" && version !== "0" && version !== "1" && version !== "3") {
    throw Error("Choose a supported Safe domain.");
  }
  const domain = mode === "list" ? 0 : Number(version);
  const compiled = await load();
  const engine = new WebAssembly.Instance(compiled).exports as unknown as Engine;
  const buffers: [number,number][] = [];
  function input(text:string, plan=false):[number,number] {
    if (/[\uD800-\uDFFF]/u.test(text)) throw Error("Use valid Unicode text.");
    const bytes = new TextEncoder().encode(text);
    if (bytes.length > limit(plan)) throw Error(plan ? "The list exceeds 32 KiB." : "The transaction exceeds 1 MiB.");
    const ptr = engine.cs_alloc(bytes.length);
    if (!ptr) throw Error("Out of memory.");
    const pair: [number,number] = [ptr,bytes.length];
    buffers.push(pair);
    new Uint8Array(engine.memory.buffer,ptr,bytes.length).set(bytes);
    return pair;
  }
  try {
    // Never parse and re-serialize the input. Duplicate keys and large integers
    // must reach the Rust reader exactly as supplied.
    const record = input(right);
    const ptr = mode === "single" ? engine.cs_review(...record,id,domain)
      : mode === "list" ? engine.cs_payments(...input(left,true),...record)
      : engine.cs_compare(...input(left),...record,id,domain);
    if (!ptr) throw Error("The reviewer returned no result.");
    const len = new DataView(engine.memory.buffer,ptr,4).getUint32(0,true);
    buffers.push([ptr,len+4]);
    const data = new Uint8Array(engine.memory.buffer,ptr+4,len);
    const reply = new TextDecoder("utf-8",{fatal:true}).decode(data);
    // Rust emits a u64 at the start of its compact PaymentReport. Quote only
    // this field in the verified engine's reply before JSON.parse can round it.
    // A changed layout that leaves a number behind fails validChain below.
    const result = JSON.parse(mode === "list"
      ? reply.replace(/^(\{"apiVersion":1,"ok":true,"chainId":)([0-9]{1,20})(?=,)/, '$1"$2"')
      : reply);
    if (result?.apiVersion !== 1 || result.ok !== true) throw Error(result?.message || "Review refused.");
    const report:Report = mode === "single" ? {candidate:result} : result;
    const valid = (r?:Review) => r?.apiVersion === 1 && r.ok === true && /^0x[0-9a-f]{64}$/.test(r.hash)
      && ["clear","warning","critical","blind"].includes(r.severity);
    if (!valid(report.candidate) || (mode === "pair" && !valid(report.reference))
      || (mode !== "single" && !Array.isArray(report.changes))
      || (mode === "list" && !report.payments?.length)) throw Error("Incomplete review. Stop here.");
    if (mode === "list" && !validChain(report.chainId)) {
      throw Error("The chain ID could not be read exactly. Stop here.");
    }
    return report;
  } finally {
    for (const buffer of buffers) engine.cs_free(...buffer);
  }
}
