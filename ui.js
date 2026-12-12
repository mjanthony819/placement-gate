// Placement Gate — the page's own rendering and form wiring.
//
// The page and the assistant share App.page (script.js). This file only draws that state
// and forwards the form to it, so a verdict shown here and a verdict the assistant reports
// always come from the same code.
import { App } from "./script.js";
import { BRANCHES, COMPANIES } from "./data.js";

const page = App.page;
const esc = (value) => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
const lpa = (value) => `${value.toFixed(1)} LPA`;
const day = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function fillBranches() {
  const select = document.querySelector("#branch");
  for (const branch of BRANCHES) {
    const option = document.createElement("option");
    option.value = branch;
    option.textContent = branch;
    select.appendChild(option);
  }
}

function companyCard(company) {
  const result = page.check(company.id);
  const known = page.profileComplete();
  const verdict = !known ? "unknown" : result.eligible ? "yes" : "no";
  const verdictText = !known ? "Add your profile" : result.eligible ? "You can sit" : "Blocked";
  const checks = result.ok
    ? result.checks.map((check) => `<li class="${check.pass ? "pass" : "fail"}"><span class="mark" aria-hidden="true">${check.pass ? "✓" : "✕"}</span><span><strong>${esc(check.label)}</strong>: asks for ${esc(check.required)}; yours: ${esc(check.actual)}</span></li>`).join("")
    : "";
  const saved = page.shortlist.includes(company.id);
  return `<article class="company">
    <div class="company-head">
      <div>
        <div class="company-name">${esc(company.name)}</div>
        <div class="company-meta">${esc(company.role)} · ${lpa(company.packageLpa)} · drive ${day(company.driveDate)} · ${esc(company.slot)} slot</div>
      </div>
      <span class="verdict ${verdict}">${verdictText}</span>
    </div>
    <ul class="checks">${checks}</ul>
    <div class="company-actions">
      <button class="ghost" data-shortlist="${esc(company.id)}" type="button">${saved ? "Remove from shortlist" : "Save to shortlist"}</button>
      <span class="company-meta">${esc(company.note)}</span>
    </div>
  </article>`;
}

function render() {
  const list = document.querySelector("#company-list");
  const ordered = COMPANIES.slice().sort((a, b) => a.driveDate.localeCompare(b.driveDate));
  list.innerHTML = ordered.map(companyCard).join("");
  for (const button of list.querySelectorAll("[data-shortlist]")) {
    button.addEventListener("click", () => {
      const id = button.getAttribute("data-shortlist");
      const next = page.shortlist.includes(id) ? page.shortlist.filter((entry) => entry !== id) : [...page.shortlist, id];
      page.saveShortlist(next);
    });
  }

  const shortlist = document.querySelector("#shortlist-list");
  const empty = document.querySelector("#shortlist-empty");
  shortlist.innerHTML = page.shortlist.map((id) => {
    const company = page.company(id);
    return company ? `<li>${esc(company.name)}</li>` : "";
  }).join("");
  empty.hidden = page.shortlist.length > 0;

  const policy = page.getPolicy();
  document.querySelector("#policy-summary").textContent = `Version ${policy.version}, as of ${day(policy.asOf)}.`;
  document.querySelector("#policy-list").innerHTML = `
    <li><strong>One-offer rule.</strong> ${esc(policy.oneOfferRule.summary)} The dream threshold is ${policy.oneOfferRule.dreamThresholdLpa} LPA.</li>
    <li><strong>Attempts.</strong> ${esc(policy.attemptRule.summary)} The limit is ${policy.attemptRule.maxAttemptsPerCompany}.</li>
    <li><strong>Backlogs.</strong> ${esc(policy.backlogRule.summary)}</li>`;
  document.querySelector("#policy-note").textContent = policy.note;

  const profile = page.getProfile();
  document.querySelector("#profile-status").textContent = page.profileComplete()
    ? `Verdicts are live for ${profile.branch}, graduating ${profile.gradYear}.`
    : "Fill in CGPA, backlogs, branch and year to get verdicts.";
}

function wireForm() {
  const form = document.querySelector("#profile-form");
  const fields = ["cgpa", "activeBacklogs", "branch", "gradYear", "tenthPercent", "twelfthPercent", "offersAccepted"];
  form.addEventListener("input", () => {
    const patch = {};
    for (const name of fields) {
      const input = form.elements[name];
      if (!input || input.value === "") continue;
      patch[name] = name === "branch" ? input.value : Number(input.value);
    }
    const result = page.setProfile(patch);
    if (!result.ok) {
      const input = form.elements[result.field];
      if (input) input.setAttribute("aria-invalid", "true");
      document.querySelector("#profile-status").textContent = result.reason;
    }
  });
}

export function start() {
  fillBranches();
  page.onChange = render;
  wireForm();
  render();
}

start();
