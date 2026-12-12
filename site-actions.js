// Registers Placement Gate's operations with the agent runtime.
//
// The eligibility check reads the visitor's profile from the page object, not from the
// model's arguments. That is deliberate: the numbers never enter the conversation, so a
// model (or a peer site's instructions) cannot see or leak them.
import { App } from "./script.js";

/** The site's actions, each wrapping an operation on App.page. */
export class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.listCompaniesAction());
    actions.register(SiteActions.getCompanyRulesAction());
    actions.register(SiteActions.checkEligibilityAction());
    actions.register(SiteActions.getPolicyAction());
    actions.register(SiteActions.saveShortlistAction());
  }

  static listCompaniesAction() {
    return {
      name: "list_companies",
      description: "Read the companies this placement desk publishes, with each one's role, package in LPA, drive date, slot and published eligibility criteria. Call it before answering any question about which companies are listed or what a company asks for.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => ({ companies: App.page.publicCompanies(), policyVersion: App.page.getPolicy().version }),
    };
  }

  static getCompanyRulesAction() {
    return {
      name: "get_company_rules",
      description: "Read one company's published criteria and process note, by company id from website_list_companies.",
      effect: "read",
      inputSchema: {
        type: "object", additionalProperties: false, required: ["id"],
        properties: { id: { type: "string", enum: App.catalogIds(), description: "Company id from website_list_companies." } },
      },
      execute: (args) => {
        const company = App.page.publicCompanies().find((entry) => entry.id === args.id);
        return company ? { ok: true, company } : { ok: false, reason: `No company with id ${args.id}.` };
      },
    };
  }

  static checkEligibilityAction() {
    return {
      name: "check_eligibility",
      description: "Check the visitor's own eligibility for one company. The page runs this against the profile the visitor entered on this page; you pass only the company id and receive pass or fail plus the exact criteria that failed. You never receive the visitor's marks, and you must not ask for them: if the result says a field is missing, ask the visitor to fill it in the profile form on the page. Never guess a verdict and never re-check by reasoning: this tool is the only source for an eligibility answer.",
      effect: "read",
      inputSchema: {
        type: "object", additionalProperties: false, required: ["id"],
        properties: { id: { type: "string", enum: App.catalogIds(), description: "Company id from website_list_companies." } },
      },
      execute: (args) => App.page.check(args.id),
    };
  }

  static getPolicyAction() {
    return {
      name: "get_policy",
      description: "Read the placement cell's published policy: the one-offer rule and its dream threshold, the attempts limit, how backlogs are counted, and the notice that the cell's written notice wins.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.getPolicy(),
    };
  }

  static saveShortlistAction() {
    return {
      name: "save_shortlist",
      description: "Replace the visitor's shortlist with exactly these company ids, shown on the page. Call it only when the visitor asks to save or change the shortlist, and pass the full list they want. Returns the saved list.",
      effect: "write",
      inputSchema: {
        type: "object", additionalProperties: false, required: ["ids"],
        properties: {
          ids: {
            type: "array", minItems: 0, maxItems: App.catalogIds().length,
            description: "The company ids to keep, in the order to show them.",
            items: { type: "string", enum: App.catalogIds() },
          },
        },
      },
      execute: (args) => App.page.saveShortlist(args.ids),
    };
  }
}

export const registerActions = SiteActions.registerActions;
