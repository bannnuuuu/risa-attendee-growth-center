"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { webcrypto } = require("node:crypto");

const source = fs
  .readFileSync("app.js", "utf8")
  .replace(/\ninit\(\);\s*$/, "\n");
const context = vm.createContext({
  console,
  crypto: webcrypto,
  document: {},
  Intl,
  Date,
  Map,
  Set,
  Object,
  Array,
  String,
  Number,
  Math,
  JSON,
  Error,
});
vm.runInContext(source, context, { filename: "app.js" });

const csv = [
  "Campaign,Reach,Attendees,Spend,Date",
  'North Star Demo,"1,500",12,"1,250",2026-10-01',
  'North Star Demo,"2,000",18,850,2026-10-08',
  'Campus Night,900,7,"2,500",2026-10-08',
].join("\n");
const records = context.matrixRecords(context.parseCSV(csv));
const summary = context.rowsToDataset(records, "unseen-scenario.csv");
assert.equal(summary.campaigns.length, 2);
assert.equal(
  summary.campaigns.find((c) => c.name === "North Star Demo").reach,
  3500,
);
assert.equal(
  summary.campaigns.find((c) => c.name === "North Star Demo").attendees,
  30,
);
assert.equal(
  summary.campaigns.find((c) => c.name === "North Star Demo").spend,
  2100,
);
assert.deepEqual(Array.from(summary.availableFields).sort(), [
  "attendees",
  "reach",
  "spend",
]);
assert.equal(
  summary.campaigns.find((c) => c.name === "North Star Demo").weekly.length,
  2,
);
assert.throws(
  () =>
    context.rowsToDataset(
      [{ Campaign: "Invalid", Reach: "-3" }],
      "invalid.csv",
    ),
  /non-negative/,
);
assert.equal(
  context.isLegacyBundledSample({ datasetName: "Student Festival 2025" }),
  false,
  "a valid non-sample dataset from 2025 must remain importable",
);
assert.equal(
  context.isLegacyBundledSample({ datasetName: "CampusFest 2025" }),
  true,
  "the old bundled example is removed during migration",
);

const tabs = {
  Campaigns: [
    ["campaign_id", "campaign_name"],
    ["c1", "Campus Ambassadors"],
    ["c2", "Startup Playground"],
  ],
  "Daily Marketing": [
    [
      "activity_date",
      "campaign_id",
      "impressions",
      "reported_reach",
      "landing_page_sessions",
      "registration_starts",
      "marketing_spend_inr",
    ],
    ["2026-10-01", "c1", "1000", "500", "50", "20", "1000"],
    ["2026-10-08", "c1", "1500", "700", "70", "30", "1200"],
    ["2026-10-08", "c2", "800", "400", "40", "15", "900"],
  ],
  People: [
    ["person_id", "person_type", "first_campaign_id"],
    ["p1", "external", "c1"],
    ["p2", "internal", "c1"],
  ],
  "Interest and Engagement": [
    ["interaction_id", "person_id", "campaign_id", "event_type", "occurred_at"],
    ["i1", "p1", "c1", "page_visit", "2026-10-01"],
    ["i2", "p1", "c1", "registration_start", "2026-10-08"],
    ["i3", "p2", "c1", "page_visit", "2026-10-08"],
  ],
  Registrations: [
    ["registration_id", "person_id", "campaign_id"],
    ["r1", "p1", "c1"],
    ["r2", "p2", "c1"],
  ],
  "Registration History": [
    ["registration_id", "effective_at", "status"],
    ["r1", "2026-10-01", "confirmed"],
    ["r1", "2026-10-02", "cancelled"],
  ],
  "Check-ins": [
    ["person_id", "result", "verification"],
    ["p1", "admitted", "verified"],
    ["p1", "admitted", "verified"],
    ["p2", "admitted", "verified"],
  ],
  Targets: [
    [
      "effective_at",
      "unique_external_visitors_goal",
      "registration_goal",
      "marketing_budget_inr",
    ],
    ["2026-10-01", "40", "50", ""],
  ],
  Event: [
    ["event_name", "currency", "start_date"],
    ["Unseen Fall Festival", "USD", "2026-10-01"],
  ],
};
const assignment = context.assignmentWorkbookToDataset(
  tabs,
  "unseen-assignment.json",
);
const ambassadors = assignment.campaigns.find(
  (c) => c.name === "Campus Ambassadors",
);
assert.equal(
  ambassadors.attendees,
  1,
  "check-ins must be deduplicated and internal people excluded",
);
assert.equal(
  ambassadors.registrations,
  1,
  "internal registrations must be excluded",
);
assert.equal(
  ambassadors.cancelled,
  1,
  "the latest registration status must be used",
);
assert.equal(ambassadors.confirmed, 0);
assert.equal(ambassadors.reach, 1200);
assert.equal(assignment.targets.baseAttendees, 40);
assert.equal(
  assignment.targets.budget,
  null,
  "missing target values must remain missing",
);
assert.equal(assignment.currency, "USD");
assert.equal(assignment.interactionBreakdown.page_visit, 1);
assert.equal(assignment.interactionBreakdown.registration_start, 1);
assert.equal(ambassadors.interactions, 2);
assert.equal(
  ambassadors.weekly.find((w) => w.week === "2026-10-08").interactions,
  1,
);

const original = JSON.parse(
  fs.readFileSync("data/reference/attendee_growth_original.json", "utf8"),
);
const originalData = context.assignmentWorkbookToDataset(
  original,
  "attendee_growth_original.json",
);
assert.equal(originalData.interactionBreakdown.page_visit, 3500);
assert.equal(originalData.interactionBreakdown.brochure_download, 1818);
assert.equal(originalData.interactionBreakdown.registration_start, 3075);
assert.equal(
  Object.values(originalData.interactionBreakdown).reduce(
    (sum, n) => sum + n,
    0,
  ),
  11650,
);
assert.equal(
  originalData.campaigns.reduce((n, c) => n + c.attendees, 0),
  2050,
);
assert.equal(
  originalData.campaigns.reduce((n, c) => n + c.confirmed, 0),
  2500,
);

vm.runInContext('data = {currency: "USD"}', context);
assert.match(vm.runInContext("money(1250)", context), /^\$1,250$/);

console.log("✓ unseen CSV import, aggregation, dates, and currency");
console.log(
  "✓ assignment workbook aggregation, latest status, internal exclusion, check-in deduplication, and engagement events",
);
console.log(
  "✓ original assignment reference retained and usable for chatbot data snapshots",
);
