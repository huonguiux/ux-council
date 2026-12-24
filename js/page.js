// The page: three rooms, one shared state, and the methods that both the page's own
// controls and the agents call.
import { Council, JUDGES, TOPICS, capital } from "./council.js";
import { EXAMPLES } from "./examples.js";

const $ = (s, root = document) => root.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids.filter((k) => k !== null && k !== undefined));
  return node;
};
const copy = (v) => JSON.parse(JSON.stringify(v));

const fresh = (id, room) => { const { title, ...rooms } = copy(EXAMPLES[id]); return { room, example: id, ...rooms, verdict: null }; };

const FIELDS = [["choices", "Choices competing at once"], ["fields", "Fields to fill in"], ["steps", "Steps to finish"], ["mainButtons", "Main buttons"], ["buttonHeight", "Main button height, px"]];

const PROMPTS = {
  group: "Please group the items on my board for my goal, and tell me what the judges disagree about.",
  compare: "Which version fits my goal better, A or B? Let the judges argue it out, then decide.",
  feedback: "Help me turn this comment into questions I can send back.",
};

export class Page {
  static state = fresh("food", "group");
  static KEY = "ux-council-work";

  /** Keep the work in this tab, so a reload loses nothing. */
  static keep() {
    try { sessionStorage.setItem(Page.KEY, JSON.stringify(Page.state)); } catch { /* The page works without it. */ }
  }

  /** Open a link such as #clinic-compare, or else the work this tab had before a reload. */
  static restore() {
    const [example, room] = location.hash.slice(1).split("-");
    if (Object.hasOwn(EXAMPLES, example) && Object.hasOwn(PROMPTS, room)) {
      history.replaceState(null, "", location.pathname + location.search);
      Page.state = fresh(example, room);
      return;
    }
    try {
      const s = JSON.parse(sessionStorage.getItem(Page.KEY));
      if (s && Object.hasOwn(PROMPTS, s.room) && Council.checkGroups(s.group.groups).ok && Council.measureScreens(s.compare.a, s.compare.b).ok && Council.readQuestions(s.feedback.questions).ok && Object.hasOwn(TOPICS, s.feedback.topic)) Page.state = s;
    } catch { /* Start with the example. */ }
  }
  static history = [];

  // ---- What the agents and the page both call ----

  static getState() {
    const s = copy(Page.state);
    return { openRoom: s.room, isExample: Boolean(s.example), exampleProduct: s.example ? EXAMPLES[s.example].title : null, group: { ...s.group, check: Council.checkGroups(s.group.groups) }, compare: { goal: s.compare.goal, ...Council.measureScreens(s.compare.a, s.compare.b) }, feedback: { ...s.feedback, topicLabel: TOPICS[s.feedback.topic].label }, latestVerdict: s.verdict };
  }

  /**
   * Make one change that can be undone. `note` tells the visitor what changed. Changes the
   * council makes in a row share one message, and its Undo takes all of them back.
   */
  static change(room, fn, note = "", byCouncil = false) {
    Page.history.push(copy(Page.state));
    if (Page.history.length > 40) Page.history.shift();
    fn(Page.state);
    if (room) Page.state.room = room;
    Page.render();
    const row = byCouncil && Page.councilRow ? Page.councilRow : { steps: 0, notes: [] };
    row.steps += 1;
    row.notes.push(note);
    Page.councilRow = byCouncil ? row : null;
    Page.say(row.notes.join(" "), { undo: row.steps, stay: byCouncil });
  }

  static undo(steps) {
    for (let n = 0; n < steps && Page.history.length; n++) Page.state = Page.history.pop();
    Page.councilRow = null;
    Page.render();
    Page.say("Undone.");
    $("[role=tab][aria-selected=true]").focus();
  }

  static loadExample(id) {
    Page.change(null, () => { Page.state = fresh(id, Page.state.room); }, `Now showing the ${EXAMPLES[id].title.toLowerCase()}.`);
  }

  static setGroups({ groups, goal }) {
    const read = Council.readGroups(groups);
    if (!read.ok) return read;
    // The council may move items, never lose or invent them.
    const key = (gs) => gs.flatMap((g) => g.items).map((i) => i.toLowerCase());
    const before = key(Page.state.group.groups), after = key(read.groups);
    const missing = before.filter((i) => !after.includes(i)), extra = after.filter((i) => !before.includes(i));
    if (missing.length || extra.length) return { ok: false, reason: `The board must keep the same items.${missing.length ? ` Missing: ${missing.join(", ")}.` : ""}${extra.length ? ` Not on the board: ${extra.join(", ")}.` : ""}` };
    Page.change("group", (s) => { s.group.groups = read.groups; if (goal) s.group.goal = goal; }, "The council regrouped your board.", true);
    return { ok: true, ...Council.checkGroups(read.groups) };
  }

  static setItems({ items, goal }, byCouncil = true) {
    const read = Council.readGroups([{ name: "", items }]);
    if (!read.ok) return read;
    Page.change("group", (s) => { s.group.groups = read.groups; s.example = null; if (goal) s.group.goal = goal; }, byCouncil ? "The council put your items on the board." : "Your items are on the board.", byCouncil);
    return { ok: true, itemCount: read.groups[0].items.length };
  }

  static setScreens({ a, b, goal }) {
    const m = Council.measureScreens(a, b);
    if (!m.ok) return m;
    Page.change("compare", (s) => { s.compare.a = m.a; s.compare.b = m.b; s.compare.sketch = null; s.example = null; if (goal) s.compare.goal = goal; }, "The council filled in both versions.", true);
    return m;
  }

  static setQuestions({ comment, questions }) {
    const read = Council.readQuestions(questions);
    if (!read.ok) return read;
    Page.change("feedback", (s) => { s.feedback.questions = read.questions; if (comment) s.feedback.comment = comment; }, "The council wrote new questions.", true);
    return { ok: true, reply: Page.replyText() };
  }

  static showVerdict(input) {
    const read = Council.readVerdict(input);
    if (!read.ok) return read;
    // The page adds what it measured itself, so the council cannot overlook it.
    const v = read.verdict;
    let open = null;
    if (v.chosen) {
      const m = Council.measureScreens(Page.state.compare.a, Page.state.compare.b);
      open = Council.openPoints(m, v.chosen);
      v.measured = m.problems[v.chosen];
      v.otherIsAhead = open.otherIsAhead;
      // A "fix" for something the chosen version already does well is no fix.
      v.fixes = v.fixes.filter((f) => open.ids.includes(f.about));
      const sides = v.positions.map((p) => p.favors);
      v.votes = sides.every(Boolean) ? { A: sides.filter((x) => x === "A").length, B: sides.filter((x) => x === "B").length } : null;
      if (v.votes && (!v.votes.A || !v.votes.B)) v.disagreement = "";
    }
    v.fixes = v.fixes.map((f) => f.change);
    Page.change(null, (s) => { s.verdict = read.verdict; }, "The council has a verdict.", true);
    return { ok: true, shown: true, fixesShown: v.fixes, alsoShown: v.measured, votes: v.votes ?? null };
  }

  static replyText() {
    return `Thanks for looking. So I fix the right thing, could you tell me:\n${Page.state.feedback.questions.map((q, i) => `${i + 1}. ${q.text}`).join("\n")}`;
  }

  // ---- Drawing ----

  /** Show a short message at the bottom. It leaves by itself unless `stay` is set. */
  static say(text, { undo = 0, stay = false } = {}) {
    const toast = $("#toast");
    clearTimeout(Page.timer);
    $("#say").textContent = capital(text);
    toast.classList.toggle("shown", Boolean(text));
    $("#undo").hidden = !undo;
    $("#view").hidden = !(undo && stay && Page.state.verdict);
    $("#undo").onclick = () => Page.undo(undo);
    const leave = () => { Page.timer = setTimeout(() => (toast.matches(":hover, :focus-within") ? leave() : Page.say("")), 8000); };
    if (text && !stay) leave();
  }

  static render() {
    const s = Page.state;
    Page.keep();
    for (const tab of document.querySelectorAll("[role=tab]")) {
      const on = tab.dataset.room === s.room;
      tab.setAttribute("aria-selected", on);
      tab.tabIndex = on ? 0 : -1;
      $(`#room-${tab.dataset.room}`).hidden = !on;
    }
    $("#example").value = s.example || "";
    Page.drawGroup(s.group);
    Page.drawCompare(s.compare);
    Page.drawFeedback(s.feedback);
    Page.drawVerdict(s.verdict);
  }

  static drawGroup({ goal, groups }) {
    $("#group-goal").value = goal;
    const board = $("#board");
    board.classList.toggle("single", groups.length === 1);
    const label = (g, i) => g.name || (groups.length === 1 ? "Not grouped yet" : `Group ${i + 1}`);
    board.replaceChildren(...groups.map((g, gi) => {
      const name = el("input", { value: g.name, placeholder: label(g, gi), ariaLabel: `Name of group ${gi + 1}`, className: "group-name", maxLength: 60 });
      name.onchange = () => Page.change("group", (s) => { s.group.groups[gi].name = name.value.trim(); });
      const list = el("ul", {}, ...g.items.map((item, ii) => {
        const move = el("select", { ariaLabel: `Move ${item}` }, el("option", { value: "", textContent: "Move" }), ...groups.map((o, oi) => (oi === gi ? null : el("option", { value: oi, textContent: `to ${label(o, oi)}` }))), el("option", { value: "new", textContent: "to a new group" }));
        move.onchange = () => Page.change("group", (s) => {
          const [moved] = s.group.groups[gi].items.splice(ii, 1);
          if (move.value === "new") s.group.groups.push({ name: "", items: [moved] });
          else s.group.groups[+move.value].items.push(moved);
          s.group.groups = s.group.groups.filter((x) => x.items.length);
        }, `Moved “${item}” to ${move.value === "new" ? "a new group" : `“${label(groups[+move.value], +move.value)}”`}.`);
        return el("li", {}, el("span", { textContent: item }), move);
      }));
      return el("section", { className: "pile" }, name, list);
    }));
    const c = Council.checkGroups(groups);
    Page.drawNotes($("#group-notes"), c.ok ? c.notes : [{ lawName: "", text: c.reason }], "Nothing to flag. Ask the council whether the order suits your goal.");
  }

  static drawNotes(node, notes, none) {
    node.replaceChildren(...(notes.length ? notes.map((n) => el("li", {}, n.text, " ", el("cite", { textContent: n.lawName }))) : [el("li", { textContent: none })]));
  }

  static drawCompare({ goal, a, b, sketch }) {
    $("#compare-goal").value = goal;
    const m = Council.measureScreens(a, b);
    for (const [key, screen] of [["a", a], ["b", b]]) {
      const box = $(`#screen-${key}`);
      const set = (field, value) => {
        const next = { ...Page.state.compare[key], [field]: value };
        const read = Council.readScreen(next, `Version ${key.toUpperCase()}`);
        if (!read.ok) { Page.say(read.reason); return Page.render(); }
        Page.change("compare", (s) => { s.compare[key] = read.screen; }, `Version ${key.toUpperCase()} updated.`);
      };
      const input = (field, text, type) => {
        const i = el("input", { type, value: screen[field] });
        i.onchange = () => set(field, type === "number" ? Number(i.value) : i.value);
        return el("label", {}, el("span", { textContent: text }), i);
      };
      box.replaceChildren(
        el("h3", { textContent: `Version ${key.toUpperCase()}` }), Page.wireframe(screen, sketch?.[key]),
        input("name", "Short name", "text"), ...FIELDS.map(([f, t]) => input(f, t, "number")),
        input("buttonColor", "Button colour", "color"), input("buttonTextColor", "Button text colour", "color"));
    }
    $("#measures").replaceChildren(...m.rows.map((r) => {
      const cell = (v, side) => el("td", { className: r.better === side ? "ahead" : "" }, String(v), r.better === side ? el("span", { className: "tick", textContent: "ahead" }) : null);
      return el("tr", {}, el("th", { scope: "row" }, r.measure, el("small", { textContent: r.note })), cell(r.a, "A"), cell(r.b, "B"), el("td", { className: "law" }, r.lawName));
    }));
  }

  /** Draw a screen from its numbers: real button height and colours, one line per field. */
  static wireframe(s, words = {}) {
    const f = el("div", { className: "wire", role: "img", ariaLabel: `Sketch of ${s.name}: ${s.fields} fields, ${s.choices} choices, ${s.mainButtons} main buttons` });
    const many = (n, max, draw) => Array.from({ length: Math.min(Math.max(n, 0), max) }, (_, i) => draw(i));
    f.append(el("strong", { textContent: words.title || s.name }));
    f.append(...many(Math.ceil(s.fields / s.steps), 9, (i) => el("i", { className: "w-field", textContent: words.fields?.[i] || "" })));
    const buttons = many(s.mainButtons, 3, (i) => {
      const btn = el("b", { textContent: words.buttons?.[i] || "Continue" });
      Object.assign(btn.style, { height: `${s.buttonHeight}px`, background: s.buttonColor, color: s.buttonTextColor });
      return btn;
    });
    // Choices made on this screen look like buttons. Only what leads elsewhere is underlined.
    const rest = Math.min(Math.max(s.choices - s.mainButtons, 0), 12);
    const chips = (words.options || []).slice(0, rest);
    const options = el("div", { className: chips.length > 3 ? "w-options many" : "w-options" }, ...chips.map((t) => el("span", { textContent: t })));
    f.append(...(words.optionsFirst ? [options, ...buttons] : [...buttons, options]));
    f.append(el("div", { className: "w-links" }, ...many(rest - chips.length, 12, (i) => (words.links?.[i] ? el("u", { textContent: words.links[i] }) : el("i")))));
    if (s.steps > 1) f.append(el("small", { textContent: `Step 1 of ${s.steps}` }));
    return f;
  }

  static drawFeedback(f) {
    $("#comment").value = f.comment;
    $("#topic").value = f.topic;
    $("#questions").replaceChildren(...f.questions.map((q) => el("li", {}, q.text, " ", el("cite", { textContent: q.lawName }))));
    $("#reply").value = Page.replyText();
  }

  static voteText(v) {
    const forIt = v.votes[v.chosen];
    if (forIt === 3) return `All three judges prefer version ${v.chosen}.`;
    if (forIt === 2) return `Two judges prefer version ${v.chosen}, one does not.`;
    return `A close call: Only ${forIt ? "one judge prefers" : "the chair prefers"} version ${v.chosen}. Read the reasons before you follow it.`;
  }

  static drawVerdict(v) {
    const box = $("#verdict");
    box.hidden = !v;
    if (!v) return;
    box.replaceChildren(
      el("p", { className: "asked", textContent: v.question }),
      el("h2", { textContent: v.decision }),
      ...(v.votes ? [el("p", { className: "votes", textContent: Page.voteText(v) })] : []),
      el("div", { className: "bench" }, ...v.positions.map((p) => {
        const link = el("a", { href: p.source, target: "_blank", rel: "noopener", textContent: p.lawName });
        return el("article", {}, el("h3", { textContent: JUDGES[p.judge].name }), p.favors && v.chosen ? el("p", { className: "side", textContent: `Prefers version ${p.favors}` }) : null, el("p", { textContent: p.says }), el("p", { className: "basis" }, link, el("br"), `Where it stops: ${p.limit}`));
      })),
      ...(v.disagreement ? [el("h3", { textContent: "Where they disagreed" }), el("p", { textContent: v.disagreement })] : []),
      ...(v.fixes.length ? [el("h3", { textContent: "Change this first" }), el("ol", {}, ...v.fixes.map((x) => el("li", { textContent: x })))] : []),
      ...(v.measured?.length ? [el("h3", { textContent: `Version ${v.chosen} still has to fix` }), el("ul", {}, ...v.measured.map((x) => el("li", { textContent: x }))), el("p", { className: "basis", textContent: "Measured by this page, not judged by AI." })] : []),
      ...(v.otherIsAhead?.length ? [el("h3", { textContent: `What version ${v.chosen === "A" ? "B" : "A"} still does better` }), el("ul", {}, ...v.otherIsAhead.map((x) => el("li", { textContent: x })))] : []),
      el("h3", { textContent: "Check it with a real person" }), el("p", { textContent: v.testNext }));
  }

  static start() {
    const tabs = [...document.querySelectorAll("[role=tab]")];
    const open = (tab) => { Page.state.room = tab.dataset.room; Page.render(); };
    tabs.forEach((tab, i) => {
      tab.onclick = () => open(tab);
      tab.onkeydown = (e) => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const next = tabs[(i + step + tabs.length) % tabs.length];
        open(next); next.focus();
      };
    });
    $("#topic").append(...Object.entries(TOPICS).map(([value, t]) => el("option", { value, textContent: t.label })));
    $("#example").append(...Object.entries(EXAMPLES).map(([value, x]) => el("option", { value, textContent: x.title })));
    $("#example").onchange = (e) => Page.loadExample(e.target.value);
    $("#view").onclick = () => $("#verdict").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    $("#dismiss").onclick = () => Page.say("");
    $("#items-form").onsubmit = (e) => {
      e.preventDefault();
      const r = Page.setItems({ items: $("#items").value.split("\n") }, false);
      if (r.ok) $("#own-items").open = false;
      else Page.say(r.reason);
    };
    $("#group-goal").onchange = (e) => Page.change("group", (s) => { s.group.goal = e.target.value.trim(); });
    $("#compare-goal").onchange = (e) => Page.change("compare", (s) => { s.compare.goal = e.target.value.trim(); });
    $("#comment").onchange = (e) => Page.change("feedback", (s) => { s.feedback.comment = e.target.value.trim(); });
    $("#topic").onchange = (e) => Page.change("feedback", (s) => { s.feedback.topic = e.target.value; s.feedback.questions = Council.feedbackQuestions(e.target.value); }, "Questions replaced.");
    $("#copy").onclick = async () => {
      try { await navigator.clipboard.writeText($("#reply").value); Page.say("Reply copied."); }
      catch { $("#reply").select(); Page.say("Copying was blocked. The reply is selected, so you can copy it yourself."); }
    };
    for (const b of document.querySelectorAll("[data-ask]")) b.onclick = () => {
      const input = $("#ns-input");
      $("#assistant").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      if (!input) return Page.say("The council could not load. Reload the page to try again.");
      input.value = PROMPTS[b.dataset.ask];
      input.focus({ preventScroll: true });
      // With a key in place, one press asks. Without one, the question waits in the box.
      const send = $("#ns-send");
      if ($('[data-ns-slot="header"]').textContent.includes("API key required")) Page.say("Connect an AI provider first. Your question is waiting in the chat.");
      else if (send && !send.disabled) {
        send.click();
        Page.say("Asking the council. This can take a few minutes.");
      }
    };
    // The chat ignores an empty question without a word, so say what to do.
    document.addEventListener("click", (e) => {
      if (e.target.id === "ns-send" && !$("#ns-input").value.trim()) Page.say("Type a question first, or press Ask the council above.");
    }, true);
    addEventListener("council-provider-busy", (e) => Page.say(e.detail, { stay: true }));
    Page.restore();
    Page.render();
  }
}

if (typeof document !== "undefined" && $("#board")) Page.start();
