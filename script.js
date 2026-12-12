// Placement Gate — the page object.
//
// One object owns the page's data and every operation the page's buttons and the
// assistant both use: the visitor's profile, the eligibility engine, and the shortlist.
// The profile never leaves this file: actions read it from here, so the model is never
// given the numbers, only the company id it asks about.
import { COMPANIES, POLICY, BRANCHES, EMPTY_PROFILE } from "./data.js";

const round1 = (value) => Math.round(value * 10) / 10;
const isNumber = (value) => typeof value === "number" && Number.isFinite(value);

/** Evaluates a company's published criteria against a profile. */
export class Eligibility {
  /**
   * Run every criterion for one company.
   *
   * :return: {companyId, eligible, checks, blockedBy, missing}
   */
  static evaluate(company, profile, policy = POLICY) {
    const checks = [];
    const criteria = company.criteria;
    const add = (label, required, actual, pass, why) => checks.push({ label, required, actual, pass, why });

    add("CGPA", `at least ${criteria.minCgpa}`, isNumber(profile.cgpa) ? String(profile.cgpa) : "not given",
      isNumber(profile.cgpa) && profile.cgpa >= criteria.minCgpa, "A lower CGPA than the cutoff fails this line.");
    add("Active backlogs", `at most ${criteria.maxActiveBacklogs}`, isNumber(profile.activeBacklogs) ? String(profile.activeBacklogs) : "not given",
      isNumber(profile.activeBacklogs) && profile.activeBacklogs <= criteria.maxActiveBacklogs, "Only active backlogs count; cleared ones do not.");
    add("Branch", criteria.branches.join(", "), profile.branch || "not given",
      criteria.branches.includes(profile.branch), "The company lists the branches it accepts.");
    add("Graduation year", criteria.gradYears.join(", "), isNumber(profile.gradYear) ? String(profile.gradYear) : "not given",
      criteria.gradYears.includes(profile.gradYear), "Companies hire for a specific graduating batch.");

    if (isNumber(criteria.minTenthPercent)) {
      add("Class 10 percentage", `at least ${criteria.minTenthPercent}%`, isNumber(profile.tenthPercent) ? `${profile.tenthPercent}%` : "not given",
        isNumber(profile.tenthPercent) && profile.tenthPercent >= criteria.minTenthPercent, "Some companies ask for school marks as well.");
    }
    if (isNumber(criteria.minTwelfthPercent)) {
      add("Class 12 percentage", `at least ${criteria.minTwelfthPercent}%`, isNumber(profile.twelfthPercent) ? `${profile.twelfthPercent}%` : "not given",
        isNumber(profile.twelfthPercent) && profile.twelfthPercent >= criteria.minTwelfthPercent, "Some companies ask for school marks as well.");
    }

    const accepted = isNumber(profile.offersAccepted) ? profile.offersAccepted : 0;
    const dream = company.packageLpa >= policy.oneOfferRule.dreamThresholdLpa;
    add("One-offer rule",
      accepted === 0 ? "no offer accepted yet" : `dream slot only (package at least ${policy.oneOfferRule.dreamThresholdLpa} LPA)`,
      accepted === 0 ? "no offer accepted" : `${accepted} offer(s) accepted; this company is ${dream ? "in" : "not in"} the dream slot`,
      accepted === 0 || dream, policy.oneOfferRule.summary);

    const attempts = (profile.attempts && profile.attempts[company.id]) || 0;
    add("Attempts at this company", `at most ${policy.attemptRule.maxAttemptsPerCompany}`, String(attempts),
      attempts < policy.attemptRule.maxAttemptsPerCompany, policy.attemptRule.summary);

    const blockedBy = checks.filter((check) => !check.pass).map((check) => check.label);
    const missing = checks.filter((check) => check.actual === "not given").map((check) => check.label);
    return { companyId: company.id, eligible: blockedBy.length === 0, checks, blockedBy, missing };
  }

  /** Evaluate every company for one profile, in drive-date order. */
  static evaluateAll(profile, policy = POLICY) {
    return COMPANIES.slice().sort((a, b) => a.driveDate.localeCompare(b.driveDate))
      .map((company) => ({ ...Eligibility.evaluate(company, profile, policy), company }));
  }
}

/** The page: holds state, renders it, and exposes the operations the actions wrap. */
export class App {
  constructor() {
    this.profile = { ...EMPTY_PROFILE, attempts: {} };
    this.shortlist = [];
    this.version = 0;
    this.events = [];
  }

  /** Every company id, for action schemas. */
  static catalogIds() { return COMPANIES.map((company) => company.id); }

  /** The profile as the page shows it. The assistant never receives this. */
  getProfile() { return { ...this.profile }; }

  /**
   * Set one or more profile fields, validating each.
   *
   * :return: {ok: true, profile} or {ok: false, reason, field}.
   */
  setProfile(fields) {
    const next = { ...this.profile };
    if ("cgpa" in fields) {
      const value = Number(fields.cgpa);
      if (!isNumber(value) || value < 0 || value > 10) return { ok: false, field: "cgpa", reason: "CGPA must be a number from 0 to 10." };
      next.cgpa = round1(value);
    }
    if ("activeBacklogs" in fields) {
      const value = Number(fields.activeBacklogs);
      if (!Number.isInteger(value) || value < 0 || value > 20) return { ok: false, field: "activeBacklogs", reason: "Active backlogs must be a whole number from 0 to 20." };
      next.activeBacklogs = value;
    }
    if ("branch" in fields) {
      if (!BRANCHES.includes(fields.branch)) return { ok: false, field: "branch", reason: `Branch must be one of ${BRANCHES.join(", ")}.` };
      next.branch = fields.branch;
    }
    if ("gradYear" in fields) {
      const value = Number(fields.gradYear);
      if (!Number.isInteger(value) || value < 2026 || value > 2032) return { ok: false, field: "gradYear", reason: "Graduation year must be a year from 2026 to 2032." };
      next.gradYear = value;
    }
    if ("tenthPercent" in fields) {
      const value = Number(fields.tenthPercent);
      if (!isNumber(value) || value < 0 || value > 100) return { ok: false, field: "tenthPercent", reason: "Class 10 percentage must be from 0 to 100." };
      next.tenthPercent = round1(value);
    }
    if ("twelfthPercent" in fields) {
      const value = Number(fields.twelfthPercent);
      if (!isNumber(value) || value < 0 || value > 100) return { ok: false, field: "twelfthPercent", reason: "Class 12 percentage must be from 0 to 100." };
      next.twelfthPercent = round1(value);
    }
    if ("offersAccepted" in fields) {
      const value = Number(fields.offersAccepted);
      if (!Number.isInteger(value) || value < 0 || value > 5) return { ok: false, field: "offersAccepted", reason: "Offers accepted must be a whole number from 0 to 5." };
      next.offersAccepted = value;
    }
    this.profile = next;
    this.touch("profile");
    return { ok: true, profile: this.getProfile() };
  }

  company(id) { return COMPANIES.find((company) => company.id === id); }

  /** The companies and their published criteria, without any profile data. */
  publicCompanies() {
    return COMPANIES.map((company) => ({
      id: company.id, name: company.name, role: company.role, packageLpa: company.packageLpa,
      slot: company.slot, driveDate: company.driveDate, criteria: company.criteria, note: company.note,
    }));
  }

  /**
   * Check one company against the profile held in this page.
   *
   * :return: The evaluation with the company attached, or {ok: false, reason}.
   */
  check(id) {
    const company = this.company(id);
    if (!company) return { ok: false, reason: `No company with id ${id}.` };
    const result = Eligibility.evaluate(company, this.profile);
    return {
      ok: true,
      company: { id: company.id, name: company.name, role: company.role, packageLpa: company.packageLpa, driveDate: company.driveDate },
      eligible: result.eligible, blockedBy: result.blockedBy, missing: result.missing,
      checks: result.checks, profileKnown: this.profileComplete(),
    };
  }

  /** True when the four fields every company uses are all set. */
  profileComplete() {
    const p = this.profile;
    return isNumber(p.cgpa) && isNumber(p.activeBacklogs) && !!p.branch && isNumber(p.gradYear);
  }

  /** Every company evaluated against the page's profile. */
  checkAll() {
    return Eligibility.evaluateAll(this.profile).map((result) => ({
      companyId: result.companyId, name: result.company.name, driveDate: result.company.driveDate,
      packageLpa: result.company.packageLpa, eligible: result.eligible, blockedBy: result.blockedBy,
    }));
  }

  /** The placement cell's policy, safe to hand to the model. */
  getPolicy() { return POLICY; }

  /**
   * Save the shortlist, replacing it. A write: the page's button and the assistant both
   * call this.
   */
  saveShortlist(ids) {
    if (!Array.isArray(ids)) return { ok: false, reason: "Give the shortlist as a list of company ids." };
    const unknown = ids.filter((id) => !this.company(id));
    if (unknown.length) return { ok: false, reason: `Unknown company id: ${unknown.join(", ")}.` };
    this.shortlist = Array.from(new Set(ids));
    this.touch("shortlist");
    return { ok: true, shortlist: this.shortlist.slice(), version: this.version };
  }

  /** Record a page-side change and re-render. */
  touch(kind) {
    this.version += 1;
    this.events.push({ kind, at: new Date().toISOString() });
    if (typeof this.onChange === "function") this.onChange();
  }

  /** Everything the assistant may read about the page, with no profile numbers in it. */
  getState() {
    return {
      today: new Date().toISOString().slice(0, 10),
      profileStatus: this.profileComplete() ? "complete" : "incomplete",
      profileFieldsKnown: Object.entries(this.profile)
        .filter(([, value]) => value !== null && value !== "" && value !== 0 && typeof value !== "object")
        .map(([key]) => key),
      companies: this.publicCompanies(),
      shortlist: this.shortlist.slice(),
      policy: POLICY,
      pageVersion: this.version,
    };
  }
}

/** The one page object the site's buttons, the actions and the runtime share. */
App.page = new App();
export const page = App.page;
