import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium, firefox, webkit } from "playwright-core";
import { directTransfer } from "./direct-transfer.mjs";

const base = process.argv[2] || "http://127.0.0.1:3187/clearsign.dev/";
const engine = process.env.TEST_BROWSER || "chromium";
const browser = engine === "webkit" ? await webkit.launch() :
  engine === "firefox" ? await firefox.launch() : await chromium.launch({
  executablePath: process.env.CHROME_PATH || (process.platform === "darwin"
    ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : "/usr/bin/google-chrome"),
});
try {
  // Check the exported HTML without hydration or a request to the card image.
  {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    const site = (process.env.SITE_URL || "https://clearsign-dev.github.io/clearsign.dev").replace(/\/+$/, "") + "/";
    for (const route of ["", "privacy/", "demo/"]) {
      await page.setViewportSize({width:192,height:320});
      await page.goto(new URL(route, base).href, {waitUntil: "load"});
      const expected = new URL(route,site).href;
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),
        "Sideways scrolling on the narrow static page at "+expected);
      await page.setViewportSize({width:1280,height:720});
      if (route === "") {
        const repo = "https://github.com/clearsign-dev/taldoko";
        assert.match(await page.locator(".intro").innerText(), /Use public examples only\./);
        assert.match(await page.locator("#review .instructions").innerText(), /BLIND means stop, even when the rows match\./);
        assert.match(await page.locator("#method .explain").innerText(), /Same amount, different address\./);
        assert.equal(await page.getByRole("link", {name:"Request a public exercise"}).getAttribute("href"),
          repo + "/issues/new?template=pilot-interest.yml");
        assert.equal(await page.getByRole("link", {name:"Report a vulnerability"}).getAttribute("href"),
          repo + "/security/advisories/new");
        assert.equal(await page.getByRole("link", {name:/Older builds .* unsigned .* no payment comparison/}).getAttribute("href"),
          repo + "/releases");
      }
      if (route === "privacy/") {
        // Keep inline links recognizable without color, hover or JavaScript.
        const links = page.locator("main p a");
        await links.first().waitFor();
        assert.ok(await links.evaluateAll(items => items.every(a =>
          getComputedStyle(a).textDecorationLine.includes("underline"))));
      }
      if (route === "demo/") {
        assert.match(await page.getByRole("link",{name:/Open Would you sign/}).getAttribute("href"),/Taldoko-Wide-Captioned\.mp4$/);
        assert.equal(await page.getByRole("button",{name:/Play Would you sign/}).count(),0);
      }
      assert.match(await page.title(),/\bTaldoko\b/);
      assert.equal(await page.locator('meta[property="og:site_name"]').getAttribute("content"), "Taldoko");
      assert.doesNotMatch(await page.locator("body").innerText(), /ClearSign/i);
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"), expected);
      assert.equal(await page.locator('meta[property="og:url"]').getAttribute("content"), expected);
      assert.equal(await page.locator('meta[property="og:title"]').getAttribute("content"), await page.title());
      assert.equal(await page.locator('meta[name="referrer"]').getAttribute("content"), "no-referrer");
      assert.equal(await page.locator('meta[property="og:image"]').getAttribute("content"), site + "images/share.png");
    }
    await context.close();
  }
  // The demo waits for a gesture. Phone and desktop visitors should each
  // receive one film, even if the phone rotates during playback.
  for (const [width,height,cut,w,h] of [[390,844,"Phone",1044,1856],[1440,900,"Wide",1920,1080]]) {
    const context = await browser.newContext({viewport:{width,height},reducedMotion:"reduce"});
    const page = await context.newPage();
    page.setDefaultTimeout(18000);
    const errors = [], requests = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("request", request => requests.push([request.url(),request.method()]));
    const movies = () => [...new Set(requests.map(([url])=>url).filter(url=>url.endsWith(".mp4")))];
    const demo = new URL("demo/",base);
    await page.goto(demo.href);
    const play = page.getByRole("button",{name:/Play Would you sign/});
    await play.focus();
    assert.deepEqual(movies(),[]);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth));
    await page.keyboard.press("Enter");
    const video = page.locator("video");
    await page.waitForFunction(()=>document.querySelector("video")?.currentTime > .6);
    const state = await video.evaluate(v => {
      return [v.videoWidth,v.videoHeight,v.duration,v.currentTime,v.muted,v.controls,v.hasAttribute("playsinline"),!!v.error];
    });
    const [actualW,actualH,length,time,...flags] = state;
    assert.deepEqual([actualW,actualH],[w,h]);
    assert.ok(Math.abs(length-33.5)<.05);
    assert.deepEqual(flags,[false,true,true,false]);
    await page.setViewportSize({width:height,height:width});
    const afterRotation = await video.evaluate(v=>v.currentTime);
    assert.ok(afterRotation >= time-.05, "time before rotation "+time+" after "+afterRotation);
    await page.waitForFunction(t=>document.querySelector("video")?.currentTime > t+.25,afterRotation);
    await video.evaluate(v=>v.pause());
    await page.getByText("Read the transcript",{exact:true}).click();
    assert.ok(await page.getByText(/Six became seven/).isVisible());
    assert.equal(await page.locator('a[download][href$=".mp4"]').count(),2);
    assert.deepEqual(movies(),[new URL("videos/Taldoko-"+cut+"-Captioned.mp4",base).href]);
    assert.deepEqual(requests.filter(([url,method])=>method!=="GET" || new URL(url).origin!==demo.origin || url.includes(".wasm")),[]);
    assert.deepEqual(errors,[]);
    console.log(engine,cut,"demo passed",w,h,length);
    await context.close();
  }
  {
    const context = await browser.newContext({reducedMotion:"reduce"});
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    await page.route("**/*.mp4",route=>route.abort());
    await page.goto(new URL("demo/",base).href);
    await page.getByRole("button",{name:/Play Would you sign/}).click();
    await page.getByText(/The film could not play here/).waitFor();
    await page.getByText("Read the transcript",{exact:true}).click();
    assert.ok(await page.getByText(/No wallet needed/).isVisible());
    await context.close();
  }
  // Static HTML can receive clicks long before the reviewer loads. A file
  // selected then used to stay in the native picker without reaching the form.
  {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    let release;
    const scripts = new Promise(resolve => { release = resolve; });
    await page.route("**/*", async route => {
      if (route.request().resourceType() === "script") await scripts;
      await route.continue();
    });
    const input = page.getByLabel("Open Payment list", {exact:true});
    const example = page.getByRole("button", {name:"Original batch", exact:true});
    const run = page.getByRole("button", {name:"Run this comparison", exact:true});
    try {
      await page.goto(base + "#review", {waitUntil:"commit"});
      await input.waitFor({state:"attached"});
      for (const control of [input, page.locator("#left"), example, run]) {
        assert.ok(await control.isDisabled(), "early interaction before scripts load");
      }
      assert.equal(await page.locator(".work :enabled").count(), 0);
    } finally {
      release();
    }
    await page.locator('.work[aria-busy="false"]').waitFor();
    assert.ok(await run.isEnabled());
    assert.ok(await example.isEnabled());
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), input.click()]);
    const sample = '{"example":"public fixture"}';
    await chooser.setFiles({name:"list.json", mimeType:"application/json", buffer:Buffer.from(sample)});
    await page.waitForFunction(expected => document.getElementById("left").value === expected, sample);
    await page.getByRole("button", {name:"Clear",exact:true}).click();
    await example.click();
    await page.getByText("No differences in the compared fields",{exact:true}).first().waitFor();
    await context.close();
  }
  // A valid engine with one extra empty custom section must also be refused.
  // Exercise the retry on the same tab to catch a cached rejected promise.
  {
    const context = await browser.newContext();
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const pattern = "**/reviewer.wasm";
    let replaced = false;
    await page.route(pattern, async route => {
      const response = await route.fetch();
      assert.ok(response.ok());
      const original = await response.body();
      const stale = Buffer.concat([original,Buffer.from([0,1,0])]);
      assert.ok(WebAssembly.validate(stale));
      replaced = true;
      await route.fulfill({response,body:stale});
    });
    await page.goto(base, {waitUntil:"networkidle",timeout:30000});
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    await page.getByRole("button",{name:"Original batch",exact:true}).click();
    await page.getByText("could not load or be verified",{exact:false}).waitFor();
    assert.ok(replaced);
    assert.equal(await page.locator(".report").count(),0);
    await page.unroute(pattern);
    await page.getByRole("button",{name:"Compare files →",exact:true}).click();
    await page.getByText("No differences in the compared fields",{exact:true}).waitFor();
    await context.close();
    console.log("Mismatched reviewer refused, correct reviewer accepted on retry");
  }
  for (const width of [1440,390,768,320,280]) {
    const context = await browser.newContext({viewport:{width,height:width===1440?930:width===320?480:width===280?580:844}});
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    // A blocked font must not make the hash verdict or recovery controls disappear.
    if (width===280) await page.route("**/*.woff2*",route=>route.abort());
    const errors = [];
    const requests = [];
    page.on("pageerror", e=>errors.push(String(e)));
    page.on("response",r=>{if(!r.ok() && r.status()!==304) errors.push(r.url()+" "+r.status())});
    page.on("request",r=>requests.push([r.url(),r.method()]));
    await page.goto(base, {waitUntil:"networkidle",timeout:30000});
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    const overflow = async () => assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1), "Overflow at "+width);
    await overflow();
    assert.ok(await page.locator(".optic img").evaluate(img=>img.naturalWidth>240 && img.complete));
    if (process.env.PREVIEW_DIR) await page.screenshot({path:process.env.PREVIEW_DIR+"/clearsign-"+width+".png"});
    const click = name=>page.getByRole("button",{name,exact:true}).click();
    const has = async text=>page.getByText(text,{exact:false}).first().waitFor();
    const checkStop = async () => {
      const heading=page.getByRole("heading",{level:3,name:/^Do not sign\./});
      assert.equal(await heading.getAttribute("id"),"differences");
      assert.equal(await heading.locator(":scope > :first-child").innerText(),"Do not sign.");
      assert.ok(await page.getByRole("article",{name:/^Do not sign\./}).isVisible());
    };
    assert.equal(await page.locator(".bar .logo").innerText(),"Taldoko");
    await page.getByText("New to shared wallets?",{exact:true}).click();
    await has("A crypto wallet that a team can share.");
    await has("We built a payment list from a public proposal, then changed one address in a copy.");
    await has("Taldoko can review a proposal, but it cannot sign");
    await has("The reviewer cannot fully explain");
    await overflow();
    await page.getByText("New to shared wallets?",{exact:true}).click();
    await page.getByRole("link",{name:"Try an example"}).click();
    await has("1 difference found");
    await has("Payment 1 · recipient");
    await has("Payment 1 lists a different recipient address.");
    await has("Public example.");
    assert.deepEqual(await page.locator(".delta mark").allTextContents(),["6","7"]);
    await has("A critical or blind finding remains.");
    await checkStop();
    await click("Show proposed payment 1 ↓");
    assert.equal(await page.evaluate(()=>document.activeElement?.id),"payment-1");
    assert.equal(await page.locator(".payment-row").count(),4);
    await page.getByRole("link",{name:"Back to summary ↑"}).first().click();
    assert.equal(await page.evaluate(()=>document.activeElement?.id),"differences");
    await page.locator("#payment-rows summary").click();
    await overflow();
    if (process.env.PREVIEW_DIR && width===1440) await page.locator("#review").screenshot({path:process.env.PREVIEW_DIR+"/taldoko-review.png"});
    assert.ok(requests.every(([url,method])=>url.startsWith(base)&&method==="GET"), "Only same-site static resources should be requested");
    const count=requests.length;
    await context.setOffline(true);
    const hash=page.locator(".verification input");
    const save = async status=>{
      const result = page.waitForEvent("download");
      await click("Save report as JSON ↓");
      const file=await result;
      assert.equal(file.suggestedFilename(),"taldoko-review.json");
      const data=JSON.parse(await readFile(await file.path(),"utf8"));
      assert.equal(data.userHashCheck.status,status);
      assert.equal(data.userHashCheck.target,"candidate.hash");
      assert.equal(data.userHashCheck.message,await page.locator("#hash-status").innerText());
      assert.equal(data.candidate.hash,await page.locator(".digest code").first().innerText());
      assert.equal(data.candidate.severity,"blind");
      return data;
    };
    const shown = async selector=>page.waitForFunction(sel=>{
      const r=document.querySelector(sel)?.getBoundingClientRect();
      return r && r.top>=-1 && r.bottom<=innerHeight+1;
    },selector);
    await hash.fill("invalid hash text 123");
    const invalid=await save("invalid");
    assert.ok(!JSON.stringify(invalid).includes("invalid hash text 123"));
    await has("Enter the entire");
    await hash.fill("0x"+"0".repeat(64));
    await has("Hash mismatch");
    await shown("#hash-status");
    const mismatch=await save("mismatch");
    await hash.fill(await page.locator(".digest code").first().innerText());
    await has("Hashes match.");
    const matched=await save("match");
    assert.match(matched.userHashCheck.message,/Do not sign/);
    await checkStop();
    assert.deepEqual(mismatch.candidate,matched.candidate);
    assert.notDeepEqual(mismatch.userHashCheck,matched.userHashCheck);
    for (const field of ["Amount","Token","Recipient"]) {
      await click(field);
      const values = await page.locator(".values code").allTextContents();
      await click("Run this comparison");
      await has("Payment 1 · "+field.toLowerCase());
      assert.equal(await page.locator(".delta").count(),1);
      const actual = await page.locator(".delta code").allTextContents();
      assert.deepEqual(actual.map(v=>v.toLowerCase()),values.map(v=>v.toLowerCase()));
      assert.equal((await page.locator(".delta mark").allTextContents()).length,2);
      assert.equal(await hash.inputValue(),"");
      await has("A critical or blind finding remains.");
      await checkStop();
      await overflow();
    }
    await click("Compare with the original batch →");
    await has("BLIND means Taldoko cannot confirm what the code will do");
    await has("A critical or blind finding remains.");
    await checkStop();
    assert.equal(await page.locator(".delta").count(),0);
    assert.equal(await page.locator(".example-source button").count(),0);
    await has("No differences in the compared fields");
    await has("0xa2fd32d2dc43d5d94e48be271926631f70b7065cd778c6a5fe91af47684b9beb");
    assert.equal(await hash.inputValue(),"");
    const original=await save("not_entered");
    assert.equal(original.candidate.hashConfirmed,true);
    const list=await page.locator("#left").inputValue();
    const proposal=await page.locator("#right").inputValue();
    const upload=(side,buffer)=>page.getByLabel(side,{exact:true}).setInputFiles({name:"test.json",mimeType:"application/json",buffer});
    const compare=page.getByRole("button",{name:"Compare files →",exact:true});
    const focusedError=async()=>{
      await page.waitForFunction(()=>document.activeElement?.getAttribute("role")==="alert");
      await shown(".error");
      assert.equal(await page.locator(".report").count(),0);
    };
    assert.equal(original.chainId,"1");
    const transfer=directTransfer(list,proposal,"18446744073709551615");
    await page.locator("#left").fill(transfer.left);
    await page.locator("#right").fill(transfer.right);
    await compare.click();
    await has("Chain 18446744073709551615");
    const exact=await save("not_entered");
    assert.equal(exact.chainId,"18446744073709551615");
    assert.equal(exact.candidate.hash,"0x1826af4dacd15e977977e4339bd15f20cc2a58e4f8ad32b1ab35da83f17d0722");
    assert.equal(exact.candidate.hashConfirmed,false);
    await overflow();
    await page.locator("#left").fill(directTransfer(list,proposal,"18446744073709551616").left);
    await compare.click();
    await focusedError();
    await page.locator("#left").fill(list);
    await page.locator("#right").fill(proposal);
    await compare.click();
    await has(original.candidate.hash);
    await upload("Open Payment list",Buffer.alloc(32769,32));
    await has("List exceeds 32 KiB.");
    await focusedError();
    assert.equal(await page.locator("#left").inputValue(),list);
    assert.ok(await compare.isDisabled());
    await upload("Open Proposed transaction",Buffer.from([0xff]));
    await has("Proposed transaction was not replaced");
    await focusedError();
    assert.equal(await page.locator("#right").inputValue(),proposal);
    await click("Keep current list");
    assert.ok(await compare.isDisabled());
    await click("Keep current proposal");
    assert.ok(await compare.isEnabled());
    await upload("Open Payment list",Buffer.from("  "));
    await has("The file is empty.");
    await focusedError();
    assert.ok(await compare.isDisabled());
    await upload("Open Payment list",Buffer.from(list));
    await compare.click();
    await has("No differences in the compared fields");
    await page.locator("#left").fill(list.replace('"chainId": 1','"chainId": 1,"chainId":1'));
    assert.equal(await page.locator(".report").count(),0);
    await click("Compare files →");
    await has("Review stopped.");
    await focusedError();
    await page.getByRole("button",{name:"Edit list ↑"}).press("Enter");
    await page.waitForFunction(()=>document.activeElement?.id==="left");
    await page.locator(".field input").first().setInputFiles({name:"plan.json",mimeType:"application/json",buffer:Buffer.from(list)});
    await click("Compare files →");
    await has("No differences in the compared fields");
    await click("Single record");
    await click("Keep my inputs");
    assert.equal(await page.locator("#left").inputValue(),list);
    await has("No differences in the compared fields");
    assert.equal(await page.locator(".example-source").count(),0);
    await click("Two versions");
    await click("Keep my inputs");
    assert.equal(await page.locator("#left").inputValue(),list);
    await click("Two versions");
    await click("Replace inputs");
    await has("Reference transaction");
    await checkStop();
    await has("differences found");
    await page.getByLabel("Chain ID").fill("18446744073709551616");
    await click("Compare files →");
    await has("positive chain ID");
    await click("Bybit incident");
    await click("Replace inputs");
    await has("SAFE_DELEGATECALL");
    await checkStop();
    assert.equal(await page.locator(".record .flags code").innerText(), "v1.1.x or v1.2.0");
    await has("SIGNATURE_NOT_CHAIN_BOUND");
    await has("could be reused on another network");
    await has("CRITICAL");
    await overflow();
    await click("Clear");
    assert.equal(await page.locator(".report").count(),0);
    assert.equal(await page.locator("#right").inputValue(),"");
    await page.locator("#right").fill("test");
    await click("Payment list");
    await click("Switch and clear");
    assert.equal(await page.locator("#right").inputValue(),"");
    assert.equal(await page.locator("#left").inputValue(),"");

    // A plain transfer has no blind finding. Test the independent reasons
    // to stop and make sure the warning clears with the corresponding input.
    const payment=JSON.parse(proposal);
    delete payment.safeTxHash;
    const direct={...payment,to:"0x0000000000000000000000000000000000000001",operation:0,value:"1",data:"0x"};
    await click("Two Safe records");
    await page.getByLabel("Safe domain").selectOption("3");
    await page.locator("#left").fill(JSON.stringify(direct));
    await page.locator("#right").fill(JSON.stringify(direct));
    await compare.click();
    await has("No differences in the compared fields");
    assert.deepEqual(await page.locator(".flags strong").allTextContents(),["CLEAR","CLEAR"]);
    assert.equal(await page.locator("#differences .stop").count(),0);
    for (const value of ["0x12","0x"+"0".repeat(64)]) {
      await hash.fill(value);
      await checkStop();
    }
    await hash.fill(await page.locator(".digest code").first().innerText());
    await has("Hashes match. All findings still apply.");
    assert.equal(await page.locator("#differences .stop").count(),0);
    await page.locator("#left").fill(JSON.stringify({...direct,value:"2"}));
    await compare.click();
    await has("1 difference found");
    assert.deepEqual(await page.locator(".flags strong").allTextContents(),["CLEAR","CLEAR"]);
    await checkStop();
    await page.locator("#left").fill(JSON.stringify(payment));
    await compare.click();
    await has("A critical or blind finding remains.");
    assert.deepEqual(await page.locator(".flags strong").allTextContents(),["CLEAR","BLIND"]);
    await checkStop();
    assert.deepEqual(errors,[]);
    // WebKit may expose the local Blob download through the request hook.
    assert.deepEqual(requests.slice(count).filter(([url])=>!url.startsWith("blob:")),[]);
    console.log(width, "px passed", count, "initial requests, offline review passed");
    await context.close();
  }
} finally {
  await browser.close();
}
