// Compose store graphics from raw captures: captioned screenshots + header banner.
// Usage: NODE_PATH=<dir with playwright-core> node compose.js <rawDir1179> <iconPng> <outDir>
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");
const [RAW, ICON, OUT] = process.argv.slice(2);
const FONT = "Inter, 'Helvetica Neue', Arial, sans-serif";
const b64 = (f) => "data:image/png;base64," + fs.readFileSync(f).toString("base64");

const CAPTIONS = [
  ["02-inbox", "Every message, the moment it\u2019s taken"],
  ["03-message-detail", "Caller, number and reason at a glance"],
  ["04-message-actions", "Add a note or send it to a teammate"],
  ["07-notifications", "Choose how you get alerted"],
  ["06-app-security", "Locked with Face ID, Touch ID or passcode"],
  ["01-signin", "Sign in with your JIC Agents account"],
];

function captionHtml(W, H, img, text) {
  const k = W / 1179;
  const capH = Math.round(H * 0.178), margin = Math.round(H * 0.024);
  const imgH = H - capH - margin, imgW = Math.round(imgH * (W / H)), bez = Math.round(14 * k);
  return '<!doctype html><meta charset="utf-8"><style>' +
    "html,body{margin:0;width:" + W + "px;height:" + H + "px;overflow:hidden;font-family:" + FONT + "}" +
    "body{background:radial-gradient(1100px 900px at 85% 0%,rgba(0,199,199,.30),transparent 60%),radial-gradient(1000px 900px at 0% 100%,rgba(70,226,221,.16),transparent 60%),linear-gradient(180deg,#0B2A47 0%,#061D32 55%,#04152A 100%);position:relative}" +
    ".cap{position:absolute;left:0;right:0;top:0;height:" + capH + "px;display:flex;align-items:center;justify-content:center;text-align:center;padding:0 " + Math.round(90 * k) + "px;box-sizing:border-box}" +
    ".cap span{color:#F2F7FB;font-weight:800;font-size:" + Math.round(88 * k) + "px;line-height:1.1;letter-spacing:-.5px}" +
    ".cap b{color:#46E2DD}" +
    ".ph{position:absolute;left:" + Math.round((W - imgW) / 2 - bez) + "px;top:" + (capH - bez) + "px;width:" + imgW + "px;height:" + imgH + "px;padding:" + bez + "px;background:#02080F;border-radius:" + Math.round(96 * k) + "px;box-shadow:0 0 0 " + Math.round(3 * k) + "px #2A5A85,0 " + Math.round(40 * k) + "px " + Math.round(110 * k) + "px rgba(0,0,0,.55),0 0 " + Math.round(160 * k) + "px rgba(0,199,199,.18)}" +
    ".ph img{width:100%;height:100%;display:block;border-radius:" + Math.round(82 * k) + "px}" +
    '</style><div class="cap"><span>' + text + '</span></div><div class="ph"><img src="' + img + '"></div>';
}

function headerHtml(shots) {
  const W = 3840, H = 1646;
  const pw = 520, ph = Math.round(pw * 2556 / 1179), bez = 16;
  const phone = (img, left, top) => '<div class="phone" style="left:' + left + "px;top:" + top + 'px"><img src="' + img + '"></div>';
  return '<!doctype html><meta charset="utf-8"><style>' +
    "html,body{margin:0;width:" + W + "px;height:" + H + "px;overflow:hidden;font-family:" + FONT + ";color:#F2F7FB}" +
    "body{position:relative;background:radial-gradient(1500px 1300px at 78% 40%,rgba(0,199,199,.28),transparent 62%),radial-gradient(1200px 900px at 8% 105%,rgba(70,226,221,.14),transparent 60%),linear-gradient(120deg,#0B2A47 0%,#061D32 50%,#04152A 100%)}" +
    ".arc{position:absolute;border-radius:50%;border:6px solid rgba(70,226,221,.10)}" +
    ".left{position:absolute;left:300px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center}" +
    ".icon{width:300px;height:300px;border-radius:67px;box-shadow:0 30px 80px rgba(0,0,0,.5),0 0 0 4px rgba(255,255,255,.08);display:block}" +
    "h1{margin:56px 0 0;font-size:330px;line-height:1;font-weight:800;letter-spacing:-6px}" +
    ".tag{margin-top:34px;font-size:124px;line-height:1.1;font-weight:600;color:#46E2DD;letter-spacing:-1px}" +
    ".chips{display:flex;gap:28px;margin-top:70px}" +
    ".chip{font-size:58px;font-weight:600;padding:20px 44px;border-radius:999px;background:rgba(255,255,255,.07);border:3px solid rgba(70,226,221,.45);color:#F2F7FB}" +
    ".phone{position:absolute;width:" + pw + "px;height:" + ph + "px;padding:" + bez + "px;background:#02080F;border-radius:96px;box-shadow:0 0 0 4px #2A5A85,0 50px 120px rgba(0,0,0,.55)}" +
    ".phone img{width:100%;height:100%;display:block;border-radius:80px}" +
    '</style><div class="arc" style="width:1500px;height:1500px;left:2150px;top:73px"></div><div class="arc" style="width:1150px;height:1150px;left:2325px;top:248px"></div>' +
    '<div class="left"><img class="icon" src="' + shots.icon + '"><h1>JIC Reach</h1><div class="tag">Messages from your JIC line</div>' +
    '<div class="chips"><span class="chip">Instant alerts</span><span class="chip">One-tap callback</span><span class="chip">Locked with Face ID</span></div></div>' +
    phone(shots.detail, 2480, 330) + phone(shots.inbox, 3010, 130);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const br = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const render = async (html, W, H, file) => {
    const p = await (await br.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })).newPage();
    await p.setContent(html, { waitUntil: "load" });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(300);
    await p.screenshot({ path: file });
    await p.close();
    console.log("wrote", file);
  };
  for (const [dir, W, H] of [[RAW + "-1179x2556", 1179, 2556], [RAW + "-1206x2622", 1206, 2622]]) {
    const outDir = path.join(OUT, "captioned-" + W + "x" + H);
    fs.mkdirSync(outDir, { recursive: true });
    let n = 1;
    for (const [name, text] of CAPTIONS) {
      await render(captionHtml(W, H, b64(path.join(dir, name + ".png")), text), W, H, path.join(outDir, String(n++).padStart(2, "0") + "-" + name.replace(/^\d+-/, "") + ".png"));
    }
  }
  const raw = RAW + "-1179x2556";
  await render(headerHtml({ icon: b64(ICON), inbox: b64(path.join(raw, "02-inbox.png")), detail: b64(path.join(raw, "03-message-detail.png")) }), 3840, 1646, path.join(OUT, "header-3840x1646.png"));
  await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
