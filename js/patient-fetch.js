// Free AI models are often busy, or accept a question and then say nothing. Wait, ask again,
// and where the provider has a lighter model, move to that one.
// A request is sent again only when no part of an answer has arrived.
const BUSY = new Set([429, 502, 503, 504]);
const LIGHTER = { "generativelanguage.googleapis.com": "models/gemini-3.5-flash-lite" };
const TIMES = { waits: [2000, 6000, 12000], silence: 30000 };
const moved = new Set(); // Providers that this page has already moved to their lighter model.

const sleep = (ms, signal) => new Promise((resolve, reject) => {
  const stop = () => { clearTimeout(timer); reject(signal.reason); };
  const timer = setTimeout(() => { signal?.removeEventListener("abort", stop); resolve(); }, ms);
  if (signal?.aborted) stop();
  else signal?.addEventListener("abort", stop, { once: true });
});

/** One try. Returns null when nothing at all has arrived after `silence` milliseconds. */
async function tryOnce(url, options, silence) {
  const { signal } = options;
  signal?.throwIfAborted();
  const own = new AbortController();
  signal?.addEventListener("abort", () => own.abort(signal.reason), { once: true });
  let silent = false;
  const timer = silence && setTimeout(() => { silent = true; own.abort(); }, silence);
  try {
    const resp = await fetch(url, { ...options, signal: own.signal });
    if (resp.ok && resp.body) {
      // Headers can come long before the first word, so wait for the word.
      const probe = resp.clone().body.getReader();
      await probe.read();
      probe.cancel().catch(() => {});
    }
    return resp;
  } catch (error) {
    if (silent) return null;
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function patientFetch(url, options, { waits, silence } = TIMES) {
  const host = URL.canParse(url) ? new URL(url).hostname : "";
  const lighter = Object.hasOwn(LIGHTER, host) ? LIGHTER[host] : null;
  const say = (text) => globalThis.dispatchEvent?.(new CustomEvent("council-provider-busy", { detail: text }));
  for (let n = 0; ; n++) {
    const last = n >= waits.length;
    const body = lighter && moved.has(host) ? JSON.stringify({ ...JSON.parse(options.body), model: lighter }) : options.body;
    const resp = await tryOnce(url, { ...options, body }, last ? 0 : silence);
    if (resp && (!BUSY.has(resp.status) || last)) return resp;
    if (lighter && !moved.has(host)) {
      moved.add(host);
      say("This AI model is too busy. Trying a lighter one from the same provider.");
      continue;
    }
    // A used-up daily allowance will not come back in seconds.
    if (resp && /per.?day|daily/i.test(await resp.clone().text().catch(() => ""))) return resp;
    say("The AI provider is busy. Trying again by itself.");
    await sleep(waits[n], options.signal);
  }
}
