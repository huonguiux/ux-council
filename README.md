# UX Council

Three AI judges argue about a screen, each from its own UX laws, then settle on one decision the designer can explain. Made for designers who have nobody to ask.

An entry for the Open Agentic Web Challenge. It runs in the browser, on the visitor's own AI key.

- `js/council.js`: The UX laws, the measurements and the rules for a valid verdict
- `js/page.js`: The page
- `ux_council.hocon`: The agent network, built into `ux_council.network.json`
- `site-actions.js`, `bridge/`: What the agents, and other sites' agents, can call
- `runtime/`: The browser runtime from the challenge's starter kit (Apache 2.0). Two changes: Each message gets 180 seconds instead of 90 (`engine.js`, `runner.js`), and a busy or silent provider is asked again, on a lighter Google model where there is one (`llm.js`, `js/patient-fetch.js`)
- `fonts/`: Be Vietnam Pro, under the SIL Open Font License

Run the tests with `node --test "tests/*.test.mjs"`.
