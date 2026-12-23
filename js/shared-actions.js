// The three reads that need no page. The page and the bridge for other sites both register them.
import { Council, JUDGES } from "./council.js";

const text = (maxLength, description) => ({ type: "string", maxLength, description });
export const object = (properties, required = Object.keys(properties)) => ({ type: "object", additionalProperties: false, properties, required });
export const GROUPS = { type: "array", minItems: 1, maxItems: 20, description: "Groups in reading order.", items: object({ name: text(60, "A name the people using the screen would understand."), items: { type: "array", items: { type: "string", maxLength: 90 } } }) };
const whole = (minimum, maximum, description) => ({ type: "integer", minimum, maximum, description });
export const SCREEN = object({
  name: text(60, "Short name."), choices: whole(1, 60, "Choices competing for attention at once, buttons and links included."), fields: whole(0, 40, "Fields to fill in, over all steps."),
  steps: whole(1, 20, "Steps to finish."), mainButtons: whole(0, 10, "Buttons with the strongest style."), buttonHeight: whole(8, 120, "Main button height in px."),
  buttonColor: { type: "string", minLength: 7, maxLength: 7, description: "Main button background, #rrggbb." }, buttonTextColor: { type: "string", minLength: 7, maxLength: 7, description: "Main button text, #rrggbb." },
});

export const sharedReads = (extra = {}) => [
  { name: "find_laws", description: "Read the council's library of UX laws: id, what it says, how to use it, where it stops applying and a source. Give a judge to get only that judge's laws. Cite only laws from here.", effect: "read", inputSchema: object({ judge: { type: "string", enum: Object.keys(JUDGES) } }, []), execute: ({ judge } = {}) => ({ laws: Council.findLaws(judge) }), ...extra },
  { name: "check_groups", description: "Check a grouping of screen content for groups that are too big, unnamed, single-item or too many. Changes nothing.", effect: "read", inputSchema: object({ groups: GROUPS }), execute: ({ groups }) => Council.checkGroups(groups), ...extra },
  { name: "measure_screens", description: "Measure two versions of a screen side by side: choices, fields, steps, main buttons, button size and text contrast. It gives no overall winner. Every number must come from the visitor or the calling site. Changes nothing.", effect: "read", inputSchema: object({ a: SCREEN, b: SCREEN }), execute: ({ a, b }) => Council.measureScreens(a, b), ...extra },
];
