// The page's actions for the agents. Each one calls the method the page's own controls use.
import { Page } from "./js/page.js";
import { JUDGES } from "./js/council.js";
import { GROUPS, SCREEN, object, sharedReads } from "./js/shared-actions.js";

const text = (maxLength, description) => ({ type: "string", maxLength, description });
const goal = text(200, "The goal, only if the visitor gave a new one.");

export function registerActions(actions) {
  const add = (name, effect, description, inputSchema, execute) => actions.register({ name, effect, description, inputSchema, execute });
  add("get_workspace", "read", "Read everything on the page: the open room, the goal, the board's groups with their check, both screen versions with their measurements, the vague comment with its questions, and the latest verdict. Call it first in each turn, since the visitor also edits the page. isExample true means it still shows the made-up example.", object({}), () => Page.getState());
  for (const read of sharedReads()) actions.register(read);
  add("set_items", "write", "Replace the board's items with a list the visitor gave in the chat, ungrouped. The visitor can undo it.", object({ items: { type: "array", minItems: 1, maxItems: 80, items: { type: "string", maxLength: 90 } }, goal }, ["items"]), (a) => Page.setItems(a));
  add("set_groups", "write", "Move the board's items into named groups, in reading order. Keep every item exactly as written: the page refuses a missing or invented item. The visitor can undo it.", object({ groups: GROUPS, goal }, ["groups"]), (a) => Page.setGroups(a));
  add("set_screens", "write", "Fill in versions A and B with numbers the visitor gave. Never guess a number: ask for it. The visitor can undo it.", object({ a: SCREEN, b: SCREEN, goal }, ["a", "b"]), (a) => Page.setScreens(a));
  add("set_questions", "write", "Replace the questions to send back to someone who gave vague feedback, each tied to a law id from find_laws. Returns the reply text. The visitor can undo it.", object({ comment: text(200, "The vague comment, only if the visitor gave a new one."), questions: { type: "array", minItems: 1, maxItems: 4, items: object({ text: text(240, "One plain question a non-designer can answer."), law: text(40, "Law id.") }) } }, ["questions"]), (a) => Page.setQuestions(a));
  add("show_verdict", "write", "Show the council's verdict on the page. Needs one position from each of the three judges, each citing a law from that judge's own library. The page refuses anything else.", object({
    question: text(200, "What was decided, as a question."),
    positions: { type: "array", minItems: 3, maxItems: 3, items: object({ favors: { type: "string", enum: ["A", "B", "none"], description: "The version this judge preferred. Use none when no versions are compared." }, judge: { type: "string", enum: Object.keys(JUDGES) }, says: text(320, "The judge's position in one or two sentences, about this screen."), law: text(40, "Law id.") }) },
    disagreement: text(320, "What the judges really disagreed about. Leave it out if they agreed."),
    decision: text(320, "The decision for the visitor's goal, in one sentence."),
    chosen: { type: "string", enum: ["A", "B"], description: "The version you chose. Always give it when choosing between A and B. Leave it out otherwise." },
    fixes: { type: "array", maxItems: 4, description: "Changes to make, most useful first. Empty when nothing needs fixing.", items: object({ about: { type: "string", enum: ["choices", "fields", "steps", "main_buttons", "button_height", "contrast", "grouping"], description: "What the change improves. When choosing between versions, name a measure on which the chosen version has a problem or is behind: The page drops any other fix." }, change: text(200, "What to change, starting with a verb. Never keep, ensure or maintain.") }) },
    testNext: text(240, "One quick check with a real person that could prove this decision wrong."),
  }, ["question", "positions", "decision", "fixes", "testNext"]), (a) => Page.showVerdict(a));
}
