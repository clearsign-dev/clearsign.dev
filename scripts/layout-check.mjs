// Run against the static export. No credentials, real data or network APIs.
import assert from "node:assert/strict";
import { chromium, firefox, webkit } from "playwright-core";

const base = process.argv[2] || "http://127.0.0.1:3187/clearsign.dev/";
const engine = process.env.TEST_BROWSER || "chromium";
const browser = engine === "webkit" ? await webkit.launch() :
  engine === "firefox" ? await firefox.launch() : await chromium.launch({
    executablePath: process.env.CHROME_PATH || (process.platform === "darwin"
      ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : "/usr/bin/google-chrome"),
  });
const sizes = [
  [192,256],[240,320],[279,540],[280,653],[320,568],[360,800],[375,667],[380,720],[390,844],[412,915],[430,932],[450,800],
  [568,320],[640,360],[710,820],[711,820],[768,1024],[844,390],
  [910,768],[911,720],[1024,768],[1080,780],[1160,760],[1280,720],
  [1440,900],[1536,864],[1839,1040],[1840,1040],[1920,1080],[2560,1440],[3840,2160],
];
const problems = [];
const fail = message=>problems.push(message);
const photo = async (page,suffix) => {
  if (process.env.PREVIEW_DIR && engine === "chromium") {
    await page.screenshot({path: process.env.PREVIEW_DIR+"/view-"+suffix+".png"});
  }
};

try {
  const ctx=await browser.newContext({ reducedMotion:"reduce", viewport:{width:390,height:844} });
  const page=await ctx.newPage();
  const errors=[], urls=[];
  page.setDefaultTimeout(12000);
  page.setDefaultNavigationTimeout(30000);
  page.on("pageerror",e=>errors.push(String(e)));
  page.on("request",r=>urls.push(r.url()));
  await page.goto(base,{waitUntil:"networkidle"});
  assert.equal(await page.locator("video").getAttribute("src"),null);
  // On macOS WebKit, Option+Tab includes links and buttons even when
  // the host's ordinary Tab key is restricted to text fields.
  const nextControl = engine==="webkit" && process.platform==="darwin" ? "Alt+Tab" : "Tab";
  const button = name=>page.getByRole("button",{name,exact:true});
  const checkFocus = async (target,label)=>{
    assert.ok(await target.evaluate(el=>el===document.activeElement),"Expected focus on "+label);
  };
  await page.locator(".bar .logo").focus();
  await page.keyboard.press(nextControl);
  await checkFocus(page.locator(".tools .button"),"Open reviewer");
  await page.keyboard.press(nextControl);
  await checkFocus(button("Open menu"),"Open menu");
  await button("Open menu").press("Enter");
  assert.ok(await page.getByRole("navigation").getByRole("link",{name:"How it works"}).isVisible());
  await page.waitForFunction(()=>document.activeElement?.textContent==="How it works");
  await page.keyboard.press("Escape");
  assert.ok(await page.getByRole("button",{name:"Open menu"}).evaluate(e=>e===document.activeElement));
  await page.setViewportSize({width:192,height:256});
  await button("Open menu").click();
  const nav=page.getByRole("navigation");
  await nav.getByRole("link",{name:"How it works"}).waitFor();
  assert.ok(await nav.evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight+1 &&
    el.scrollWidth<=el.clientWidth+1),"Expanded menu fits at high zoom");
  await nav.getByRole("link").last().scrollIntoViewIfNeeded();
  await page.keyboard.press("Escape");
  await checkFocus(button("Open menu"),"Open menu");
  await page.setViewportSize({width:390,height:844});
  // Exercise the prompt with the keyboard without implicitly focusing its buttons.
  await page.locator("#left").fill("{}");
  await page.locator("#right").fill("{}");
  for (const [name,key] of [["Original batch","Enter"],["Single record","Escape"]]) {
    await button(name).press("Enter");
    await button("Keep my inputs").waitFor();
    await checkFocus(button("Keep my inputs"),"Keep my inputs");
    await page.keyboard.press(key);
    await checkFocus(button(name),name+" after cancellation");
    if (await page.locator(".replace").count()) fail("Prompt still open after "+key);
    assert.equal(await page.locator("#left").inputValue(),"{}");
  }
  await button("Single record").press("Enter");
  await button("Keep my inputs").waitFor();
  await page.keyboard.press(nextControl);
  await checkFocus(button("Switch and clear"),"Switch and clear");
  await page.keyboard.press("Enter");
  await checkFocus(button("Single record"),"selected mode after switch");
  assert.equal(await button("Single record").getAttribute("aria-pressed"),"true");
  assert.equal(await page.locator("#right").inputValue(),"");

  // A native select can crop its text without producing page overflow.
  // Include the longest option, the arrow and the control's own padding.
  for (const width of [192,240,279,280,320,390,414,730,731]) {
    await page.setViewportSize({width,height:568});
    assert.ok(await page.locator(".settings select").evaluate(select=>{
      const style=getComputedStyle(select);
      const canvas=document.createElement("canvas").getContext("2d");
      canvas.font=style.font;
      const widest=Math.max(...Array.from(select.options,o=>canvas.measureText(o.label).width));
      return select.clientWidth >= widest+parseFloat(style.paddingLeft)+parseFloat(style.paddingRight)+24;
    }),"Safe domain options fit at "+width);
  }
  await page.setViewportSize({width:390,height:844});
  await button("Token").press("Space");
  await page.getByRole("button",{name:"Run this comparison"}).press("Enter");
  await page.getByText("Payment 1 · token",{exact:true}).waitFor();
  // At 400% zoom a 1280 × 720 window has just 180 CSS pixels of height.
  await page.setViewportSize({width:320,height:180});
  if (engine==="chromium") await page.emulateMedia({forcedColors:"active"});
  await page.locator(".trace").press("Enter");
  assert.equal(await page.evaluate(()=>document.activeElement.id),"payment-1");
  assert.ok(await page.locator("#payment-1 h4").evaluate(heading=>{
    const rect=heading.getBoundingClientRect();
    return rect.top>=0 && rect.bottom<=innerHeight;
  }),"The jump keeps the payment number visible");
  if (engine==="chromium") {
    for (const group of [".modes",".switch"]) {
      assert.ok(await page.locator(group+" [aria-pressed=true]").evaluate(el=>
        getComputedStyle(el).textDecorationLine.includes("underline")),"Selection at high contrast in "+group);
    }
    assert.ok(await page.locator("#payment-1").evaluate(el=>getComputedStyle(el).outlineStyle!=="none"));
    await page.emulateMedia({forcedColors:"none"});
  }
  const hash=page.locator(".verification input");
  assert.equal(await hash.getAttribute("aria-describedby"),"hash-format hash-status");
  assert.match(await page.locator("#hash-format").innerText(),/0x followed by 64 hex digits/);
  await page.setViewportSize({width:390,height:844});
  await page.locator(".payment-row a").first().press("Enter");
  assert.equal(await page.evaluate(()=>document.activeElement.id),"differences");
  if (!await page.locator("#differences").evaluate(el=>{
    const style=getComputedStyle(el);
    return el.matches(":focus-visible") && style.outlineStyle!=="none" && parseFloat(style.outlineWidth)>0;
  })) fail("No visible keyboard focus on the summary");

  const stopInView = async () => {
    const rect=await page.locator("#differences .stop").boundingBox();
    const {width,height}=page.viewportSize();
    assert.ok(rect && rect.x>=0 && rect.y>=0 && rect.width>0 && rect.height>0 &&
      rect.x+rect.width<=width+1 && rect.y+rect.height<=height+1,
      "Do not sign must be visible before the summary at "+width+" × "+height);
  };
  await stopInView();
  // Simulate enlarged text without changing the available space.
  const larger=await page.addStyleTag({content:".report h3{font-size:54px}.report p{font-size:30px}"});
  for (const [width,height] of [[320,480],[280,568],[568,220],[320,180]]) {
    await page.setViewportSize({width,height});
    for (const sample of ["Original batch","Changed recipient"]) {
      await button(sample).press("Enter");
      await page.waitForFunction(original=>
        document.activeElement===document.querySelector(".report") &&
        document.querySelector("#differences .summary")?.textContent===
          (original?"No differences in the compared fields":"1 difference found"),
        sample==="Original batch");
      await stopInView();
    }
    await page.locator(".trace").press("Enter");
    await page.locator(".payment-row a").first().press("Enter");
    assert.equal(await page.evaluate(()=>document.activeElement.id),"differences");
    await stopInView();
  }
  await larger.evaluate(el=>el.remove());

  for (const [width,height] of sizes) {
    await page.setViewportSize({width,height});
    await page.evaluate(async()=>{
      window.scrollTo(0,0);
      await document.fonts.ready;
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    });
    const issues = await page.evaluate(()=>{
      const checks=[];
      const rect=s=>document.querySelector(s).getBoundingClientRect();
      if (document.documentElement.scrollWidth > innerWidth+1) checks.push("document overflow");
      // Header and call to action text must remain fully visible at every breakpoint.
      for (const e of document.querySelectorAll("h1,h2,h3,.logo,.bar .button,nav a,.actions a,.motion,.menu-toggle,.switch button,.modes button,.values code,.delta code,.payment-row code,.digest code,.flags,textarea,.verification input,#hash-format,.closing .button,footer a")) {
        const r=e.getBoundingClientRect();
        if (!r.width) continue;
        // A rotated arrow can paint outside the anchor's content box. Check
        // inline text boxes and SVG bounds against the viewport separately.
        const svg=e.querySelector("svg")?.getBoundingClientRect();
        if (r.left < -1 || r.right > innerWidth+1 || (svg && svg.right > innerWidth+1) ||
            (e.clientWidth && e.scrollWidth>e.clientWidth+2 && !svg)) {
          checks.push("clipped "+e.tagName+"." + e.className+" "+e.innerText.slice(0,20));
        }
      }
      // Compare actual line boxes, including when wrapping is necessary.
      const addresses=document.querySelectorAll(".values code,.delta code");
      if (addresses.length!==4) checks.push("missing address pair");
      for (const code of addresses) {
        const mark=code.querySelector("mark");
        const text=code.textContent;
        if (!/^0x[0-9a-f]{40}$/i.test(text) || !mark || !text.endsWith(mark.textContent)) {
          checks.push("missing marked address");
          continue;
        }
        const range=document.createRange();
        range.selectNodeContents(code);
        range.setEndBefore(mark);
        const last=Array.from(range.getClientRects()).at(-1);
        if (!last || last.bottom<=mark.getBoundingClientRect().top) checks.push("isolated address digit");
      }
      const heading=rect("h1");
      const lineHeight=Number.parseFloat(getComputedStyle(document.querySelector("h1")).lineHeight);
      if(heading.height/lineHeight > 3.1) checks.push("headline reflow");
      const logo=rect("header .logo");
      const tools=rect(".tools"), menu=rect(".menu-toggle");
      if (innerWidth < 280) {
        if (logo.right > menu.left+1 || menu.width<40 || tools.top<Math.max(logo.bottom,menu.bottom)-1) {
          checks.push("navigation overlaps the second row");
        }
      } else if (logo.right > tools.left+1 || (menu.width && tools.right>menu.left+1)) {
        checks.push("navigation overlap or wrong order");
      }
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches || document.getAnimations().length) checks.push("unexpected motion");
      if (rect(".actions").bottom > rect(".stage-base").top) checks.push("overlapping controls");
      return checks;
    });
    if(issues.length) fail(width+" "+issues.join(", "));
    if ([192,240,280,320,390,711,911,1440,1920,3840].includes(width)) {
      await page.locator(".optic img").evaluate(i=>i.decode());
      await photo(page,width);
    }
  }
  assert.deepEqual(urls.filter(url=>url.endsWith(".mp4")),[]);
  assert.deepEqual(errors,[]);
  if(problems.length) throw Error(problems.join("\n"));
  console.log(engine,sizes.length,"layouts, keyboard and reduced motion passed");
  await ctx.close();

  const saving=await browser.newPage({viewport:{width:390,height:844}});
  await saving.addInitScript(()=>Object.defineProperty(navigator,"connection",{value:{saveData:true},configurable:true}));
  const videos=[];
  saving.on("request",r=>{if(r.url().endsWith(".mp4")) videos.push(r.url());});
  await saving.goto(base,{waitUntil:"networkidle"});
  assert.deepEqual(videos,[]);
  await saving.getByRole("button",{name:"Play animation"}).press("Enter");
  await saving.waitForFunction(()=>document.querySelector("video").hasAttribute("src"),null,{timeout:5000});
  assert.ok((await saving.locator("video").getAttribute("src")).endsWith("registration-704.mp4"));
  await saving.close();
  console.log(engine,"data saver passed");

  if(engine==="chromium") {
    const film=await browser.newPage({viewport:{width:1330,height:820}});
    film.setDefaultTimeout(9500);
    await film.goto(base);
    const play=film.getByRole("button",{name:"Play animation"});
    const pause=film.getByRole("button",{name:"Pause animation"});
    await pause.waitFor();
    await film.waitForFunction(()=>document.querySelector("video").currentTime>0.1);
    await pause.click();
    await play.waitFor();
    await film.locator("#review").scrollIntoViewIfNeeded();
    await film.evaluate(()=>window.scrollTo(0,0));
    await play.click();
    await pause.waitFor();
    await film.locator("#evidence").scrollIntoViewIfNeeded();
    await film.waitForFunction(()=>document.querySelector("video").paused);
    await film.evaluate(()=>window.scrollTo(0,0));
    await pause.waitFor();
    await film.emulateMedia({reducedMotion:"reduce"});
    await play.waitFor();
    assert.equal(await film.evaluate(()=>document.querySelector("video").paused),true);
    await film.close();
    console.log("Play, pause, offscreen suspension and motion preference changes passed");

    // Test the files selected by the browser, including the actual duration.
    // A partial export can play perfectly until the first missing frame.
    for (const [width,height,dpr,expected,miss] of [
      [320,568,1,704,false],
      [390,844,3,1408,false],
      [3840,2160,1,2304,false],
      [1920,1080,2,1408,true],
    ]) {
      const monitor=await browser.newPage({
        viewport:{width,height},deviceScaleFactor:dpr,reducedMotion:"no-preference",
      });
      let blocked=false;
      if (miss) await monitor.route("**/registration-2304.mp4",route=>{
        blocked=true;
        return route.abort();
      });
      try {
        await monitor.goto(base);
        await monitor.waitForFunction(()=>document.querySelector("video").currentTime>0.1,
          null,{timeout:15000});
        const [w,h,duration]=await monitor.locator("video").evaluate(
          v=>[v.videoWidth,v.videoHeight,v.duration]);
        assert.equal(blocked,miss,"The high-resolution failure path must be exercised");
        assert.equal(w,expected,"Wrong video size for "+width+"px at "+dpr+"x");
        assert.equal(h,w*13/16);
        assert.ok(Math.abs(duration-6.5)<0.01,"Unexpected video duration "+duration);
      } finally {
        await monitor.close();
      }
    }
    console.log("All motion sizes, durations and the playback fallback passed");
  }
} finally {
  await browser.close();
}
