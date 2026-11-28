import assert from "node:assert/strict";
import test from "node:test";
import { MAX_REPLY, replyProblem, smsInboxEnabled, smsThreadIdFromData, smsThreadUrl, threadTitle } from "./smsInbox.ts";

const ID = "11111111-1111-4111-8111-111111111111";

test("the Texts tab needs the server's owner flag", () => {
  assert.equal(smsInboxEnabled(null), false);
  assert.equal(smsInboxEnabled({}), false);
  assert.equal(smsInboxEnabled({ features: {} }), false);
  assert.equal(smsInboxEnabled({ features: { sms_inbox: "yes" } }), false);
  assert.equal(smsInboxEnabled({ features: { sms_inbox: false } }), false);
  assert.equal(smsInboxEnabled({ features: { sms_inbox: true } }), true);
});

test("push opens read data.smsThreadId and only accept a UUID", () => {
  assert.equal(smsThreadIdFromData({ smsThreadId: ` ${ID} ` }), ID);
  assert.equal(smsThreadIdFromData({ smsThreadId: "abc" }), null);
  assert.equal(smsThreadIdFromData({ messageId: ID }), null);
  assert.equal(smsThreadIdFromData(null), null);
});

test("thread url encodes the id", () => {
  assert.equal(smsThreadUrl("a b"), "https://jicagents.com/api/mobile/sms-thread?id=a%20b");
});

test("reply box rules", () => {
  assert.equal(replyProblem("hello", false), "");
  assert.match(replyProblem("   ", false), /Type a message/);
  assert.match(replyProblem("x".repeat(MAX_REPLY + 1), false), /under/);
  assert.match(replyProblem("hello", true), /STOP/);
});

test("thread title prefers a saved name, else the formatted number", () => {
  const fmt = (n: string) => `fmt(${n})`;
  assert.equal(threadTitle({ contact_name: " Sam ", contact_number: "+13035550100" }, fmt), "Sam");
  assert.equal(threadTitle({ contact_name: null, contact_number: "+13035550100" }, fmt), "fmt(+13035550100)");
});
