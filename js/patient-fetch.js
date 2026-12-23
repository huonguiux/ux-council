// Free AI models are often busy for a few seconds. Wait and ask again before giving up.
// Only replies that mean "busy" are tried again: The model has done nothing then.
const BUSY = new Set([429, 502, 503, 504]);
const WAITS = [3000, 8000, 15000];

const sleep = (ms, signal) => new Promise((resolve, reject) => {
  const stop = () => { clearTimeout(timer); reject(signal.reason); };
  const timer = setTimeout(() => { signal?.removeEventListener("abort", stop); resolve(); }, ms);
  if (signal?.aborted) stop();
  else signal?.addEventListener("abort", stop, { once: true });
});

export async function patientFetch(url, options, waits = WAITS) {
  for (let n = 0; ; n++) {
    const resp = await fetch(url, options);
    if (!BUSY.has(resp.status) || n >= waits.length) return resp;
    // A used-up daily allowance will not come back in seconds.
    const text = await resp.clone().text().catch(() => "");
    if (/per.?day|daily/i.test(text)) return resp;
    globalThis.dispatchEvent?.(new Event("council-provider-busy"));
    await sleep(waits[n], options.signal);
  }
}
