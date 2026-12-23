import test from "node:test";
import assert from "node:assert/strict";
import { Council, capital, LAWS, TOPICS } from "../js/council.js";
const A = { name: "A", choices: 5, fields: 8, steps: 1, mainButtons: 2, buttonHeight: 32, buttonColor: "#8fa3b8", buttonTextColor: "#ffffff" };
const B = { ...A, name: "B", choices: 2, fields: 1, steps: 3, mainButtons: 1, buttonHeight: 48, buttonColor: "#1f5c4d" };
const verdict = () => ({ question: "A or B?", decision: "B", fixes: ["x"], testNext: "Ask one person", positions: [["grouping", "proximity"], ["effort", "tesler"], ["familiarity", "jakob"]].map(([judge, law]) => ({ judge, law, says: "Because." })) });
test("contrast matches WCAG reference values", () => { assert.equal(Council.contrast("#000000", "#ffffff"), 21); assert.equal(Council.contrast("#777777", "#ffffff"), 4.47); assert.equal(Council.contrast("#767676", "#ffffff"), 4.54); });
test("each measure picks the right side", () => assert.deepEqual(Council.measureScreens(A, B).rows.map((r) => r.better), ["B", "B", "A", "B", "B", "B"]));
test("equal comfort counts as a tie", () => assert.equal(Council.measureScreens({ ...A, buttonHeight: 44 }, { ...B, buttonHeight: 80 }).rows[4].better, "same"));
test("bad numbers are refused", () => { for (const v of ["", 0, 1.5, 999, null]) assert.equal(Council.measureScreens({ ...A, choices: v }, B).ok, false); });
test("groups: duplicates refused, sizes flagged", () => { assert.equal(Council.checkGroups([{ name: "x", items: ["a", "A"] }]).ok, false); const r = Council.checkGroups([{ name: "x", items: [..."abcdefgh"] }, { name: "y", items: ["z"] }]); assert.deepEqual(r.notes.map((n) => n.law), ["miller", "proximity"]); });
test("verdict needs three judges and laws from their own shelf", () => {
  assert.equal(Council.readVerdict(verdict()).ok, true);
  const wrong = verdict(); wrong.positions[0].law = "hick"; assert.match(Council.readVerdict(wrong).reason, /belongs to the Effort judge/);
  const fake = verdict(); fake.positions[1].law = "made-up"; assert.match(Council.readVerdict(fake).reason, /not a law/);
  const two = verdict(); two.positions.pop(); assert.equal(Council.readVerdict(two).ok, false);
});
test("every question cites a real law", () => { for (const t of Object.values(TOPICS)) for (const [, id] of t.questions) assert.ok(LAWS.some((l) => l.id === id)); });
import { EXAMPLES } from "../js/examples.js";
test("every example is valid, and its sketch matches its numbers", () => { for (const x of Object.values(EXAMPLES)) { assert.ok(Council.checkGroups(x.group.groups).ok); assert.ok(Council.measureScreens(x.compare.a, x.compare.b).ok); for (const k of ["a", "b"]) { const n = x.compare[k], w = x.compare.sketch[k]; assert.equal(w.buttons.length, n.mainButtons); assert.ok(w.fields.length >= Math.ceil(n.fields / n.steps)); assert.equal(w.links.length + (w.options?.length || 0), Math.min(12, n.choices - n.mainButtons)); } } });
test("a colon is followed by a capital", () => { assert.equal(capital("Order: dish, tỉ lệ 4.5:1, kết luận: đổi màu"), "Order: Dish, tỉ lệ 4.5:1, kết luận: Đổi màu"); });
import { readFileSync } from "node:fs";
test("each judge's instructions carry its laws word for word", () => {
  const { tools } = JSON.parse(readFileSync(new URL("../ux_council.network.json", import.meta.url)));
  for (const l of LAWS) { const text = tools.find((a) => a.name === `${l.judge}_judge`).instructions; assert.ok(text.includes(`${l.id} (${l.name}): ${l.says} Use: ${l.use} Limit: ${l.limit}`), l.id); }
});
import { patientFetch } from "../js/patient-fetch.js";
test("a busy provider is asked again, a used-up day is not", async () => {
  const real = globalThis.fetch; let calls = 0;
  try {
    globalThis.fetch = async () => (++calls < 3 ? new Response("busy", { status: 503 }) : new Response("ok"));
    assert.equal((await patientFetch("x", {}, [1, 1, 1])).status, 200); assert.equal(calls, 3);
    calls = 0; globalThis.fetch = async () => (calls++, new Response("free-models-per-day", { status: 429 }));
    assert.equal((await patientFetch("x", {}, [1, 1, 1])).status, 429); assert.equal(calls, 1);
    const stop = new AbortController(); globalThis.fetch = async () => new Response("", { status: 503 });
    setTimeout(() => stop.abort(new Error("late")), 5);
    await assert.rejects(patientFetch("x", { signal: stop.signal }, [5000]), /late/);
  } finally { globalThis.fetch = real; }
});
