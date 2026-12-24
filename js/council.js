// The council's rulebook and arithmetic. No DOM here, so the page, the agents, the bridge
// for other sites and the tests all share the same rules.

const site = (slug) => `https://lawsofux.com/${slug}/`;

export const JUDGES = {
  grouping: { name: "Grouping judge", asks: "Does what belongs together sit together?" },
  effort: { name: "Effort judge", asks: "How much work is this for the person using it?" },
  familiarity: { name: "Familiarity judge", asks: "Will people recognise it and notice what matters?" },
};

export const LAWS = [
  { id: "proximity", judge: "grouping", name: "Law of Proximity", says: "Things placed close together read as one group.", use: "Put related items next to each other and leave more space between groups than inside them.", limit: "Spacing only shows a relationship. It does not decide which items are related.", source: site("law-of-proximity") },
  { id: "common-region", judge: "grouping", name: "Law of Common Region", says: "Things inside the same visible area read as one group.", use: "Use a card or a background when spacing alone is not clear enough.", limit: "Boxes around everything make nothing stand out.", source: site("law-of-common-region") },
  { id: "miller", judge: "grouping", name: "Miller's Law", says: "Working memory holds only a handful of items at once.", use: "Break long lists into named chunks.", limit: "It is about memory, not a rule that menus need seven items or fewer.", source: site("millers-law") },
  { id: "serial-position", judge: "grouping", name: "Serial Position Effect", says: "The first and last items in a list are remembered best.", use: "Place the most important items at the start or the end.", limit: "It matters less when people scan for one specific item.", source: site("serial-position-effect") },
  { id: "hick", judge: "effort", name: "Hick's Law", says: "More choices, and more complex ones, take longer to decide between.", use: "Show fewer competing choices at the moment of decision.", limit: "It does not fit lists people already know or can scan in order, such as countries.", source: site("hicks-law") },
  { id: "fitts", judge: "effort", name: "Fitts's Law", says: "Small or far-away targets take longer to hit.", use: "Make the main button large and close to where the person already is.", limit: "Bigger helps less and less once a target is comfortable to hit.", source: site("fittss-law") },
  { id: "tesler", judge: "effort", name: "Tesler's Law", says: "Some complexity cannot be removed, only moved.", use: "Ask whether the system can do a step instead of the person.", limit: "Hiding a needed step is not the same as removing it.", source: site("teslers-law") },
  { id: "jakob", judge: "familiarity", name: "Jakob's Law", says: "People expect your product to work like the others they use.", use: "Keep common patterns unless you have evidence to change them. Underlined text reads as a link that opens another page or a popup, so a choice made on this screen should look like a button.", limit: "Familiar is not always best for a new kind of task.", source: site("jakobs-law") },
  { id: "von-restorff", judge: "familiarity", name: "Von Restorff Effect", says: "The item that differs from the rest is the one remembered.", use: "Give one main action the strongest style.", limit: "Two highlighted things cancel each other out.", source: site("von-restorff-effect") },
  { id: "aesthetic-usability", judge: "familiarity", name: "Aesthetic-Usability Effect", says: "People often judge a good-looking design as easier to use.", use: "Treat 'it looks off' as a real signal, then find what causes it.", limit: "Good looks can hide usability problems in a test.", source: site("aesthetic-usability-effect") },
];

export const TOPICS = {
  unsure: { label: "They didn't say", questions: [
    ["Which part did your eye go to first, and was that the right part?", "von-restorff"],
    ["Which app does this better, and what does it do there?", "jakob"],
    ["If you had to use this ten times a day, what would annoy you?", "hick"]] },
  colour: { label: "Colour", questions: [
    ["Is something hard to read, or is it the mood that feels wrong?", "aesthetic-usability"],
    ["Which element should stand out most here, and does it?", "von-restorff"],
    ["Is there a product whose colours feel right for the same job?", "jakob"]] },
  layout: { label: "Layout or spacing", questions: [
    ["Which two things look related here but shouldn't be?", "proximity"],
    ["What did you have to search for?", "miller"],
    ["What should come first on this screen for the person using it?", "serial-position"]] },
  amount: { label: "Too much or too empty", questions: [
    ["What could we remove without anyone missing it?", "hick"],
    ["What is missing that you would need in order to decide?", "tesler"],
    ["Would splitting this into sections help, or into steps?", "miller"]] },
  controls: { label: "Buttons or controls", questions: [
    ["Which control was unclear, or hard to hit?", "fitts"],
    ["What did you expect to happen when you pressed it?", "jakob"],
    ["Which one action matters most on this screen?", "von-restorff"]] },
};

const clean = (v, max = 200) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
/** House style: a capital letter after a colon. Applied to what the council writes, not to what the visitor typed. */
export const capital = (v) => String(v).replace(/(:\s+["“]?)(\p{Ll})/gu, (_, colon, letter) => colon + letter.toUpperCase());
const written = (v, max) => capital(clean(v, max));
const law = (id) => LAWS.find((l) => l.id === id);
const HEX = /^#[0-9a-f]{6}$/i;

export class Council {
  static findLaws(judge) {
    return LAWS.filter((l) => !judge || l.judge === judge).map((l) => ({ ...l }));
  }

  /** Clean groups, or refuse them. An item can sit in one group only. */
  static readGroups(input) {
    const groups = (input || []).map((g) => ({ name: clean(g.name, 60), items: (g.items || []).map((i) => clean(i, 90)).filter(Boolean) }));
    const seen = new Set();
    for (const item of groups.flatMap((g) => g.items)) {
      if (seen.has(item.toLowerCase())) return { ok: false, reason: `"${item}" is listed twice. Put each item in one group.` };
      seen.add(item.toLowerCase());
    }
    if (!seen.size) return { ok: false, reason: "There are no items to group." };
    if (seen.size > 80 || groups.length > 20) return { ok: false, reason: "Use at most 80 items and 20 groups." };
    return { ok: true, groups };
  }

  static checkGroups(input) {
    const read = Council.readGroups(input);
    if (!read.ok) return read;
    const notes = [];
    const add = (id, text) => notes.push({ law: id, lawName: law(id).name, text });
    for (const g of read.groups) {
      const n = g.items.length;
      if (!n) continue;
      const title = g.name ? `"${g.name}"` : "The unnamed group";
      if (!g.name && read.groups.length > 1) add("miller", `A group of ${n} has no name. If you can't name it, its items may not belong together.`);
      if (n > 7) add("miller", `${title} holds ${n} items. Check whether it hides two smaller groups.`);
      if (n === 1) add("proximity", `${title} holds one item. Does it need its own space, or does it belong elsewhere?`);
    }
    const used = read.groups.filter((g) => g.items.length).length;
    if (used > 7) add("hick", `There are ${used} groups to scan. Check whether some answer the same question.`);
    if (used === 1) add("proximity", "Everything is in one group, so nothing on the screen looks more related than anything else.");
    return { ok: true, groupCount: used, itemCount: read.groups.flatMap((g) => g.items).length, notes };
  }

  static contrast(a, b) {
    const light = (hex) => {
      const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
    return Math.floor(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
  }

  static readScreen(input, label) {
    const s = { name: clean(input?.name, 60) || label };
    const limits = { choices: [1, 60], fields: [0, 40], steps: [1, 20], mainButtons: [0, 10], buttonHeight: [8, 120] };
    for (const [key, [min, max]] of Object.entries(limits)) {
      const v = Number(input?.[key]);
      if (input?.[key] === "" || !Number.isInteger(v) || v < min || v > max) return { ok: false, reason: `${label}: ${key} must be a whole number from ${min} to ${max}.` };
      s[key] = v;
    }
    for (const key of ["buttonColor", "buttonTextColor"]) {
      if (!HEX.test(input?.[key] || "")) return { ok: false, reason: `${label}: ${key} must be a hex colour such as #1a1a1a.` };
      s[key] = input[key].toLowerCase();
    }
    return { ok: true, screen: s };
  }

  /** What a screen gets wrong by its own numbers, whichever version wins. Most serious first. */
  static problems(s) {
    const found = [];
    const c = Council.contrast(s.buttonColor, s.buttonTextColor);
    if (c < 4.5) found.push(`The main button's text is hard to read: Its contrast is ${c}:1, and normal-size text needs at least 4.5:1.`);
    if (s.buttonHeight < 44) found.push(`The main button is ${s.buttonHeight}px high. Make it at least 44px, so it is comfortable to tap.`);
    if (s.mainButtons > 1) found.push(`${s.mainButtons} buttons compete as the main one. Keep one.`);
    if (s.mainButtons === 0) found.push("No button stands out as the main one.");
    return found;
  }

  /** Measure two screens side by side. It never names an overall winner: that depends on the goal. */
  static measureScreens(a, b) {
    const ra = Council.readScreen(a, "Version A");
    if (!ra.ok) return ra;
    const rb = Council.readScreen(b, "Version B");
    if (!rb.ok) return rb;
    const A = ra.screen, B = rb.screen;
    const low = (x, y) => (x === y ? "same" : x < y ? "A" : "B");
    const rows = [];
    const row = (key, measure, va, vb, better, id, note) => rows.push({ id: key, measure, a: va, b: vb, better, law: id, lawName: id ? law(id).name : "WCAG 2.2", note });
    row("choices", "Choices competing at once", A.choices, B.choices, low(A.choices, B.choices), "hick", "Fewer is usually quicker to decide between.");
    row("fields", "Fields to fill in", A.fields, B.fields, low(A.fields, B.fields), "tesler", "Fewer is less work, if nothing needed is lost.");
    row("steps", "Steps to finish", A.steps, B.steps, low(A.steps, B.steps), "tesler", "More steps can still feel easier if each one is simple.");
    const main = (n) => Math.abs(n - 1);
    row("main_buttons", "Main buttons", A.mainButtons, B.mainButtons, low(main(A.mainButtons), main(B.mainButtons)), "von-restorff", "One main button is the clearest signal.");
    const reach = (h) => (h >= 44 ? 0 : 44 - h);
    row("button_height", "Main button height", `${A.buttonHeight}px`, `${B.buttonHeight}px`, low(reach(A.buttonHeight), reach(B.buttonHeight)), "fitts", "44px or more is a comfortable touch target. Under 24px risks failing WCAG 2.5.8.");
    const ca = Council.contrast(A.buttonColor, A.buttonTextColor), cb = Council.contrast(B.buttonColor, B.buttonTextColor);
    const gap = (c) => (c >= 4.5 ? 0 : 4.5 - c);
    row("contrast", "Button text contrast", `${ca}:1`, `${cb}:1`, low(gap(ca), gap(cb)), null, "Normal-size text needs at least 4.5:1.");
    return { ok: true, a: A, b: B, rows, problems: { A: Council.problems(A), B: Council.problems(B) }, caution: "These are measurements, not a verdict. Which one matters most depends on the goal." };
  }

  /** Where the chosen version can still improve: Its own problems, and what the other one does better. */
  static openPoints(m, chosen) {
    const other = chosen === "A" ? "B" : "A";
    const s = chosen === "A" ? m.a : m.b;
    const own = [];
    if (Council.contrast(s.buttonColor, s.buttonTextColor) < 4.5) own.push("contrast");
    if (s.buttonHeight < 44) own.push("button_height");
    if (s.mainButtons !== 1) own.push("main_buttons");
    const behind = m.rows.filter((r) => r.better === other);
    return { ids: [...new Set([...own, ...behind.map((r) => r.id)])], otherIsAhead: behind.filter((r) => !own.includes(r.id)).map((r) => `${r.measure}: ${other === "A" ? r.a : r.b} against ${chosen === "A" ? r.a : r.b}`) };
  }

  static feedbackQuestions(topic) {
    const t = TOPICS[topic] || TOPICS.unsure;
    return t.questions.map(([text, id]) => ({ text, law: id, lawName: law(id).name }));
  }

  static readQuestions(input) {
    const questions = [];
    for (const q of input || []) {
      const l = law(q.law);
      if (!l) return { ok: false, reason: `"${q.law}" is not a law in this council's library. Call find_laws for the ids.` };
      if (!clean(q.text)) return { ok: false, reason: "A question is empty." };
      questions.push({ text: written(q.text, 240), law: l.id, lawName: l.name });
    }
    return questions.length >= 1 && questions.length <= 4 ? { ok: true, questions } : { ok: false, reason: "Give 1 to 4 questions." };
  }

  /** A verdict needs all three judges, and each may cite only laws from its own shelf. */
  static readVerdict(input) {
    const positions = [];
    for (const key of Object.keys(JUDGES)) {
      const mine = (input?.positions || []).filter((p) => p.judge === key);
      if (mine.length !== 1) return { ok: false, reason: `The verdict needs exactly one position from the ${JUDGES[key].name}.` };
      const l = law(mine[0].law);
      if (!l) return { ok: false, reason: `"${mine[0].law}" is not a law in this council's library. Call find_laws for the ids.` };
      if (l.judge !== key) return { ok: false, reason: `${l.name} belongs to the ${JUDGES[l.judge].name}, not the ${JUDGES[key].name}.` };
      const says = written(mine[0].says, 320);
      if (!says) return { ok: false, reason: `The ${JUDGES[key].name} has not said anything.` };
      positions.push({ judge: key, favors: ["A", "B"].includes(mine[0].favors) ? mine[0].favors : null, says, law: l.id, lawName: l.name, limit: l.limit, source: l.source });
    }
    const v = { question: written(input.question, 200), positions, disagreement: written(input.disagreement, 320), decision: written(input.decision, 320), fixes: (input.fixes || []).map((f) => ({ about: f?.about, change: written(typeof f === "string" ? f : f?.change, 200) })).filter((f) => f.change).slice(0, 4), testNext: written(input.testNext, 240), chosen: ["A", "B"].includes(input.chosen) ? input.chosen : null, measured: [] };
    for (const key of ["question", "decision", "testNext"]) if (!v[key]) return { ok: false, reason: `The verdict is missing "${key}".` };
    return { ok: true, verdict: v };
  }
}
