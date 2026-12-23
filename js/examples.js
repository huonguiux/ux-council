// Three made-up products. Each one fills all three rooms.
import { Council } from "./council.js";

const make = (title, goal, items, compare, comment, topic) => ({
  title, group: { goal, groups: [{ name: "", items }] }, compare,
  feedback: { comment, topic, questions: Council.feedbackQuestions(topic) },
});
const screen = (name, choices, fields, steps, mainButtons, buttonHeight, buttonColor, buttonTextColor) => ({ name, choices, fields, steps, mainButtons, buttonHeight, buttonColor, buttonTextColor });

export const EXAMPLES = {
  food: make("Food delivery app", "Help someone check an order and pay",
    ["Restaurant name", "Delivery address", "Dish list", "Promo code", "Total to pay", "Delivery time", "Note for the kitchen", "Payment method", "Delivery fee", "Phone number"],
    { goal: "New people finish signing up",
      a: screen("All on one screen", 5, 8, 1, 2, 32, "#8fa3b8", "#ffffff"), b: screen("Phone number first", 2, 1, 3, 1, 48, "#1f5c4d", "#ffffff"),
      sketch: { a: { title: "Create account", fields: ["First name", "Last name", "Email", "Phone", "Password", "Repeat password", "Address", "Birthday"], buttons: ["Sign up", "Sign up later"], links: ["Log in", "Help", "Terms"] }, b: { title: "Your phone number", fields: ["Phone"], buttons: ["Send code"], links: ["Log in"] } } },
    "I don't like it.", "unsure"),
  clinic: make("Dental clinic booking", "Help a patient book the right visit without calling",
    ["Dentist name", "Open times", "Type of visit", "Price", "Clinic address", "Patient name", "Phone number", "Parking", "How to cancel", "Date", "Reason for visit", "Reminder by text"],
    { goal: "Patients pick a time without calling the clinic",
      a: screen("Every time slot", 13, 2, 1, 1, 40, "#2b6a8f", "#ffffff"), b: screen("Three suggested times", 4, 2, 2, 1, 48, "#f2b84b", "#ffffff"),
      sketch: { a: { title: "Pick a time", fields: ["Type of visit", "Date"], buttons: ["Book"], links: [], optionsFirst: true, options: ["8:00", "8:30", "9:00", "9:30", "10:00", "10:30", "11:00", "13:00", "13:30", "14:00", "14:30", "15:00"] }, b: { title: "Soonest times", fields: ["Type of visit", "Date"], buttons: ["Book 9:30 today"], options: ["Today 14:00", "Tomorrow 8:00"], links: ["All times"] } } },
    "It feels too crowded.", "amount"),
  course: make("Language class app", "Help a learner pick up where they stopped",
    ["Next lesson", "Days in a row", "Course list", "Words to review", "Teacher messages", "Certificate", "Daily goal", "Upgrade offer", "Friends' scores", "Settings"],
    { goal: "Learners start today's lesson",
      a: screen("Full dashboard", 9, 0, 1, 3, 44, "#b3432b", "#ffffff"), b: screen("One lesson card", 3, 0, 1, 1, 56, "#b3432b", "#ffffff"),
      sketch: { a: { title: "Hello, Linh", fields: [], buttons: ["Start lesson", "Upgrade", "Invite friends"], links: ["Courses", "Words", "Scores", "Messages", "Goal", "Settings"] }, b: { title: "Lesson 12: At the market", fields: [], buttons: ["Start, 5 min"], links: ["Review words", "All lessons"] } } },
    "The colours look off.", "colour"),
};
