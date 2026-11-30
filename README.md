# RISA Growth Center — Part 2 demo

A single-user growth command center for the RISA attendee-growth assignment. It starts empty: import campaign data to see the funnel, campaign results, dated trends, comparisons, execution tracker, and data-grounded AI analyst.

## Open in VS Code

Requires Node.js 18 or newer. The dashboard has no package dependencies.

1. Open this `growth-center` folder in VS Code.
2. Choose **Terminal → Run Task… → Start RISA Growth Center**, or run `node server.js` in the integrated terminal.
3. Open [http://127.0.0.1:4173](http://127.0.0.1:4173).
4. Use **Terminal → Run Task… → Check application code** or run `node scripts/check.js` after editing.

## Import data

The app accepts CSV, standard `.xlsx`, and JSON. It starts with no active dataset. For chatbot evaluation, **Load original assignment data** explicitly loads the supplied fictional historical attendee dataset from `data/reference/attendee_growth_original.json`; it is never preselected and is not treated as a default event year. You can also import your own files, import several at once, and choose another dataset in **Compare & trends**. The **Import dataset to compare** button opens the same multi-file import flow.

- **CSV:** use one row per campaign or campaign/date. Recognized headers include Campaign/Name/Channel; Reach; Sessions/Landing sessions; Starts/Registration starts; Registrations; Confirmed; Cancelled; Waitlisted; Interested; Attendees/Unique attendees/Check-ins; Spend/Marketing spend; Impressions; Clicks; Identified; and Date/Week/Activity date. Date columns enable weekly trends. For reliable date parsing, use ISO format (`YYYY-MM-DD`).
- **XLSX:** supports standard `.xlsx` files up to 25 MB each (50 MB total per multi-file import). XLSX contents are limited to 100 MB expanded size for browser safety. A summary workbook can use a single sheet with a campaign/name column. The assignment workbook can include Campaigns, Daily Marketing, People, Interest and Engagement, Registrations, Registration History, Check-ins, Targets, and Event tabs. Engagement rows are counted as events (not unique people), grouped by event type, campaign, and date. Negative spend ledger adjustments are retained; negative count metrics and targets are rejected. Legacy `.xls` is not supported; save it as `.xlsx` or `.csv` first.
- **JSON:** accepts a campaign array, an object with `campaigns`, `rows`, or `data`, or a multi-tab assignment-style object. A full workspace can include `workspace`, `currency`, `targets`, `bets`, and `tasks`. Campaign rows need a `name` or `campaign` property and metric fields such as `attendees`, `registrations`, and `spend`.

Importing multiple files saves each as its own dataset. Changes to campaign rows, targets, experiments, and tasks are saved in the current browser. Campaign edits change aggregate totals; dated trends for edited measures are hidden until revised dated source data is imported. Use the dataset selector to switch workspaces, **Compare & trends** to compare two saved files, **Remove** to delete one saved dataset from this browser, or **Clear active data** to return to an empty workspace without deleting saved uploads.

## What the dashboard does

- **Overview:** available funnel counts and adjacent stage rates, campaign contribution, weekly trends when dates are present, target progress, budget tracking, registration outcomes, and evidence-based observations.
- **Campaign performance:** add or edit campaign measures and owners; view spend against a selected outcome, with cost per attendee when both spend and attendee data exist.
- **Compare & trends:** compare available metrics, campaign breakdowns, funnel rates, and dated activity across two imported datasets. Aggregate totals are not spread over time to create a trend.
- **Experiments & tasks:** record ideas, estimated lift, budget caps, owners, status, success signals, stop/change rules, and execution tasks. Estimated lift is a planning assumption, not an observed result.
- **AI Growth Analyst:** asks Gemini to analyze the active workspace snapshot and optional comparison data. It can explain performance, diagnose a supported funnel drop, call out missing evidence, and propose an action. A suggested task is saved only after confirmation.

## Definitions and calculations

- Funnel conversion = next aggregate stage ÷ previous available stage. The source may not link each person across every stage, so this is a directional aggregate rate, not person-level conversion.
- Cost per attendee = campaign spend ÷ campaign-attributed attendees when both are present.
- Projected attendance = confirmed registrations × entered show-up assumption.
- Target progress = observed value ÷ entered target.
- Planning scenario = observed attendees + active experiment lift estimates. Estimates may overlap; validate before treating them as additive.
- Campaign attribution is descriptive. It does not prove a campaign caused incremental registrations or attendance.
- Currency is read from the assignment workbook's Event tab or a JSON workspace's `currency` field. CSV campaign summaries default to INR because CSV has no standard currency metadata; enter spend and budget in one consistent currency.
- Missing values are shown as unavailable rather than being treated as zero in the dashboard. Where a source tab is present but has no matching records, its aggregate may be zero.

## Part 1 model, sources, and prioritization

The strategy slides use the fictional prior-event dataset supplied with the assignment. The original attendee dataset is preserved in `data/reference/attendee_growth_original.json` for explicit chatbot and product testing. The dashboard still starts blank; users load this reference only when they choose it. It is not treated as a default year or live event. No outside city-size or attendee-pool data is embedded in the model. The Bengaluru choice and campus/startup audience focus are qualitative assumptions to validate with participating colleges and partners.

The prior-event figures used in the slides are approximately 669,000 reported reach, 24,736 event-page sessions, 5,574 registration starts, 2,500 confirmed registrations, 2,050 external attendees, and ₹274,000 marketing spend.

- Page-session to registration-start rate = 5,574 ÷ 24,736 = **22.5%**.
- Confirmed-registration show-up rate = 2,050 ÷ 2,500 = **82.0%**.
- Marketing cost per external attendee = ₹274,000 ÷ 2,050 = **about ₹134**.
- At an 82% show-up rate, a base goal of 2,400 attendees requires 2,400 ÷ 0.82 = **about 2,927 confirmed registrations**. A stretch goal of 2,700 requires 2,700 ÷ 0.82 = **about 3,293 confirmed registrations**.

The five idea-lift estimates in the strategy slide are hypotheses, not measured effects: group passes +100, Startup Playground +75, Bengaluru Food Trail +75, Campus Culture Exchange +60, and a student-voted theme + optional cosplay +40. Together they sum to **+350**, which supports the base goal from 2,050. They do not by themselves support the +650 stretch increase; the remaining **+300** needs further validated growth or stronger performance than the estimates. The five pilot budget caps sum to **₹28,000**. They are caps for small tests, not an instruction to spend the full event budget.

Ideas are ranked using **impact × confidence ÷ effort**. Because the assignment data does not contain past results for these ideas, confidence and lift are directional judgments; each bet needs the proposed pilot and KPI evidence before scaling. The slides prioritize low-cost, partnerable growth loops and defer broad paid or headline spending until tests provide evidence.

## Tools used

- HTML, CSS, and browser JavaScript for the dashboard; Node.js 18+ for the local server and API routes.
- VS Code for editing and running the included tasks; no installed app dependencies are required for the dashboard.
- Browser local storage for single-browser persistence.
- Vercel for the hosted demo and serverless API routes.
- Gemini API for the embedded analyst when `GEMINI_API_KEY` is configured. Imported workspace snapshots are sent only when the user submits a chat question.
- User-imported CSV, XLSX, or JSON files are the product's runtime data source. The original assignment fixture is a separately selectable test reference, not a default workspace. The check script also exercises a synthetic unseen dataset.

## AI setup

The dashboard runs without AI. Live analyst answers require a Gemini API key.

- **Local:** copy `.env.example` to `.env`, add `GEMINI_API_KEY`, then restart the local server. The default model is `gemini-3.5-flash-lite`; set `GEMINI_MODEL` to another model enabled for the key if needed.
- **Vercel:** add `GEMINI_API_KEY` as an encrypted Environment Variable in the Vercel project settings and redeploy. Do not put the key in browser code or commit `.env`, `.env.local`, or deployment files containing credentials.

The demo is publicly accessible at [risa-attendee-growth-center.vercel.app](https://risa-attendee-growth-center.vercel.app). The source code and optional original assignment reference are in the [public GitHub repository](https://github.com/bannnuuuu/risa-attendee-growth-center). The AI endpoint is reachable from the public demo; the Gemini key remains server-side, but this single-user assignment demo does not provide app-level authentication or request rate limiting. Monitor API usage and re-enable access protection or add rate limits before broad promotion.

## Deployment

This is a Vercel-compatible static app with two serverless API routes (`/api/status` and `/api/chat`). To deploy from your own Vercel account:

1. Install/use the Vercel CLI and log in.
2. From this folder, link the project or create a new one, then run `vercel --prod`.
3. Configure `GEMINI_API_KEY` in the project's encrypted environment settings and redeploy to enable AI.
4. The submitted demo is public. For a private deployment, enable Vercel Deployment Protection; before broad public promotion, add suitable access controls and request limits for the AI endpoint.

The project excludes local environment files, `.vscode`, and README material from its Vercel upload through `.vercelignore`.

## Known limitations

- This is a single-user demo. Imported datasets and edits persist in the current browser's local storage only; there is no database, account system, or cross-device sync.
- The demo has no live advertising, registration, event check-in, or CRM integration.
- It cannot infer individual user journeys, deduplicate campaign reach unless source data already does so, or establish causal experiment lift.
- Capacity, targets, and assumptions must be supplied or entered by the user. An omitted value is not a zero.
- Gemini responses depend on the model, key availability, quotas, and the quality and completeness of the imported data. The current snapshot is sent to Gemini when the user submits a question.

## Submission

The three-slide strategy PDF is Part 1. This folder contains the working Part 2 demo, setup instructions, assumptions, data handling, calculations, tools, and limitations.
