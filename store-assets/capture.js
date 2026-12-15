// Capture real JIC Reach screens from the web export with mocked API data.
// Usage: NODE_PATH=<dir with playwright-core> node capture.js <outDir> <cssWidth> <cssHeight> [baseUrl]
// Build the export first:  JIC_STORE_FIXTURES=1 npx expo export -p web --output-dir <dir>, then node serve.js <dir> 8099
const { chromium } = require("playwright-core");
const fs = require("fs");
const { installMocks, NOW } = require("./fixtures");

const [outDir, W, H, BASE = "http://127.0.0.1:8099"] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4]), process.argv[5]];
fs.mkdirSync(outDir, { recursive: true });

const { STATUS_BAR: statusBar, CSS } = require("./chrome-parts");
const TOP = W >= 400 ? 62 : 59; // iPhone safe-area top inset for 402 / 393 pt wide screens
const BOTTOM = 34;
const STATUS_BAR = statusBar(TOP);

(async () => {
  const br = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const ctx = await br.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 3, timezoneId: "America/Denver", locale: "en-US", colorScheme: "dark", hasTouch: true });
  const page = await ctx.newPage();
  const log = [];
  await installMocks(page, log);
  await page.clock.setFixedTime(NOW);
  await page.addInitScript(([bar, css, top, bottom]) => {
    // iPhone safe-area insets, read by store-assets/shims/safe-area-context.tsx
    window.__FX_INSETS = { top, bottom, left: 0, right: 0 };
    window.addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s);
      const d = document.createElement("div"); d.innerHTML = bar; document.body.append(...d.children);
    });
  }, [STATUS_BAR, CSS, TOP, BOTTOM]);
  page.on("pageerror", (e) => console.log("pageerror", e.message));

  const shot = async (name, settle = 900) => {
    await page.waitForTimeout(settle);
    await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
    await page.screenshot({ path: outDir + "/" + name + ".png" });
    console.log("saved", name);
  };

  // 1. Sign in (blank session, fake email typed in)
  await page.goto(BASE + "/");
  await page.getByPlaceholder("you@yourpractice.com").fill("morgan@bluewaterpool.example");
  await page.getByPlaceholder("Password").fill("fixture-password");
  await shot("01-signin");

  // 2. Inbox
  await page.getByText("Sign In", { exact: true }).click();
  await page.getByText("Priya Raman").first().waitFor({ timeout: 10000 });
  await shot("02-inbox", 1200);

  // 3. Message detail
  await page.getByText("Priya Raman").first().click();
  await page.getByText(/grinding noise/).first().waitFor({ timeout: 10000 });
  await shot("03-message-detail", 1200);
  // 4. Note + redirect to a teammate (scrolled to the actions)
  await page.getByPlaceholder("Add a note for your team").fill("Pump noise since this morning. Sending Jordan to look at it today.");
  await page.getByText("Choose a teammate").first().click();
  await page.getByText("Jordan Reyes").first().click();
  await page.waitForTimeout(500);
  fs.writeFileSync(outDir + "/dom-actions.txt", await page.evaluate(() => document.body.innerText));
  // Save the note, wait for the toast to clear, then scroll so the Call button sits just under the header.
  await page.getByText("Save", { exact: true }).first().click();
  await page.waitForTimeout(3600);
  await page.evaluate((targetTop) => {
    const call = [...document.querySelectorAll("div")].find((d) => d.textContent === "Call Priya" || d.innerText === "Call Priya");
    const box = [...document.querySelectorAll("div")].find((d) => d.scrollHeight > d.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(d).overflowY));
    if (call && box) box.scrollTop += call.getBoundingClientRect().top - targetTop;
  }, TOP + 106);
  await shot("04-message-actions", 800);

  // 5. Settings
  await page.goto(BASE + "/settings");
  await page.getByText("Morgan Ellis").first().waitFor({ timeout: 10000 });
  await shot("05-settings", 1000);

  // 6. App Security (Face ID / Touch ID lock)
  await page.getByText("App Security", { exact: true }).first().click();
  await page.getByText("Lock after being away").first().waitFor({ timeout: 10000 });
  await shot("06-app-security", 800);
  fs.writeFileSync(outDir + "/dom-security.txt", await page.evaluate(() => document.body.innerText));

  // 7. Notifications
  await page.goto(BASE + "/notifications");
  await page.waitForTimeout(1200);
  await shot("07-notifications", 800);
  fs.writeFileSync(outDir + "/dom-notif.txt", await page.evaluate(() => document.body.innerText));

  // 8. Priority alerts
  await page.goto(BASE + "/priority-alerts");
  await page.waitForTimeout(1200);
  await shot("08-priority-alerts", 800);
  fs.writeFileSync(outDir + "/dom-prio.txt", await page.evaluate(() => document.body.innerText));

  await br.close();
  console.log(log.join("\n"));
})().catch((e) => { console.error(e); process.exit(1); });


