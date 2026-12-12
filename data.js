// Placement Gate — demo data.
//
// Every company, role, package and cutoff in this file is invented for the demo.
// None of it is a real employer's criteria and none of it is a real college's rule.
// The shape of the data is the part meant to be reused: see eligibility-rules.schema.json.

/** The placement cell's own rules, written as data so code, not the model, applies them. */
export const POLICY = {
  version: "demo-2026.12",
  asOf: "2026-12-11",
  oneOfferRule: {
    summary:
      "Once you accept an offer you may sit only for companies in the dream slot, meaning a package at or above the dream threshold.",
    dreamThresholdLpa: 12,
  },
  attemptRule: {
    summary: "A company may set a limit on how many times a student may appear for its process.",
    maxAttemptsPerCompany: 2,
  },
  backlogRule: {
    summary: "Active backlogs count against a company's limit. Cleared backlogs are not counted.",
  },
  note: "This desk shows what the published criteria say. It does not decide offers, and the placement cell's written notice wins over this page.",
};

/** Companies publishing criteria through this desk. Fictional. */
export const COMPANIES = [
  {
    id: "northwind",
    name: "Northwind Systems",
    role: "Graduate Software Engineer",
    packageLpa: 14.5,
    slot: "dream",
    driveDate: "2027-01-08",
    criteria: { minCgpa: 7.5, maxActiveBacklogs: 0, branches: ["CSE", "IT", "ECE"], gradYears: [2027], minTenthPercent: 70, minTwelfthPercent: 70 },
    note: "Online assessment, then two technical rounds and an HR round.",
  },
  {
    id: "cobalt",
    name: "Cobalt Analytics",
    role: "Data Analyst",
    packageLpa: 9.2,
    slot: "core",
    driveDate: "2027-01-12",
    criteria: { minCgpa: 7.0, maxActiveBacklogs: 1, branches: ["CSE", "IT", "ECE", "EEE", "MEC"], gradYears: [2027] },
    note: "Aptitude test, SQL and case round.",
  },
  {
    id: "harborline",
    name: "Harborline Consulting",
    role: "Business Technology Associate",
    packageLpa: 11.0,
    slot: "core",
    driveDate: "2027-01-15",
    criteria: { minCgpa: 6.5, maxActiveBacklogs: 2, branches: ["CSE", "IT", "ECE", "EEE", "MEC", "CIV"], gradYears: [2027], minTwelfthPercent: 60 },
    note: "Group discussion, then a case interview.",
  },
  {
    id: "meridian",
    name: "Meridian Labs",
    role: "Research Intern to FTE",
    packageLpa: 18.0,
    slot: "dream",
    driveDate: "2027-01-20",
    criteria: { minCgpa: 8.5, maxActiveBacklogs: 0, branches: ["CSE", "ECE"], gradYears: [2027], minTenthPercent: 80, minTwelfthPercent: 80 },
    note: "Two research interviews and a written problem.",
  },
  {
    id: "kettle",
    name: "Kettle & Co.",
    role: "Product Support Engineer",
    packageLpa: 6.0,
    slot: "core",
    driveDate: "2027-01-22",
    criteria: { minCgpa: 6.0, maxActiveBacklogs: 3, branches: ["CSE", "IT", "ECE", "EEE", "MEC", "CIV", "BIO"], gradYears: [2027, 2028] },
    note: "Walk-in style drive; bring your own laptop.",
  },
];

/** The branches this demo college offers. */
export const BRANCHES = ["CSE", "IT", "ECE", "EEE", "MEC", "CIV", "BIO"];

/** An empty profile: nothing known until the visitor fills the form. */
export const EMPTY_PROFILE = {
  cgpa: null, activeBacklogs: null, branch: "", gradYear: null,
  tenthPercent: null, twelfthPercent: null, offersAccepted: 0, attempts: {},
};
