// The actions this site shares with other agentic sites, through its action bridge.
//
// The bridge frame has no visitor profile, so only public reads are shared: the company
// list, one company's criteria, and the cell's policy. The eligibility check stays on the
// page, because the marks it needs are the visitor's and never leave their browser.
import { App } from "../script.js";

/** The public reads this desk offers to any agentic site. */
export class BridgeActions {
  static CALLERS = ["*"];

  static registerActions(actions) {
    actions.register(BridgeActions.listCompaniesAction());
    actions.register(BridgeActions.getCompanyRulesAction());
    actions.register(BridgeActions.getPolicyAction());
  }

  static listCompaniesAction() {
    return {
      name: "list_companies",
      description: "Read the companies this placement desk publishes, with each one's role, package in LPA, drive date, slot and published eligibility criteria. Changes nothing.",
      effect: "read", availability: "bridge", callerOrigins: BridgeActions.CALLERS,
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => ({ companies: App.page.publicCompanies(), policyVersion: App.page.getPolicy().version }),
    };
  }

  static getCompanyRulesAction() {
    return {
      name: "get_company_rules",
      description: "Read one company's published criteria and process note, by company id from list_companies.",
      effect: "read", availability: "bridge", callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object", additionalProperties: false, required: ["id"],
        properties: { id: { type: "string", enum: App.catalogIds(), description: "Company id from list_companies." } },
      },
      execute: (args) => {
        const company = App.page.publicCompanies().find((entry) => entry.id === args.id);
        return company ? { ok: true, company } : { ok: false, reason: `No company with id ${args.id}.` };
      },
    };
  }

  static getPolicyAction() {
    return {
      name: "get_policy",
      description: "Read the placement cell's published policy: the one-offer rule and its dream threshold, the attempts limit, how backlogs are counted, and the notice that the cell's written notice wins. Changes nothing.",
      effect: "read", availability: "bridge", callerOrigins: BridgeActions.CALLERS,
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.getPolicy(),
    };
  }
}

export const registerActions = BridgeActions.registerActions;
