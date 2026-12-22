// Placement Gate — the desk's local answerer.
//
// This is a rule-based assistant, not a language model. It matches the visitor's
// question against a fixed list of intents and answers from the same page object the
// buttons use (script.js) and the same published data (data.js). It runs in this
// browser: no API key, no network call, no model. Every verdict it gives is the one the
// page computes, and every cutoff it quotes is the one the company published here.
//
// It says so on screen, in the mode line above the chat and in each reply's source line.
import { App } from "./script.js";
import { COMPANIES, POLICY } from "./data.js";

const page = App.page;

/** Words that match a company in a question, longest first so "northwind" wins. */
const COMPANY_TOKENS = COMPANIES.flatMap((company) => {
  const tokens = [company.id, company.name.toLowerCase().split(/[^a-z]+/)[0]];
  return tokens.map((token) => ({ token, company }));
}).sort((a, b) => b.token.length - a.token.length);

const lpa = (value) => `${value.toFixed(1)} LPA`;
const day = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** The companies a question names, in the order they appear. */
export function mentionedCompanies(question) {
  const text = question.toLowerCase();
  const found = [];
  for (const { token, company } of COMPANY_TOKENS) {
    const at = text.indexOf(token);
    if (at === -1 || found.some((entry) => entry.company === company)) continue;
    found.push({ company, at });
  }
  return found.sort((a, b) => a.at - b.at).map((entry) => entry.company);
}

/** The profile fields every company's criteria need, by the form's own labels. */
const REQUIRED_LABELS = { cgpa: "CGPA", activeBacklogs: "active backlogs", branch: "branch", gradYear: "graduation year" };

/** Which required fields the visitor has not filled in yet. */
export function missingProfileFields() {
  const profile = page.getProfile();
  return Object.entries(REQUIRED_LABELS)
    .filter(([field]) => profile[field] === null || profile[field] === "")
    .map(([, label]) => label);
}

/** One company's verdict in a sentence, from the page's own check. */
function verdictLine(company) {
  const result = page.check(company.id);
  if (!result.ok) return `${company.name}: ${result.reason}`;
  if (!page.profileComplete()) return `${company.name}: add your profile on the page and this becomes a verdict.`;
  if (result.eligible) return `${company.name}: you can sit for this drive (${company.role}, ${lpa(company.packageLpa)}, ${day(company.driveDate)}).`;
  return `${company.name}: blocked, on ${result.blockedBy.join(", ")}.`;
}

/** The failing lines of one company's check, each with what it asks for against what the visitor has. */
function blockedDetail(company) {
  const result = page.check(company.id);
  const lines = [];
  for (const check of result.checks) {
    if (check.pass) continue;
    lines.push(`${check.label}: the company asks for ${check.required}; yours is ${check.actual}.`);
  }
  return lines;
}

/** Every company's verdict, as a table the page's own code produced. */
function allVerdicts() {
  const rows = COMPANIES.slice()
    .sort((a, b) => a.driveDate.localeCompare(b.driveDate))
    .map((company) => {
      const result = page.check(company.id);
      const verdict = !page.profileComplete() ? "add your profile" : result.eligible ? "you can sit" : "blocked";
      return [company.name, company.role, lpa(company.packageLpa), day(company.driveDate), verdict, result.eligible || !page.profileComplete() ? "" : result.blockedBy.join(", ")];
    });
  return { columns: ["Company", "Role", "Package", "Drive", "Verdict", "Blocked on"], rows };
}

/**
 * Answer one question.
 *
 * :param question: What the visitor typed.
 * :return: {lines: string[], table?: {columns, rows}, confirm?: {label, ids}} — the reply,
 *   an optional table, and an optional write the visitor must confirm first.
 */
export function answer(question) {
  const text = String(question || "").toLowerCase().trim();
  const companies = mentionedCompanies(text);
  const missing = missingProfileFields();
  const asksAboutMarks = /\b(my|what'?s my|tell me my)\b/.test(text) && /\b(cgpa|marks|percentage|backlog|aggregate)\b/.test(text);
  const wantsSave = /\b(save|add|shortlist|keep)\b/.test(text) && !/\b(what|which|show|see|read)\b.*\bshortlist\b/.test(text);
  const wantsShortlist = /\bshortlist\b/.test(text);
  const asksWhy = /\b(why|blocked|block|rejected|not eligible|ineligible|can'?t)\b/.test(text);
  const asksRules = /\b(ask|asks|require|requires|criteria|cutoff|cut-offs?|eligible for|package|pay|drive|when|date)\b/.test(text);
  const asksPolicy = /\b(one[- ]offer|policy|rules?|attempt|attempts|dream|threshold|backlog rule|binding)\b/.test(text);
  const asksAll = /\b(which|what|list|all|any)\b/.test(text) && /\b(companies|company|drives?|sit)\b/.test(text);

  if (!text) {
    return { lines: ["Ask about a company, your eligibility, or the cell's rules."] };
  }

  // The desk never receives the visitor's marks, so it cannot answer with them.
  if (asksAboutMarks && !companies.length) {
    return { lines: [
      "I can't see your marks, and that is on purpose: they stay in the profile form on this page and never enter this chat.",
      missing.length
        ? `Fill in ${missing.join(", ")} in Your profile, then ask me again and the verdicts below come from those numbers.`
        : "Your profile is filled in, so ask me about a company and I will give you the verdict the page computed.",
    ] };
  }

  // Saving the shortlist is a write: the desk asks before it changes the page.
  if (wantsSave) {
    const ids = companies.map((company) => company.id);
    if (!ids.length) {
      return { lines: [`Which companies should I save? Pick from ${COMPANIES.map((company) => company.name).join(", ")}.`] };
    }
    return {
      lines: [`Save ${companies.map((company) => company.name).join(", ")} to your shortlist? This replaces the list on the page.`],
      confirm: { label: "Save to shortlist", ids },
    };
  }

  if (wantsShortlist && !asksWhy) {
    const saved = page.shortlist.map((id) => page.company(id)).filter(Boolean);
    return { lines: saved.length
      ? [`Your shortlist: ${saved.map((company) => company.name).join(", ")}.`]
      : ["Your shortlist is empty. Ask me to save a company and I will, after you confirm."] };
  }

  // One company: why blocked, what it asks for, or can I sit.
  if (companies.length === 1) {
    const company = companies[0];
    const result = page.check(company.id);
    if (!page.profileComplete()) {
      return { lines: [
        `${company.name} asks for ${company.criteria.minCgpa} CGPA or above, at most ${company.criteria.maxActiveBacklogs} active backlog(s), branch ${company.criteria.branches.join("/")}, graduating ${company.criteria.gradYears.join(" or ")}.`,
        `Before I can give you a verdict, fill in ${missing.join(", ")} in Your profile. The check runs here, in your browser.`,
      ] };
    }
    if (asksWhy && !result.eligible) {
      return { lines: [`You are blocked for ${company.name} on ${result.blockedBy.join(", ")}.`, ...blockedDetail(company)], source: `${company.name}'s published criteria, checked against your profile in this browser.` };
    }
    if (result.eligible) {
      return { lines: [`Yes, you can sit for ${company.name}: ${company.role}, ${lpa(company.packageLpa)}, drive on ${day(company.driveDate)} (${company.slot} slot).`, "Every line of its criteria passed against your profile.", company.note], source: `${company.name}'s published criteria, checked against your profile in this browser.` };
    }
    if (asksRules) {
      return { lines: [
        `${company.name}: ${company.role}, ${lpa(company.packageLpa)}, drive on ${day(company.driveDate)} (${company.slot} slot).`,
        `It asks for at least ${company.criteria.minCgpa} CGPA, at most ${company.criteria.maxActiveBacklogs} active backlog(s), branch ${company.criteria.branches.join(", ")}, graduating ${company.criteria.gradYears.join(" or ")}${company.criteria.minTenthPercent ? `, class 10 at least ${company.criteria.minTenthPercent}%` : ""}${company.criteria.minTwelfthPercent ? `, class 12 at least ${company.criteria.minTwelfthPercent}%` : ""}.`,
        company.note,
      ], source: `${company.name}'s published criteria on this page.` };
    }
    return { lines: [`${verdictLine(company)}`, "Ask me what it asks for, or why it is blocked, and I will give the line-by-line detail."], source: "The page's eligibility check." };
  }

  // Several companies named: one line each.
  if (companies.length > 1) {
    return { lines: companies.map(verdictLine), source: "The page's eligibility check." };
  }

  if (asksPolicy) {
    return { lines: [
      `One-offer rule: ${POLICY.oneOfferRule.summary} The dream threshold is ${POLICY.oneOfferRule.dreamThresholdLpa} LPA.`,
      `Attempts: ${POLICY.attemptRule.summary} The limit here is ${POLICY.attemptRule.maxAttemptsPerCompany} per company.`,
      `Backlogs: ${POLICY.backlogRule.summary}`,
      POLICY.note,
    ], source: `The cell's published policy, version ${POLICY.version}.` };
  }

  if (asksAll) {
    if (!page.profileComplete()) {
      return {
        lines: [`${COMPANIES.length} companies publish criteria here. Fill in ${missing.join(", ")} in Your profile and each row becomes your own verdict.`],
        table: allVerdicts(),
        source: "Each company's published criteria, as this page lists them.",
      };
    }
    const canSit = page.checkAll().filter((entry) => entry.eligible);
    return {
      lines: [`You can sit for ${canSit.length} of ${COMPANIES.length} companies: ${canSit.map((entry) => entry.name).join(", ") || "none"}.`],
      table: allVerdicts(),
      source: "Each company's published criteria, checked against your profile in this browser.",
    };
  }

  if (/^(hi|hey|hello|yo|namaste)\b/.test(text) || /\bwhat can you do\b/.test(text) || /\bhelp\b/.test(text)) {
    return { lines: [
      "I can tell you which companies you can sit for, why one is blocked, what a company asks for, what the cell's rules mean, and save your shortlist.",
      "I answer from this page's own data and its eligibility check, with rules, not a model: no key, no network call. Your marks stay in the profile form and never reach me.",
    ] };
  }

  return { lines: [
    "I did not match that to anything I can answer. I can do five things here:",
    "1. Which companies you can sit for.",
    "2. Why one company is blocked.",
    "3. What a company asks for.",
    "4. What the cell's rules mean.",
    "5. Save a company to your shortlist.",
  ] };
}

/** Mount the desk: its log, its form, its sample questions and its confirmations. */
export class Desk {
  static start(root = document.querySelector("#desk-app")) {
    if (!root) return;
    Desk.root = root;
    Desk.log = root.querySelector("#desk-log");
    Desk.form = root.querySelector("#desk-form");
    Desk.input = root.querySelector("#desk-input");
    Desk.samples = root.querySelector("#desk-samples");
    Desk.form.addEventListener("submit", (event) => {
      event.preventDefault();
      const question = Desk.input.value.trim();
      if (!question) return;
      Desk.input.value = "";
      Desk.ask(question);
    });
    for (const button of Desk.samples.querySelectorAll("button")) {
      button.addEventListener("click", () => Desk.ask(button.textContent));
    }
    Desk.say("bot", [
      "This desk answers from the page's own data with rules, not a model: no key, no network call.",
      "Ask which companies you can sit for, why one is blocked, what a company asks for, or what the one-offer rule means.",
    ]);
  }

  /** Ask one question and show the answer. */
  static ask(question) {
    Desk.say("visitor", [question]);
    const reply = answer(question);
    Desk.say("bot", reply.lines, reply);
  }

  /**
   * Add one message to the log.
   *
   * :param who: "visitor" or "bot".
   * :param lines: The paragraph lines.
   * :param reply: The answer object, for an optional table, confirmation or source line.
   */
  static say(who, lines, reply = {}) {
    const message = document.createElement("div");
    message.className = `desk-msg ${who}`;
    const speaker = document.createElement("span");
    speaker.className = "desk-who";
    speaker.textContent = who === "visitor" ? "You" : "Desk";
    message.append(speaker);
    for (const line of lines) {
      const paragraph = document.createElement("p");
      paragraph.textContent = line;
      message.append(paragraph);
    }
    if (reply.table) {
      message.append(Desk.table(reply.table));
    }
    if (reply.confirm) {
      message.append(Desk.confirm(reply.confirm));
    }
    if (reply.source) {
      const source = document.createElement("p");
      source.className = "desk-source";
      source.textContent = `Source: ${reply.source}`;
      message.append(source);
    }
    Desk.log.append(message);
    Desk.log.scrollIntoView({ block: "end", behavior: "smooth" });
  }

  /** A plain table, built from the answer's rows. */
  static table({ columns, rows }) {
    const table = document.createElement("table");
    table.className = "desk-table";
    const head = document.createElement("thead");
    const headRow = document.createElement("tr");
    for (const column of columns) {
      const cell = document.createElement("th");
      cell.textContent = column;
      headRow.append(cell);
    }
    head.append(headRow);
    const body = document.createElement("tbody");
    for (const row of rows) {
      const rowEl = document.createElement("tr");
      for (const value of row) {
        const cell = document.createElement("td");
        cell.textContent = value;
        rowEl.append(cell);
      }
      body.append(rowEl);
    }
    table.append(head, body);
    return table;
  }

  /** The desk's own confirmation before a write, with the page's own button words. */
  static confirm({ label, ids }) {
    const box = document.createElement("div");
    box.className = "desk-confirm";
    const yes = document.createElement("button");
    yes.type = "button";
    yes.textContent = label;
    const no = document.createElement("button");
    no.type = "button";
    no.className = "ghost";
    no.textContent = "Cancel";
    yes.addEventListener("click", () => {
      const result = page.saveShortlist(ids);
      box.remove();
      Desk.say("bot", [result.ok
        ? `Saved. Your shortlist is now: ${page.shortlist.map((id) => page.company(id).name).join(", ") || "empty"}.`
        : `Nothing changed: ${result.reason}`], { source: "The page's own save action." });
    });
    no.addEventListener("click", () => {
      box.remove();
      Desk.say("bot", ["Cancelled. The shortlist is unchanged."]);
    });
    box.append(yes, no);
    return box;
  }
}

if (typeof window !== "undefined" && document.querySelector("#desk-app")) {
  Desk.start();
}
