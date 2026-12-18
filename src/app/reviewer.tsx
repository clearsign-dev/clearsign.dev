"use client";

import { useEffect, useLayoutEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { limit, review, type Input, type Mode, type Report, type Review } from "./engine";
import { proposal, scenarios, type Scenario } from "./examples";
import safe from "./fixtures/safe.json";
import plan from "./fixtures/plan.json";
import bybit from "./fixtures/bybit.json";

const format = (v: unknown) => JSON.stringify(v,null,2);
const empty: Input = { mode: "list", chain: "1", version: "0", left: "", right: "" };
type Side = "left" | "right";
const modes = {list:"Payment list",pair:"Two Safe records",single:"Single record"};


function RecordDetails({data,label}:{data:Review;label:string}) {
  const domain = data.domain === "v1.1.x" ? "v1.1.x or v1.2.0" : data.domain;
  return <div className="record">
    <div className="flags"><b>{label}</b><code>{domain}</code><strong>{data.severity.toUpperCase()}</strong></div>
    {!data.chainBound && <p className="caution">This domain omits the chain ID. A signature could be replayed on another chain.</p>}
    <div className="digest">Safe transaction hash<code>{data.hash}</code></div>
    <p>{data.hashConfirmed ? "Matches the hash supplied in this file." : "No hash supplied. Calculated using the selected domain."}</p>
    {data.findings?.map((f,i)=><details key={i} open={["critical","blind"].includes(f.severity.toLowerCase())}>
      <summary>{f.severity} · {f.code}</summary><p>{f.message}</p>
    </details>)}
    <details><summary>All decoded fields</summary>
      {data.sections?.map((s,i)=><div key={i}><h4>{s.title}</h4>{s.fields.map(([name,value],n)=>
        <div key={n} className="row"><span>{name}</span><code>{value}</code></div>)}</div>)}
    </details>
  </div>;
}

function Difference({value,other}:{value:string;other:string}) {
  const address = /^0x[0-9a-fA-F]{40}$/;
  const integer = /^[0-9]+$/;
  const comparable = (address.test(value) && address.test(other))
    || (integer.test(value) && integer.test(other) && value.length === other.length);
  if (!comparable) return <code>{value}</code>;
  const digits = Array.from(value,(digit,i)=>digit.toLowerCase()===other[i].toLowerCase() ?
    digit : <mark key={i}>{digit}</mark>);
  if (!address.test(value)) return <code>{digits}</code>;
  return <code>{digits.slice(0,-4)}<span className="address-tail">{digits.slice(-4)}</span></code>;
}

// Only accept a visible row number in the engine's fixed payment field labels.
// Never build a selector, URL or HTML from user-supplied strings.
function PaymentLink({field,count}:{field:string;count:number}) {
  const match = /^Payment ([1-9][0-9]?) · (token|recipient|amount)$/.exec(field);
  if (!match || Number(match[1]) > count) return null;
  const target = "payment-" + match[1];
  return <button className="trace" type="button" aria-controls={target} onClick={() => {
    const rows = document.getElementById("payment-rows");
    const row = document.getElementById(target);
    if (!(rows instanceof HTMLDetailsElement) || !row) return;
    rows.open = true;
    row.focus({preventScroll:true});
    // Center short rows, but keep the payment number visible at high zoom.
    const fits = row.getBoundingClientRect().height + 24 <= window.innerHeight;
    row.scrollIntoView({block:fits ? "center" : "start"});
  }}>Show proposed payment {match[1]} ↓</button>;
}

const comparisonMessage = {
  not_entered: "No independent hash entered.",
  invalid: "Enter the entire 32-byte hash.",
  mismatch: "Hash mismatch. Do not sign. Check the source of both hashes.",
  match: "Hashes match. All findings still apply.",
};

// Expand only the payment fields named by the engine. Keep the complete values
// and every warning below, even when there are no payment differences.
function explanation({changes,payments,candidate,reference}: Report) {
  const blind = [candidate,reference].some(record => record?.severity === "blind");
  if (!changes) return blind ? "Part of this request could not be explained. Stop and ask for a separate review." : null;
  if (!changes.length) return blind
    ? "BLIND means Taldoko cannot confirm what the code will do, even though the fields match."
    : "The fields match. Check every warning and compare the full hash on an independent display.";
  if (changes.length === 1 && payments) {
    const field = /^Payment ([1-9][0-9]?) · (recipient|amount|token)$/.exec(changes[0].field);
    if (field && Number(field[1]) <= payments.length) {
      const part = field[2] === "recipient" ? "a different recipient address"
        : field[2] === "amount" ? "a different amount" : "a different token address";
      return "Payment " + field[1] + " lists " + part + ". Stop and check with the person who approved the list.";
    }
  }
  return "The two records differ. Stop and check the changes against a separate trusted source.";
}

function Results({report,exampleNote,showOriginal}:{report:Report;exampleNote:string;showOriginal?:()=>void}) {
  const start = useRef<HTMLElement>(null);
  useEffect(()=>{
    start.current?.focus({preventScroll:true});
    start.current?.scrollIntoView({block:"start"});
  },[report]);
  const [hash,setHash] = useState("");
  const {changes,candidate,reference,payments} = report;
  const comparison = !hash ? "not_entered" : !/^0x[0-9a-fA-F]{64}$/.test(hash) ? "invalid"
    : hash.toLowerCase() === candidate.hash.toLowerCase() ? "match" : "mismatch";
  const check = useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    if (comparison !== "not_entered") check.current?.scrollIntoView({block:"nearest",behavior:"instant"});
  },[comparison]);
  const qty = changes?.length ?? 0;
  const unresolved = [reference,candidate].some(r=>r && ["critical","blind"].includes(r.severity));
  const stop = unresolved || qty>0 || comparison==="mismatch" || comparison==="invalid";
  const hashMessage = comparison==="match" && stop ?
    "Hashes match. Do not sign. The other findings still apply." : comparisonMessage[comparison];
  const guidance = explanation(report);
  const summary = qty ? qty + (qty===1?" difference found":" differences found") :
    changes ? "No differences in the compared fields" : "Transaction decoded";
  const exportReport = () => {
    // Keep the engine findings intact. Never save text pasted into the hash field.
    const userHashCheck = {
      target: "candidate.hash",
      status: comparison,
      message: hashMessage,
      limitation: "Manual comparison only. Source unverified. This report does not authorize signing.",
    };
    const url = URL.createObjectURL(new Blob([format({...report,userHashCheck})],{type:"application/json"}));
    const link = document.createElement("a");
    link.download = "taldoko-review.json";
    link.href = url;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  };
  return <article className="report" ref={start} tabIndex={-1} aria-labelledby="differences">
    <h3 id="differences" tabIndex={-1}>
      {stop && <span className="stop">Do not sign.</span>}
      <span className="summary">{summary}</span>
    </h3>
    {payments && <p>Chain {String(report.chainId)} · {payments.length} transfer{payments.length===1?"":"s"} · Raw units</p>}
    <p className="caution">Evaluation only. {unresolved ?
      "A critical or blind finding remains." : "A comparison cannot establish approval or contract behaviour."}</p>
    {guidance && <p className="guidance">{guidance}</p>}
    {changes?.map((change,i)=><div key={i} className="delta">
      <b>{change.field}</b>
      {payments && <PaymentLink field={change.field} count={payments.length}/>}
      <div className="row"><span>Expected</span><Difference value={change.before} other={change.after}/></div>
      <div className="row"><span>Proposed</span><Difference value={change.after} other={change.before}/></div>
    </div>)}
    {exampleNote && <div className="example-source">
      <p><strong>Public example.</strong> {exampleNote}</p>
      {showOriginal && <button type="button" className="text" onClick={showOriginal}>Compare with the original batch →</button>}
    </div>}
    {payments && <details id="payment-rows"><summary>All proposed payments ({payments.length})</summary>{payments.map((row,i)=><div className="payment-row" tabIndex={-1} id={"payment-"+(i+1)} key={i}>
      <h4>Payment {i+1}</h4>{Object.entries(row).map(([label,value])=><div className="row" key={label}>
        <span>{label}</span><code>{value}</code></div>)}
      <a href="#differences" className="text" onClick={event => {
        event.preventDefault();
        const heading = document.getElementById("differences");
        heading?.focus({preventScroll:true});
        heading?.scrollIntoView({block:"start",behavior:"instant"});
      }}>Back to summary ↑</a></div>)}</details>}
    <RecordDetails data={candidate} label="Proposed transaction"/>
    {reference && <RecordDetails data={reference} label="Reference transaction"/>}
    <div className="verification" ref={check}>
      <label htmlFor="display-hash">Compare the proposed hash with an independent display</label>
      <p id="hash-format">Enter 0x followed by 64 hex digits.</p>
      <input id="display-hash" type="text" spellCheck={false} value={hash} autoComplete="off" autoCorrect="off" autoCapitalize="none"
        aria-describedby="hash-format hash-status" onChange={e=>setHash(e.target.value)}/>
      <p role="status" id="hash-status" className={hash ? "caution" : ""}>{hashMessage}</p>
    </div>
    <p className="export-note">The report includes this comparison result. It omits the text you enter above.</p>
    <button className="button compact" onClick={exportReport}>Save report as JSON ↓</button>
    <a className="text" href="#review" style={{marginTop:18}}>↑ Back to inputs</a>
  </article>;
}

export default function Reviewer({demo:trigger,ready}:{demo:Ref<(key: Scenario)=>void>;ready:boolean}) {
  const [data,setData] = useState(empty);
  const [note,setNote] = useState("");
  const [confirm,setConfirm] = useState<{sample: Scenario|"original"|"incident"|"pair"} | {mode: Mode}>();
  const choice = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!confirm) return;
    const active = document.activeElement;
    opener.current = active instanceof HTMLElement ? active : null;
    choice.current?.focus();
  }, [confirm]);
  const [report,setReport] = useState<{value:Report; id:number}>();
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const problem = useRef<HTMLDivElement>(null);
  const [fileErrors,setFileErrors] = useState<Partial<Record<Side,string>>>({});
  const rejected = Boolean(fileErrors.left || fileErrors.right);
  useEffect(()=>{
    if (error || fileErrors.left || fileErrors.right) {
      problem.current?.focus({preventScroll:true});
      problem.current?.scrollIntoView({block:"center",behavior:"instant"});
    }
  },[error,fileErrors]);
  const revision = useRef(0);
  const reads = useRef({left:0,right:0});
  const [pending,setPending] = useState({left:false,right:false});
  function resetResult() {
    setConfirm(undefined);
    ++revision.current;
    setReport(undefined);
    setError("");
    setBusy(false);
  }
  function replace(next:Input,caption="") {
    reads.current.left++;
    reads.current.right++;
    setPending({left:false,right:false});
    setFileErrors({});
    resetResult();
    setNote(caption);
    setData(next);
  }
  function edit(patch:Partial<Input>) {
    resetResult();
    setNote("");
    setData(prev=>({...prev,...patch}));
  }
  async function run(input:Input) {
    resetResult();
    const ticket = revision.current;
    setBusy(true);
    try {
      const output = await review(input);
      if (ticket===revision.current) setReport({value:output,id:ticket});
    } catch (e) {
      if (ticket===revision.current) setError(e instanceof Error ? e.message : "Could not complete this review.");
    } finally {
      if (ticket===revision.current) setBusy(false);
    }
  }
  function hasCustomInputs() {
    return !note && (data.left || data.right || pending.left || pending.right);
  }
  function closePrompt(mode?: Mode) {
    if (mode) replace({...empty,mode});
    else setConfirm(undefined);
    opener.current?.focus();
  }
  function changeMode(mode: Mode) {
    if (mode === data.mode) return;
    if (hasCustomInputs()) setConfirm({mode});
    else replace({...empty,mode});
  }
  function example(key:Scenario|"original"|"incident"|"pair", approved=false) {
    if (!approved && hasCustomInputs()) {
      setConfirm({sample:key});
      return;
    }
    const sample:Input = key==="incident" ? {...empty,mode:"single",right:format(bybit)}
      : key==="pair" ? {...empty,mode:"pair",version:"3",left:format(safe),right:format(proposal("recipient"))}
      : {...empty,left:format(plan),right:format(key==="original" ? safe : proposal(key))};
    replace(sample,key==="incident" ? "Bybit Safe, 21 February 2025. Look for DELEGATECALL. This lets other code act with the wallet’s permissions." :
      key==="original" ? "ENS batch 250. We built the list from this same record to demonstrate a match." :
      "Test copy of ENS batch 250. " + scenarios[key==="pair" ? "recipient" : key].note + " The copy omits the original hash. The actual transaction is unchanged.");
    void run(sample);
  }
  useImperativeHandle(trigger,()=>(key: Scenario)=>example(key));
  function acceptCurrent(side:Side) {
    setFileErrors(prev=>prev[side] ? {...prev,[side]:undefined} : prev);
  }
  function text(side:Side,value:string) {
    acceptCurrent(side);
    reads.current[side]++;
    setPending(prev=>({...prev,[side]:false}));
    edit({[side]:value});
  }
  async function loadFile(side:Side,title:string,list:boolean,file:File) {
    // Invalidate the previous review immediately. Keep the old text until
    // the replacement has passed the size and UTF-8 checks.
    resetResult();
    acceptCurrent(side);
    const request=++reads.current[side];
    setPending(prev=>({...prev,[side]:true}));
    try {
      if (file.size===0) throw Error("The file is empty.");
      if (file.size>limit(list)) throw Error(list?"List exceeds 32 KiB.":"Record exceeds 1 MiB.");
      const contents=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer());
      if (!contents.trim()) throw Error("The file is empty.");
      if (reads.current[side]===request) text(side,contents);
    } catch (e) {
      if (reads.current[side]===request) {
        const message=e instanceof Error ? e.message : "Unreadable file.";
        setFileErrors(prev=>({...prev,[side]:title + " was not replaced. " + message}));
        setPending(prev=>({...prev,[side]:false}));
      }
    }
  }
  function field(side:Side,title:string) {
    const list = side==="left" && data.mode==="list";
    return <div className="field">
      <div><label htmlFor={side}>{title}</label>
        <label className="file">Open file<input type="file" accept=".json,application/json" aria-label={"Open "+title} onChange={e=>{
          const file=e.target.files?.[0];
          e.target.value="";
          if (!file) return;
          void loadFile(side,title,list,file);
        }}/></label>
      </div>
      <textarea id={side} spellCheck={false} dir="ltr" autoCapitalize="none" autoComplete="off" autoCorrect="off" value={data[side]}
        onChange={e=>text(side,e.target.value)} placeholder={list?"Paste payment list JSON":"Paste Safe Transaction Service JSON"}/>
    </div>;
  }
  return <fieldset className="work" disabled={!ready} aria-label="Transaction review" aria-busy={!ready}>
    <div className="tabline"><div className="modes">{(Object.keys(modes) as Mode[]).map(mode=>
      <button key={mode} aria-pressed={mode===data.mode} onClick={()=>changeMode(mode)}>{modes[mode]}</button>)}</div>
      <button className="clear" onClick={()=>replace({...empty,mode:data.mode})}>Clear</button></div>
    <div className="inner">
      <p>{data.mode==="list" ? "Use a separate payment list. Safe v1.3.0+ · 1–32 ERC-20 transfers · Zero gas and refund fields." :
        "Use one Safe Transaction Service record per file. Confirm the chain and domain independently."}</p>
      <div className="samples"><span>{ready ? "Examples" : "Waiting for JavaScript…"}</span>
        <button onClick={()=>example("recipient")}>Changed recipient</button>
        <button onClick={()=>example("original")}>Original batch</button>
        <button onClick={()=>example("pair")}>Two versions</button>
        <button onClick={()=>example("incident")}>Bybit incident</button>
      </div>
      {confirm && <div className="replace" role="group" aria-label="Replace current inputs"
        onKeyDown={event=>{if (event.key==="Escape") closePrompt();}}>
        <span>{"mode" in confirm ? "Clear your inputs and switch to “"+modes[confirm.mode]+"”?" : "Replace your current inputs with this public example?"}</span>
        <button type="button" ref={choice} onClick={()=>closePrompt()}>Keep my inputs</button>
        {"mode" in confirm ? <button type="button" onClick={()=>closePrompt(confirm.mode)}>Switch and clear</button> :
          <button type="button" onClick={()=>example(confirm.sample,true)}>Replace inputs</button>}
      </div>}
      {note && <p className="caption">{note}</p>}
      {data.mode!=="list" && <div className="settings">
        <label>Chain ID<input inputMode="numeric" value={data.chain} onChange={e=>edit({chain:e.target.value})}/></label>
        <label>Safe domain<select value={data.version} onChange={e=>edit({version:e.target.value})}>
          <option value="0">From claimed hash</option><option value="3">v1.3.0+</option><option value="1">v1.1.x or v1.2.0</option></select></label>
      </div>}
      <div className="fields">
        {data.mode!=="single" && field("left",data.mode==="list"?"Payment list":"Reference record")}
        {field("right","Proposed transaction")}
      </div>
      {(error || rejected) && <div className="error" role="alert" ref={problem} tabIndex={-1}>
        {error && <p>Review stopped. {error}</p>}
        {(["left","right"] as const).map(side=>fileErrors[side] && <div key={side}>
          <p>{fileErrors[side]}</p>
          {data[side] && <button className="text" type="button" onClick={()=>{
            acceptCurrent(side);
            document.getElementById(side)?.focus();
          }}>
            Keep {side==="right" ? "current proposal" : data.mode==="list" ? "current list" : "current reference"}
          </button>}
        </div>)}
        {data.mode!=="single" && <button className="text" type="button" onClick={()=>document.getElementById("left")?.focus()}>
          {data.mode==="list" ? "Edit list" : "Edit reference"} ↑
        </button>}
        <button className="text" type="button" onClick={()=>document.getElementById("right")?.focus()}>Edit proposal ↑</button>
      </div>}
      <div className="submit"><button className="button primary compact" disabled={busy||pending.left||pending.right||rejected} onClick={()=>run(data)}>
        {busy?"Checking…":data.mode==="single"?"Review transaction":"Compare files"} →</button>
        <small>Use public test data only. Never enter keys or recovery phrases.</small></div>
      <div aria-live="polite">{report && <Results key={report.id} report={report.value} exampleNote={note}
        showOriginal={note && report.value.payments && report.value.changes?.length ? ()=>example("original") : undefined}/>}</div>
    </div>
  </fieldset>;
}
