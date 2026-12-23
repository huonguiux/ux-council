// What other sites' agents may call: three reads that need nothing from this visitor's page.
import { sharedReads } from "../js/shared-actions.js";

export function registerActions(actions) {
  for (const read of sharedReads({ availability: "bridge", callerOrigins: ["*"] })) actions.register(read);
}
