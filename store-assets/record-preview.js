/* global Buffer */
// Record a short app-preview walkthrough (886x1920) of the mocked app via CDP screencast, then build an mp4 with ffmpeg.
// Usage: NODE_PATH=<dir with playwright-core> node record-preview.js <outMp4> [baseUrl]
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { installMocks, NOW } = require("./fixtures");

const OUT = process.argv[2], BASE = process.argv[3] || "http://127.0.0.1:8099";
const W = 393, H = 852, DSF = 886 / 393;
const TOP = 59, BOTTOM = 34;
const tmp = fs.mkdtempSync("/tmp/jicprev-");
// Reuse the status bar / insets setup from capture.js
const { STATUS_BAR, CSS } = require("./chrome-parts");

(async () => {
  const br = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const ctx = await br.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF, timezoneId: "America/Denver", locale: "en-US", colorScheme: "dark", hasTouch: true });
  const page = await ctx.newPage();
  await installMocks(page, []);
  await page.clock.setFixedTime(NOW);
  await page.addInitScript(([bar, css, top, bottom]) => {
    window.__FX_INSETS = { top, bottom, left: 0, right: 0 };
    window.addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s);
      const d = document.createElement("div"); d.innerHTML = bar; document.body.append(...d.children);
    });
  }, [STATUS_BAR(TOP), CSS, TOP, BOTTOM]);

  const cdp = await ctx.newCDPSession(page);
  const frames = []; // {file, t}
  let n = 0;
  cdp.on("Page.screencastFrame", async (f) => {
    const file = path.join(tmp, "f" + String(n++).padStart(6, "0") + ".jpg");
    fs.writeFileSync(file, Buffer.from(f.data, "base64"));
    // Skip the occasional half-rendered frame during route changes (status bar only, ~4 KB; real screens are 7 KB+).
    if (fs.statSync(file).size < 6000) return fs.unlinkSync(file);
    frames.push({ file, t: f.metadata.timestamp });
    cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });

  await page.goto(BASE + "/");
  await page.getByPlaceholder("you@yourpractice.com").waitFor();
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 886, maxHeight: 1921, everyNthFrame: 1 });
  const wait = (ms) => page.waitForTimeout(ms);

  await wait(1500);
  await page.getByPlaceholder("you@yourpractice.com").click();
  await page.keyboard.type("morgan@bluewaterpool.example", { delay: 45 });
  await page.getByPlaceholder("Password").click();
  await page.keyboard.type("fixture-password", { delay: 45 });
  await wait(700);
  await page.getByText("Sign In", { exact: true }).click();
  await page.getByText("Priya Raman").first().waitFor();
  await wait(2200);
  await page.mouse.move(200, 500);
  for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 140); await wait(260); }
  await wait(900);
  for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, -140); await wait(200); }
  await wait(500);
  await page.getByText("Priya Raman").first().click();
  await page.getByText(/grinding noise/).first().waitFor();
  await wait(2200);
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 120); await wait(220); }
  await wait(600);
  await page.getByPlaceholder("Add a note for your team").click();
  await page.keyboard.type("Sending Jordan to look at it today.", { delay: 40 });
  await wait(500);
  await page.getByText("Save", { exact: true }).first().click();
  await wait(1200);
  await page.getByText("Choose a teammate").first().click();
  await wait(700);
  await page.getByText("Jordan Reyes").first().click();
  await wait(2200);
  await page.getByText("\u2039").first().click();
  await wait(1200);
  await page.getByText("Settings", { exact: true }).last().click();
  await page.getByText("Morgan Ellis").first().waitFor();
  await wait(1800);
  await page.getByText("App Security", { exact: true }).first().click();
  await page.getByText("Lock after being away").first().waitFor();
  await wait(2800);
  await cdp.send("Page.stopScreencast");
  await br.close();

  // concat list: each frame lasts until the next one; hold the last frame 1s
  let list = "";
  frames.forEach((f, i) => {
    const dur = i < frames.length - 1 ? Math.max(0.016, frames[i + 1].t - f.t) : 1.0;
    list += "file '" + f.file + "'\nduration " + dur.toFixed(4) + "\n";
  });
  list += "file '" + frames[frames.length - 1].file + "'\n";
  fs.writeFileSync(path.join(tmp, "list.txt"), list);
  const r = spawnSync("ffmpeg", ["-y", "-f", "concat", "-safe", "0", "-i", path.join(tmp, "list.txt"), "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-shortest", "-vf", "fps=30,scale=886:1920:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-profile:v", "high", "-crf", "18", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", OUT], { encoding: "utf8" });
  console.log("frames", frames.length, "ffmpeg exit", r.status, r.status ? r.stderr.slice(-600) : "");
})().catch((e) => { console.error(e); process.exit(1); });
