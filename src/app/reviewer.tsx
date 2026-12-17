"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { limit, review, type Input, type Mode, type Report, type Review } from "./engine";
import { proposal, scenarios, type Scenario } from "./examples";
import safe from "./fixtures/safe.json";
import plan from "./fixtures/plan.json";
import bybit from "./fixtures/bybit.json";

const format = (v: unknown) => JSON.stringify(v,null,2);
const empty: Input = { mode: "list", chain: "1", version: "0", left: "", right: "" };
const modes = {list:"Payment list",pair:"Two Safe records",single:"Single record"};


function RecordDetails({data,label}:{data:Review;label:string}) {
  return <div className="record">
    <div className="flags"><b>{label}</b><code>{data.domain}</code><strong>{data.severity.toUpperCase()}</strong></div>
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
  return <code>{Array.from(value,(digit,i)=>digit.toLowerCase()===other[i].toLowerCase() ?
    digit : <mark key={i}>{digit}</mark>)}</code>;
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
    row.scrollIntoView({block:"center"});
  }}>Show proposed payment {match[1]} ↓</button>;
}

function Results({report}:{report:Report}) {
  const start = useRef<HTMLElement>(null);
  useEffect(()=>{
    start.current?.focus({preventScroll:true});
    start.current?.scrollIntoView({block:"start"});
  },[report]);
  const [hash,setHash] = useState("");
  const {changes,candidate,reference,payments} = report;
  const qty = changes?.length ?? 0;
  const summary = qty ? qty + (qty===1?" difference found":" differences found") :
    changes ? "No differences in the compared fields" : "Transaction decoded";
  const exportReport = () => {
    const url = URL.createObjectURL(new Blob([format(report)],{type:"application/json"}));
    const link = document.createElement("a");
    link.download = "clearsign-review.json";
    link.href = url;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  };
  return <article className="report" ref={start} tabIndex={-1} aria-label="Review results">
    <h3 id="differences" tabIndex={-1} className={qty ? "caution" : ""}>{summary}</h3>
    {payments && <p>Chain {String(report.chainId)} · {payments.length} transfer{payments.length===1?"":"s"} · Raw units</p>}
    <p className="caution">Evaluation only. { [reference,candidate].some(r=>r && ["critical","blind"].includes(r.severity)) ?
      "Stop. A critical or blind finding remains. Do not sign." : "A comparison cannot establish approval or contract behaviour."}</p>
    {changes?.map((change,i)=><div key={i} className="delta">
      <b>{change.field}</b>
      {payments && <PaymentLink field={change.field} count={payments.length}/>}
      <div className="row"><span>Expected</span><Difference value={change.before} other={change.after}/></div>
      <div className="row"><span>Proposed</span><Difference value={change.after} other={change.before}/></div>
    </div>)}
    {payments && <details id="payment-rows"><summary>All proposed payments ({payments.length})</summary>{payments.map((row,i)=><div className="payment-row" tabIndex={-1} id={"payment-"+(i+1)} key={i}>
      <h4>Payment {i+1}</h4>{Object.entries(row).map(([label,value])=><div className="row" key={label}>
        <span>{label}</span><code>{value}</code></div>)}
      <a href="#differences" className="text" onClick={event => {
        event.preventDefault();
        document.getElementById("differences")?.focus();
      }}>Back to summary ↑</a></div>)}</details>}
    <RecordDetails data={candidate} label="Proposed transaction"/>
    <label className="verification">Compare with a hash from an independent display
      <input type="text" spellCheck={false} value={hash} autoComplete="off" placeholder="0x followed by 64 hex digits" onChange={e=>setHash(e.target.value)}/>
    </label>
    {hash && <p role="status" className="caution">{!/^0x[0-9a-fA-F]{64}$/.test(hash) ? "Enter the entire 32-byte hash." :
      hash.toLowerCase()===candidate.hash.toLowerCase() ? "Hashes match. All findings still apply." : "Hash mismatch. Stop and investigate."}</p>}
    {reference && <RecordDetails data={reference} label="Reference transaction"/>}
    <button className="button compact" onClick={exportReport}>Save report as JSON ↓</button>
    <a className="text" href="#review" style={{marginTop:18}}>↑ Back to inputs</a>
  </article>;
}

export default function Reviewer({demo:trigger}:{demo:Ref<(key: Scenario)=>void>}) {
  const [data,setData] = useState(empty);
  const [note,setNote] = useState("");
  const [confirm,setConfirm] = useState<{sample: Scenario|"original"|"incident"|"pair"} | {mode: Mode}>();
  const choice = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (confirm) choice.current?.focus();
  }, [confirm]);
  const [report,setReport] = useState<Report>();
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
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
      if (ticket===revision.current) setReport(output);
    } catch (e) {
      if (ticket===revision.current) setError(e instanceof Error ? e.message : "Could not complete this review.");
    } finally {
      if (ticket===revision.current) setBusy(false);
    }
  }
  function hasCustomInputs() {
    return !note && (data.left || data.right || pending.left || pending.right);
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
    replace(sample,key==="incident" ? "Public Bybit Safe record, 21 February 2025. Inspect the delegatecall." :
      key==="original" ? "Public ENS batch, nonce 250. The example list was reconstructed from this record." :
      "Test copy of ENS batch 250. " + scenarios[key==="pair" ? "recipient" : key].note + " The copy omits the original hash. The real transaction was unchanged.");
    void run(sample);
  }
  useImperativeHandle(trigger,()=>(key: Scenario)=>example(key));
  function text(side:"left"|"right",value:string) {
    reads.current[side]++;
    setPending(prev=>({...prev,[side]:false}));
    edit({[side]:value});
  }
  function field(side:"left"|"right",title:string) {
    const list = side==="left" && data.mode==="list";
    return <div className="field">
      <div><label htmlFor={side}>{title}</label>
        <label className="file">Open file<input type="file" accept=".json,application/json" aria-label={"Open "+title} onChange={async e=>{
          const file=e.target.files?.[0];
          e.target.value="";
          if (!file) return;
          text(side,"");
          const request=reads.current[side];
          setPending(prev=>({...prev,[side]:true}));
          try {
            if (file.size>limit(list)) throw Error(list?"List exceeds 32 KiB.":"Record exceeds 1 MiB.");
            const contents=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer());
            if (reads.current[side]===request) text(side,contents);
          } catch (e) {
            if (reads.current[side]===request) {
              setError(e instanceof Error ? e.message : "Unreadable file.");
              setPending(prev=>({...prev,[side]:false}));
            }
          }
        }}/></label>
      </div>
      <textarea id={side} spellCheck={false} dir="ltr" autoCapitalize="none" autoComplete="off" autoCorrect="off" value={data[side]}
        onChange={e=>text(side,e.target.value)} placeholder={list?"Paste payment list JSON":"Paste Safe Transaction Service JSON"}/>
    </div>;
  }
  return <div className="work">
    <div className="tabline"><div className="modes">{(Object.keys(modes) as Mode[]).map(mode=>
      <button key={mode} aria-pressed={mode===data.mode} onClick={()=>changeMode(mode)}>{modes[mode]}</button>)}</div>
      <button className="clear" onClick={()=>replace({...empty,mode:data.mode})}>Clear</button></div>
    <div className="inner">
      <p>{data.mode==="list" ? "Safe v1.3.0+ · 1–32 ERC-20 transfers · Zero gas and refund fields. Use a list from a separate source." :
        "Use one Safe Transaction Service record per file. Confirm the chain and domain independently."}</p>
      <div className="samples"><span>Examples</span>
        <button onClick={()=>example("recipient")}>Changed recipient</button>
        <button onClick={()=>example("original")}>Original batch</button>
        <button onClick={()=>example("pair")}>Two versions</button>
        <button onClick={()=>example("incident")}>Bybit incident</button>
      </div>
      {confirm && <div className="replace" role="group" aria-label="Replace current inputs">
        <span>{"mode" in confirm ? "Clear your inputs and switch to “"+modes[confirm.mode]+"”?" : "Replace your current inputs with this public example?"}</span>
        <button type="button" ref={choice} onClick={()=>setConfirm(undefined)}>Keep my inputs</button>
        {"mode" in confirm ? <button type="button" onClick={()=>replace({...empty,mode:confirm.mode})}>Switch and clear</button> :
          <button type="button" onClick={()=>example(confirm.sample,true)}>Replace inputs</button>}
      </div>}
      {note && <p className="caption">{note}</p>}
      {data.mode!=="list" && <div className="settings">
        <label>Chain ID<input inputMode="numeric" value={data.chain} onChange={e=>edit({chain:e.target.value})}/></label>
        <label>Safe domain<select value={data.version} onChange={e=>edit({version:e.target.value})}>
          <option value="0">From claimed hash</option><option value="3">v1.3.0+</option><option value="1">v1.1.x</option></select></label>
      </div>}
      <div className="fields">
        {data.mode!=="single" && field("left",data.mode==="list"?"Payment list":"Reference record")}
        {field("right","Proposed transaction")}
      </div>
      <div className="submit"><button className="button primary compact" disabled={busy||pending.left||pending.right} onClick={()=>run(data)}>
        {busy?"Checking…":data.mode==="single"?"Review transaction":"Compare files"} →</button>
        <small>Use public test data only. Never enter keys or recovery phrases.</small></div>
      {error && <p className="error" role="alert">Review stopped. {error}</p>}
      <div aria-live="polite">{report && <Results report={report}/>}</div>
    </div>
  </div>;
}
