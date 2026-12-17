import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const base = process.argv[2] || "http://127.0.0.1:3187/clearsign.dev/";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || (process.platform === "darwin"
    ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : "/usr/bin/google-chrome"),
});
try {
  for (const width of [1440,390,768,320]) {
    const context = await browser.newContext({viewport:{width,height:width===1440?930:844}});
    const page = await context.newPage();
    page.setDefaultTimeout(4500);
    const errors = [];
    const requests = [];
    page.on("pageerror", e=>errors.push(String(e)));
    page.on("response",r=>{if(!r.ok() && r.status()!==304) errors.push(r.url()+" "+r.status())});
    page.on("request",r=>requests.push([r.url(),r.method()]));
    await page.goto(base, {waitUntil:"networkidle"});
    const overflow = async () => assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth), "Overflow at "+width);
    await overflow();
    assert.ok(await page.locator(".optic img").evaluate(img=>img.naturalWidth>1000));
    if (process.env.PREVIEW_DIR) await page.screenshot({path:process.env.PREVIEW_DIR+"/clearsign-"+width+".png"});
    const click = name=>page.getByRole("button",{name,exact:true}).click();
    const has = async text=>page.getByText(text,{exact:false}).first().waitFor();
    await page.getByRole("link",{name:"Try an example"}).click();
    await has("1 difference found");
    await has("Payment 1 · recipient");
    assert.deepEqual(await page.locator(".delta mark").allTextContents(),["6","7"]);
    await has("Stop. A critical or blind finding remains");
    await overflow();
    if (process.env.PREVIEW_DIR && width===1440) await page.locator("#review").screenshot({path:process.env.PREVIEW_DIR+"/clearsign-review.png"});
    assert.ok(requests.every(([url,method])=>url.startsWith(base)&&method==="GET"), "Only same-site static resources should be requested");
    const count=requests.length;
    await context.setOffline(true);
    const hash=page.locator(".verification input");
    await hash.fill("0x123");
    await has("Enter the entire");
    await hash.fill("0x"+"0".repeat(64));
    await has("Hash mismatch");
    await hash.fill(await page.locator(".digest code").first().innerText());
    await has("Hashes match.");
    await click("Original batch");
    await has("No differences in the compared fields");
    await has("0xa2fd32d2dc43d5d94e48be271926631f70b7065cd778c6a5fe91af47684b9beb");
    assert.equal(await hash.inputValue(),"");
    const download=page.waitForEvent("download");
    await click("Save report as JSON ↓");
    assert.equal((await download).suggestedFilename(),"clearsign-review.json");
    const list=await page.locator("#left").inputValue();
    await page.locator("#left").fill(list.replace('"chainId": 1','"chainId": 1,"chainId":1'));
    assert.equal(await page.locator(".report").count(),0);
    await click("Compare files →");
    await has("Review stopped.");
    await page.locator(".field input").first().setInputFiles({name:"plan.json",mimeType:"application/json",buffer:Buffer.from(list)});
    await click("Compare files →");
    await has("No differences in the compared fields");
    await click("Two versions");
    await has("Reference transaction");
    await has("differences found");
    await page.getByLabel("Chain ID").fill("18446744073709551616");
    await click("Compare files →");
    await has("positive chain ID");
    await click("Bybit incident");
    await has("SAFE_DELEGATECALL");
    await has("CRITICAL");
    await overflow();
    await click("Clear");
    assert.equal(await page.locator(".report").count(),0);
    assert.equal(await page.locator("#right").inputValue(),"");
    assert.deepEqual(errors,[]);
    assert.deepEqual(requests.slice(count),[]);
    console.log(width, "px passed", count, "initial requests, offline review passed");
    await context.close();
  }
} finally {
  await browser.close();
}
