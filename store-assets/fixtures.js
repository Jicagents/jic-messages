// Fictional sample data for store screenshots. Pool company, made-up callers, 555-01xx numbers.
// Nothing here is a real person, number, or client.
const NOW = new Date("2026-12-15T10:42:00-07:00");
const ago = (min) => new Date(NOW.getTime() - min * 60000).toISOString();

const field = (label, value) => ({ label, value });

const messages = [
  {
    id: "7d0a4c1e-2b51-4f0c-9a3e-0c1f5a6b7d01", caller_name: "Priya Raman", caller_phone: "(303) 555-0142", status: "new", urgency: "urgent", created_at: ago(8),
    reason: "Pump is making a loud grinding noise and the water has gone cloudy. Would like a technician today if possible.",
    fields: [field("Name", "Priya Raman"), field("Phone", "(303) 555-0142"), field("Reason for calling", "Pump is making a loud grinding noise and the water has gone cloudy. Would like a technician today if possible."), field("Service address", "Maple Ridge subdivision"), field("Best time to call back", "Anytime before 5 PM")],
  },
  {
    id: "7d0a4c1e-2b51-4f0c-9a3e-0c1f5a6b7d02", caller_name: "Marcus Bell", caller_phone: "(720) 555-0177", status: "new", created_at: ago(41),
    reason: "Wants a quote to resurface the pool deck before spring.",
    fields: [field("Name", "Marcus Bell"), field("Phone", "(720) 555-0177"), field("Reason for calling", "Wants a quote to resurface the pool deck before spring.")],
  },
  {
    id: "7d0a4c1e-2b51-4f0c-9a3e-0c1f5a6b7d03", caller_name: "Elena Vasquez", caller_phone: "(303) 555-0119", status: "new", created_at: ago(95),
    reason: "Asking to move this week's weekly service visit from Thursday to Friday.",
    fields: [field("Name", "Elena Vasquez"), field("Phone", "(303) 555-0119"), field("Reason for calling", "Asking to move this week's weekly service visit from Thursday to Friday.")],
  },
  {
    id: "7d0a4c1e-2b51-4f0c-9a3e-0c1f5a6b7d04", caller_name: "Tom Okafor", caller_phone: "(970) 555-0163", status: "read", created_at: ago(190),
    reason: "Heater will not turn on after the cold snap. Error light is blinking.",
    fields: [field("Name", "Tom Okafor"), field("Phone", "(970) 555-0163"), field("Reason for calling", "Heater will not turn on after the cold snap. Error light is blinking.")],
  },
  {
    id: "7d0a4c1e-2b51-4f0c-9a3e-0c1f5a6b7d05", caller_name: "Grace Lindqvist", caller_phone: "(303) 555-0188", status: "read", created_at: ago(1500),
    reason: "Invoice question: was charged for a chemical delivery that was already included in her plan.",
    fields: [field("Name", "Grace Lindqvist"), field("Phone", "(303) 555-0188"), field("Reason for calling", "Invoice question: was charged for a chemical delivery that was already included in her plan.")],
  },
  {
    id: "7d0a4c1e-2b51-4f0c-9a3e-0c1f5a6b7d06", caller_name: "Dev Patel", caller_phone: "(720) 555-0134", status: "read", created_at: ago(1650),
    reason: "New customer. Would like a weekly cleaning plan for a 15 x 30 ft pool.",
    fields: [field("Name", "Dev Patel"), field("Phone", "(720) 555-0134"), field("Reason for calling", "New customer. Would like a weekly cleaning plan for a 15 x 30 ft pool.")],
  },
];

const me = {
  name: "Morgan Ellis", email: "morgan@bluewaterpool.example", role: "staff",
  organization: { name: "Bluewater Pool Care" }, features: { sms_inbox: false },
};

const team = [
  { id: "t-1", name: "Jordan Reyes", role: "Lead technician", pref: "text", available: true },
  { id: "t-2", name: "Sam Whitaker", role: "Service manager", pref: "app", available: true },
  { id: "t-3", name: "Casey Nguyen", role: "Dispatcher", pref: "call", available: true },
];

const json = (body, status = 200) => ({ status, contentType: "application/json", body: JSON.stringify(body) });

/** Answer every jicagents.com/api/mobile/* request locally. Anything unexpected gets a 404 (never forwarded). */
async function installMocks(page, log = []) {
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    const method = route.request().method();
    if (url.hostname === "jicagents.com") {
      const p = url.pathname;
      log.push(method + " " + p);
      if (p === "/api/mobile/auth") return route.fulfill(json({ access: "morgan@bluewaterpool.example|bluewater-pool-care|staff|9999999999|access|sig", refresh: "morgan@bluewaterpool.example|bluewater-pool-care|staff|9999999999|refresh|sig" }));
      if (p === "/api/mobile/me") return route.fulfill(json({ me }));
      if (p === "/api/mobile/messages") return route.fulfill(json({ messages }));
      if (p === "/api/mobile/message") {
        const m = messages.find((x) => x.id === url.searchParams.get("id"));
        return route.fulfill(m ? json({ message: { ...m, message_text: m.reason, note: m.note || "" } }) : json({ error: "not found" }, 404));
      }
      if (p === "/api/mobile/team") return route.fulfill(json({ team }));
      if (["/api/mobile/message-read", "/api/mobile/note", "/api/mobile/prefs", "/api/mobile/device", "/api/mobile/message-redirect"].includes(p)) return route.fulfill(json({ ok: true }));
      if (p === "/api/mobile/schedule") return route.fulfill(json({ shifts: [] }));
      return route.fulfill(json({ error: "fixture: not mocked" }, 404));
    }
    if (url.hostname === "127.0.0.1" || url.hostname === "localhost") return route.continue();
    // No other network at all (fonts, analytics, anything).
    return route.abort();
  });
  return log;
}

module.exports = { NOW, messages, me, team, installMocks };
