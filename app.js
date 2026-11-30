const KEY = "risa-growth-center-library-v5",
  PREVIOUS_KEY = "risa-growth-center-library-v4",
  LEGACY_KEY = "risa-growth-center-library-v3",
  OLD_KEY = "risa-growth-center-workspace-v2",
  REFERENCE_DATASET_ID = "risa-attendee-growth-original-reference";
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const num = (x) =>
  new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(
    Number(x) || 0,
  );
const currencyCode = () => {
  const currency = data?.currency || "INR";
  try {
    new Intl.NumberFormat("en-IN", { style: "currency", currency }).format(0);
    return currency;
  } catch {
    return "INR";
  }
};
const money = (x) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: currencyCode(),
    maximumFractionDigits: 0,
  }).format(Number(x) || 0);
const pct = (a, b) => (b ? `${((a / b) * 100).toFixed(1)}%` : "—");
let data,
  library = [],
  activeId = "",
  modalSave,
  toastTimer;
function blankState() {
  return {
    datasetId: "",
    datasetName: "",
    workspace: {
      name: "New workspace",
      challenge: "Attendee growth",
      event: "New scenario",
      period: { from: "", through: "" },
      source: "No dataset loaded",
    },
    currency: "INR",
    targets: {
      baseAttendees: null,
      stretchAttendees: null,
      registrationGoal: null,
      budget: null,
      showRate: null,
      venueCapacity: null,
    },
    campaigns: [],
    interactionBreakdown: null,
    bets: [],
    tasks: [],
    chat: [],
    availableFields: [],
    invalidWeeklyFields: [],
    hasDataset: false,
  };
}
function isLegacyBundledSample(ds) {
  const names = [ds?.datasetName, ds?.workspace?.event]
    .filter(Boolean)
    .map((value) =>
      String(value)
        .toLowerCase()
        .replace(/[^a-z0-9]/g, ""),
    );
  const source = String(ds?.workspace?.source || "").toLowerCase();
  return (
    ds?.datasetId === "sample" ||
    names.includes("campusfest2025") ||
    source.includes("campusfest-2025.json")
  );
}
async function init() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    let previous = null;
    if (!saved?.library) {
      previous = JSON.parse(localStorage.getItem(PREVIOUS_KEY));
      if (!previous?.library) {
        previous = JSON.parse(localStorage.getItem(LEGACY_KEY));
      }
    }
    if (saved?.library) {
      library = saved.library;
      activeId = saved.activeId || "";
    } else if (previous?.library) {
      library = previous.library.filter(
        (dataset) => !isLegacyBundledSample(dataset),
      );
      activeId = previous.activeId || "";
    } else {
      const old = JSON.parse(localStorage.getItem(OLD_KEY));
      if (
        old?.hasDataset &&
        old.campaigns?.length &&
        !isLegacyBundledSample(old)
      ) {
        old.datasetId = crypto.randomUUID();
        old.datasetName =
          old.datasetName || old.workspace?.event || "Previous upload";
        library = [old];
        activeId = old.datasetId;
      }
    }
    if (!library.some((dataset) => dataset.datasetId === activeId))
      activeId = "";
    localStorage.setItem(KEY, JSON.stringify({ library, activeId }));
    localStorage.removeItem(PREVIOUS_KEY);
    localStorage.removeItem(LEGACY_KEY);
    localStorage.removeItem(OLD_KEY);
    data = getDataset(activeId) || blankState();
  } catch (error) {
    data = blankState();
  }
  bind();
  render();
  checkAI();
}
function persist() {
  try {
    if (data.hasDataset) {
      if (!data.datasetId) {
        data.datasetId = crypto.randomUUID();
        data.datasetName = `${data.workspace?.event || "Dataset"} · edited`;
        activeId = data.datasetId;
      }
      const index = library.findIndex((d) => d.datasetId === data.datasetId);
      if (index < 0) library.unshift(data);
      else library[index] = data;
      activeId = data.datasetId;
    }
    localStorage.setItem(KEY, JSON.stringify({ library, activeId }));
    $("#saveStatus").textContent = "● Saved in this browser";
    $("#saveStatus").classList.add("saved");
    renderSelectors();
  } catch {
    $("#saveStatus").textContent = "Could not save — browser storage is full";
  }
}
function getDataset(id) {
  if (!id) return null;
  return library.find((x) => x.datasetId === id) || null;
}
function activateDataset(id) {
  activeId = id || "";
  data = getDataset(activeId) || blankState();
  localStorage.setItem(KEY, JSON.stringify({ library, activeId }));
  render();
  toast(
    data.hasDataset
      ? `${data.datasetName || data.workspace.event} selected`
      : "No dataset selected",
  );
}
function renderSelectors() {
  const options =
    `<option value="">No dataset selected</option>` +
    library
      .map(
        (d) =>
          `<option value="${esc(d.datasetId)}">${esc(d.datasetName || d.workspace?.event || "Imported dataset")}</option>`,
      )
      .join("");
  const a = $("#datasetSelect"),
    b = $("#compareSelect");
  if (a) {
    const v = activeId;
    a.innerHTML = options;
    a.value = v;
  }
  if (b) {
    const v = b.value;
    b.innerHTML =
      `<option value="">Choose another dataset</option>` +
      library
        .map(
          (d) =>
            `<option value="${esc(d.datasetId)}">${esc(d.datasetName || d.workspace?.event || "Imported dataset")}</option>`,
        )
        .join("");
    b.value = v;
  }
}
function toast(s) {
  const t = $("#toast");
  t.textContent = s;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
}
function total(k) {
  return data.campaigns.reduce((a, c) => a + (Number(c[k]) || 0), 0);
}
function fmtValue(k, v) {
  return k === "spend" ? money(v) : num(v);
}
function render() {
  renderSelectors();
  const empty = !data.hasDataset || !data.campaigns.length;
  $("#emptyWorkspace").hidden = !empty;
  $("#dashboardContent").hidden = empty;
  $("#eventName").textContent = data.hasDataset
    ? data.datasetName || data.workspace.event
    : "No dataset";
  $("#targetsBtn").disabled = empty;
  $("#addCampaign").disabled = empty;
  $("#addTask").disabled = empty;
  $("#addBet").disabled = empty;
  $("#removeDataset").disabled = !data.datasetId;
  if (empty) {
    $("#sourceNote").textContent = "Import campaign data";
    renderCampaigns();
    renderExecution();
    renderContext();
    renderCompare();
    return;
  }
  renderOverview();
  renderCampaigns();
  renderExecution();
  renderContext();
  renderCompare();
}
function renderOverview() {
  const t = data.targets,
    att = total("attendees"),
    conf = total("confirmed"),
    reg = total("registrations"),
    spend = total("spend"),
    projected = t.showRate != null ? Math.round(conf * t.showRate) : null;
  $("#eventName").textContent = data.workspace.event || "Current scenario";
  $("#sourceNote").textContent =
    `${data.workspace.source || "Uploaded dataset"}${data.workspace.period?.from ? ` · ${data.workspace.period.from} to ${data.workspace.period.through || ""}` : ""}`;
  const cards = [
    [
      "Verified attendees",
      available("attendees") ? num(att) : "Not provided",
      "From selected dataset",
    ],
    [
      "Confirmed registrations",
      available("confirmed") ? num(conf) : "Not provided",
      available("registrations")
        ? `${pct(conf, reg)} of registration records`
        : "No denominator provided",
    ],
    [
      "Registrations",
      available("registrations") ? num(reg) : "Not provided",
      "From selected dataset",
    ],
    [
      "Marketing spend",
      available("spend") ? money(spend) : "Not provided",
      t.budget != null
        ? `Budget ${money(t.budget)}`
        : "Set a budget assumption",
    ],
    [
      "Projected attendance",
      projected == null ? "Not set" : num(projected),
      t.showRate != null
        ? `Using ${Math.round(t.showRate * 100)}% show-up assumption`
        : "Add a show-up assumption",
    ],
    [
      "Base target",
      t.baseAttendees == null ? "Not set" : num(t.baseAttendees),
      t.baseAttendees != null
        ? `${pct(att, t.baseAttendees)} achieved`
        : "Add a target",
    ],
  ];
  $("#kpis").innerHTML = cards
    .map(
      ([l, v, n]) =>
        `<div class="kpi"><small>${l}</small><b>${v}</b><span>${n}</span></div>`,
    )
    .join("");
  const f = [
    ["Reported reach", "reach"],
    ["Landing sessions", "sessions"],
    ["Registration starts", "starts"],
    ["Registrations", "registrations"],
    ["Confirmed", "confirmed"],
    ["Verified attendees", "attendees"],
  ];
  $("#funnel").innerHTML =
    `<div class="funnel">${f.map(([label, k], i) => `<div class="funnel-step"><span>${label}</span><div class="funnel-track"><i style="width:${available(k) ? Math.min(100, Math.max(2, (total(k) / Math.max(total("reach"), 1)) * 100)) : 0}%"></i></div><b>${available(k) ? num(total(k)) : "Not provided"}</b><small>${i === 0 ? "Top of funnel" : available(k) && available(f[i - 1][1]) ? `${pct(total(k), total(f[i - 1][1]))} from prior` : "No comparable stage data"}</small></div>`).join("")}</div>`;
  drawBars($("#chartMetric").value || "attendees");
  drawWeeklyTrend($("#weeklyMetric").value || "reach");
  drawTargets();
  drawInsights();
  drawOutcomes();
}
const fieldKeys = [
  "reach",
  "sessions",
  "starts",
  "registrations",
  "confirmed",
  "cancelled",
  "waitlisted",
  "interested",
  "attendees",
  "spend",
  "impressions",
  "clicks",
  "identified",
  "interactions",
];
function available(k) {
  return (data.availableFields || []).includes(k);
}
function drawBars(metric) {
  const title =
    {
      attendees: "Attendees",
      confirmed: "Confirmed registrations",
      registrations: "Registrations",
      identified: "Identified people",
      reach: "Reported reach",
      sessions: "Landing sessions",
      starts: "Registration starts",
      impressions: "Impressions",
      clicks: "Clicks",
      interactions: "Tracked interactions",
      spend: "Marketing spend",
    }[metric] || metric;
  $("#campaignChartTitle").textContent = `${title} by campaign`;
  if (!available(metric)) {
    $("#campaignBars").innerHTML =
      `<p class="muted">${esc(title)} was not provided in this dataset.</p>`;
    return;
  }
  let rows = [...data.campaigns].sort(
      (a, b) => (Number(b[metric]) || 0) - (Number(a[metric]) || 0),
    ),
    max = Math.max(...rows.map((x) => Number(x[metric]) || 0), 1);
  $("#campaignBars").innerHTML = rows
    .map(
      (c) =>
        `<div class="bar-row"><span>${esc(c.name)}</span><div class="track"><i style="width:${((Number(c[metric]) || 0) / max) * 100}%"></i></div><b>${fmtValue(metric, c[metric])}</b></div>`,
    )
    .join("");
  drawCampaignImpact(metric);
}
function drawCampaignImpact(metric) {
  const node = $("#campaignImpact");
  if (!node) return;
  const labels = {
    attendees: "attendees",
    interactions: "tracked interactions",
    confirmed: "confirmed registrations",
    registrations: "registrations",
    identified: "identified people",
    reach: "reported reach",
    sessions: "landing sessions",
    starts: "registration starts",
    impressions: "impressions",
    clicks: "clicks",
  };
  if (!labels[metric]) {
    node.innerHTML =
      '<p class="muted">Choose an outcome measure to compare campaign spend with its recorded result.</p>';
    return;
  }
  if (!available("spend") || !available(metric)) {
    node.innerHTML =
      '<p class="muted">This dataset needs both campaign spend and the selected outcome to show the relationship.</p>';
    return;
  }
  const rows = data.campaigns.filter(
      (c) => c.name !== "Unattributed / unknown" && (Number(c.spend) || 0) > 0,
    ),
    maxX = Math.max(...rows.map((c) => Number(c.spend) || 0), 1),
    maxY = Math.max(...rows.map((c) => Number(c[metric]) || 0), 1);
  if (!rows.length) {
    node.innerHTML =
      '<p class="muted">No campaigns have recorded spend to plot.</p>';
    return;
  }
  const W = 720,
    H = 270,
    pad = { l: 58, r: 18, t: 18, b: 42 },
    x = (v) => pad.l + ((Number(v) || 0) / maxX) * (W - pad.l - pad.r),
    y = (v) => H - pad.b - ((Number(v) || 0) / maxY) * (H - pad.t - pad.b),
    colors = [
      "#167d7d",
      "#da8c4c",
      "#567c9b",
      "#9a6e9f",
      "#5c9a74",
      "#d07b68",
      "#7182b2",
    ];
  $("#impactAxisNote").textContent =
    `X: marketing spend · Y: ${labels[metric]}`;
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  node.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Campaign spend compared with ${esc(labels[metric])}">${ticks.map((t) => `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(maxY * t)}" y2="${y(maxY * t)}" stroke="#e8edf0"/><line x1="${x(maxX * t)}" x2="${x(maxX * t)}" y1="${pad.t}" y2="${H - pad.b}" stroke="#f0f2f4"/><text x="${pad.l - 8}" y="${y(maxY * t) + 3}" text-anchor="end" font-size="8" fill="#8795a2">${esc(num(maxY * t))}</text><text x="${x(maxX * t)}" y="${H - 20}" text-anchor="middle" font-size="8" fill="#8795a2">${esc(money(maxX * t))}</text>`).join("")}<path d="M${pad.l} ${pad.t}V${H - pad.b}H${W - pad.r}" fill="none" stroke="#cfd8de"/>${rows.map((c, i) => `<circle cx="${x(c.spend)}" cy="${y(c[metric])}" r="6" fill="${colors[i % colors.length]}" stroke="white" stroke-width="2"><title>${esc(c.name)} · Spend ${esc(money(c.spend))} · ${esc(labels[metric])} ${esc(num(c[metric]))}</title></circle>`).join("")}</svg><div class="impact-legend">${rows.map((c, i) => `<span><i style="background:${colors[i % colors.length]}"></i><b>${esc(c.name)}</b><small>${money(c.spend)} · ${num(c[metric])} ${esc(labels[metric])}</small></span>`).join("")}</div>`;
}
function drawTargets() {
  const t = data.targets,
    att = total("attendees"),
    reg = total("registrations"),
    sp = total("spend"),
    planned = data.bets
      .filter((b) => b.status !== "Stopped")
      .reduce((s, b) => s + Number(b.lift || 0), 0),
    budgetPlanned = data.bets
      .filter((b) => b.status !== "Stopped")
      .reduce((s, b) => s + Number(b.budget || 0), 0),
    rows = [
      ["Base attendee target", att, t.baseAttendees],
      ["Stretch attendee target", att, t.stretchAttendees],
      ["Registration target", reg, t.registrationGoal],
      ["Marketing budget", sp, t.budget, true],
    ];
  $("#targetProgress").innerHTML =
    rows
      .map(
        ([label, v, target, isMoney]) =>
          `<div class="target-row"><span>${label}</span><div class="track"><i style="width:${target ? Math.min(100, (v / target) * 100) : 0}%"></i></div><b>${available(isMoney ? "spend" : label.includes("Registration") ? "registrations" : "attendees") ? (isMoney ? money(v) : num(v)) : "Actual not provided"} / ${target == null ? "Target not set" : isMoney ? money(target) : num(target)}</b></div>`,
      )
      .join("") +
    `<div class="projection"><b>Planning scenario</b><span>${available("attendees") ? `Current attendees ${num(att)}` : "Attendee baseline not provided"} + estimated lift ${num(planned)} = <strong>${available("attendees") ? num(att + planned) : "Cannot calculate"}</strong></span><span>Active bet caps ${money(budgetPlanned)}${t.budget != null ? ` of ${money(t.budget)}` : " · set a budget constraint"}. Lift is a hypothesis and may overlap.</span></div>`;
}
function drawInsights() {
  const ordered = [...data.campaigns].filter(
      (c) => c.name !== "Unattributed / unknown",
    ),
    best = available("attendees")
      ? [...ordered].sort((a, b) => b.attendees - a.attendees)[0]
      : null,
    cost =
      available("spend") && available("attendees")
        ? [...ordered]
            .filter((c) => c.attendees > 0 && c.spend > 0)
            .sort((a, b) => a.spend / a.attendees - b.spend / b.attendees)[0]
        : null,
    stages = [
      ["reach", "sessions"],
      ["sessions", "starts"],
      ["starts", "registrations"],
      ["registrations", "confirmed"],
      ["confirmed", "attendees"],
    ].filter(([a, b]) => available(a) && available(b)),
    rates = stages
      .map(([a, b]) => ({
        a,
        b,
        rate: total(a) ? 1 - total(b) / total(a) : 0,
        loss: total(a) - total(b),
      }))
      .sort((a, b) => b.rate - a.rate),
    gap = rates[0];
  $("#insights").innerHTML =
    `<div class="insight"><small>Largest attendee source</small><b>${best ? `${esc(best.name)} · ${num(best.attendees)}` : "Not available in this dataset"}</b><span>Recorded attribution; this is not causal lift.</span></div><div class="insight"><small>Lowest observed cost / attendee</small><b>${cost ? `${esc(cost.name)} · ${money(cost.spend / cost.attendees)}` : "Not calculable from available fields"}</b><span>Spend divided by verified attendees.</span></div><div class="insight"><small>Largest funnel percentage drop</small><b>${gap ? `${gap.a} → ${gap.b} · ${(gap.rate * 100).toFixed(1)}%` : "Insufficient adjacent-stage data"}</b><span>${gap ? `${num(gap.loss)} fewer aggregate records at the next stage. This suggests where to investigate, not why it happened.` : "Import at least two adjacent funnel stages to compare."}</span></div><div class="insight"><small>Capacity constraint</small><b>${data.targets.venueCapacity == null ? "Not provided" : num(data.targets.venueCapacity)}</b><span>${data.targets.venueCapacity == null ? "Add venue capacity before relying on an attendance target." : "Compare targets and projected attendance against venue capacity."}</span></div>`;
}
function drawOutcomes() {
  const keys = [
    ["confirmed", "Confirmed"],
    ["cancelled", "Cancelled"],
    ["waitlisted", "Waitlisted"],
    ["interested", "Interested"],
  ];
  $("#outcomeTotal").textContent = available("registrations")
    ? `${num(total("registrations"))} registration records`
    : "Registration total not provided";
  $("#outcomes").innerHTML = keys
    .map(([k, l]) => {
      const count = available(k) ? total(k) : null,
        share =
          count != null && available("registrations") && total("registrations")
            ? (count / total("registrations")) * 100
            : null;
      return `<div class="outcome"><div class="outcome-line"><span>${l}</span><small>${share == null ? "—" : `${share.toFixed(1)}%`}</small></div><div class="outcome-track"><i style="width:${share == null ? 0 : share}%"></i></div><b>${count == null ? "Not provided" : num(count)}</b></div>`;
    })
    .join("");
}
function renderCampaigns() {
  drawCampaignImpact($("#chartMetric")?.value || "attendees");
  $("#campaignTable").innerHTML = data.campaigns.length
    ? data.campaigns
        .map(
          (c, i) =>
            `<tr><td><b>${esc(c.name)}</b><small>${esc(c.objective || "")}</small></td><td>${esc(c.owner || "Unassigned")}</td><td>${available("reach") ? num(c.reach) : "—"}</td><td>${available("sessions") ? num(c.sessions) : "—"}</td><td>${available("starts") ? num(c.starts) : "—"}</td><td>${available("registrations") ? num(c.registrations) : "—"}</td><td>${available("confirmed") ? num(c.confirmed) : "—"}</td><td><b>${available("attendees") ? num(c.attendees) : "—"}</b></td><td>${available("spend") ? money(c.spend) : "—"}</td><td>${available("interactions") ? num(c.interactions) : "—"}</td><td>${available("attendees") && available("spend") && c.attendees ? money(c.spend / c.attendees) : "—"}</td><td><button class="text-btn" data-campaign="${i}">Edit</button></td></tr>`,
        )
        .join("")
    : '<tr><td colspan="12" class="muted">Choose or import a dataset to view campaign performance.</td></tr>';
  $$("[data-campaign]").forEach(
    (b) => (b.onclick = () => editCampaign(+b.dataset.campaign)),
  );
  $("#definitions").innerHTML =
    `<p><b>Reach:</b> total campaign-reported reach; it may not be deduplicated.</p><p><b>Tracked interactions:</b> event rows from the Interest and Engagement tab, counted as events rather than unique people.</p><p><b>Registrations:</b> registration records attributed to a campaign, when supplied.</p><p><b>Confirmed:</b> confirmed registrations, when supplied.</p><p><b>Attendees:</b> recorded attendees or check-ins, based on the uploaded field definition.</p><p><b>Cost per attendee:</b> campaign spend ÷ attributed attendees. Shown only when both fields are available.</p>`;
}
function renderExecution() {
  $("#bets").innerHTML = data.bets.length
    ? data.bets
        .map(
          (b, i) =>
            `<div class="bet"><div class="rank">${b.rank || i + 1}</div><div class="bet-main"><b>${esc(b.name)}</b><p>${esc(b.hypothesis)}</p><div class="bet-meta"><span>Estimated lift <strong>+${num(b.lift)}</strong></span><span>Cap <strong>${money(b.budget)}</strong></span><span>Owner <strong>${esc(b.owner || "Unassigned")}</strong></span><span>Status <strong>${esc(b.status)}</strong></span></div><small><b>Success:</b> ${esc(b.successSignal)}</small><small><b>Stop / change:</b> ${esc(b.stopRule)}</small></div><button class="text-btn" data-bet="${i}">Edit</button></div>`,
        )
        .join("")
    : '<p class="muted">No experiments yet. Add a hypothesis and define its success/stop threshold.</p>';
  $("#tasks").innerHTML = data.tasks.length
    ? data.tasks
        .map(
          (t, i) =>
            `<div class="task"><div><b>${esc(t.title)}</b><small>${esc(t.initiative)} · ${esc(t.owner)} · ${esc(t.due || "No deadline")} · ${esc(t.status)}</small><p>${esc(t.notes || "")}</p></div><button class="text-btn" data-task="${i}">Edit</button></div>`,
        )
        .join("")
    : '<p class="muted">No tasks yet. Add an owner, deadline, and next action for a selected experiment.</p>';
  $$("[data-bet]").forEach((b) => (b.onclick = () => editBet(+b.dataset.bet)));
  $$("[data-task]").forEach(
    (b) => (b.onclick = () => editTask(+b.dataset.task)),
  );
}
function renderContext() {
  const labels = {
      reach: "reach",
      sessions: "landing sessions",
      starts: "registration starts",
      registrations: "registrations",
      confirmed: "confirmed registrations",
      attendees: "attendees",
      spend: "spend",
      impressions: "impressions",
      clicks: "clicks",
      identified: "identified people",
      interactions: "tracked interactions (events, not unique people)",
    },
    comparison = getDataset($("#compareSelect")?.value),
    comparisonText =
      comparison && comparison.datasetId !== activeId
        ? `Comparing with ${comparison.datasetName || comparison.workspace.event}.`
        : "No comparison dataset selected.";
  $("#aiContext").innerHTML =
    `<div><b>Selected dataset</b><span>${esc(data.datasetName || data.workspace.event || "No dataset")} · ${esc(data.workspace.source || "Unknown source")}</span></div><div><b>Available measures</b><span>${data.availableFields.length ? data.availableFields.map((k) => labels[k] || k).join(", ") : "No campaign measures loaded"}</span></div>${
      data.interactionBreakdown
        ? `<div><b>Interaction types</b><span>${Object.entries(
            data.interactionBreakdown,
          )
            .map(([k, v]) => `${esc(k)}: ${num(v)}`)
            .join(" · ")}</span></div>`
        : ""
    }<div><b>Planning constraints</b><span>${data.targets.baseAttendees == null ? "Base target not set" : `Base target ${num(data.targets.baseAttendees)}`}; ${data.targets.stretchAttendees == null ? "stretch target not set" : `stretch ${num(data.targets.stretchAttendees)}`}; ${data.targets.budget == null ? "budget not set" : `budget ${money(data.targets.budget)}`}; ${data.targets.showRate == null ? "show-up rate not set" : `show-up assumption ${Math.round(data.targets.showRate * 100)}%`}; venue capacity ${data.targets.venueCapacity == null ? "not provided" : num(data.targets.venueCapacity)}.</span></div><div><b>Comparison</b><span>${esc(comparisonText)}</span></div><div><b>Evidence limits</b><span>Only supplied fields are analyzed. Aggregate funnels may not represent individual journeys; attribution does not prove causal impact.</span></div>`;
}
function field(name, label, val, type = "text", step = "") {
  return `<label class="field"><span>${label}</span><input name="${name}" type="${type}" value="${esc(val ?? "")}" ${type === "number" ? 'step="' + (step || "1") + '" min="0"' : ""}></label>`;
}
function openModal(title, fields, onSave) {
  $("#modalTitle").textContent = title;
  $("#modalBody").innerHTML = fields;
  modalSave = onSave;
  $("#modal").showModal();
}
function editCampaign(i) {
  const isNew = i == null,
    source = isNew ? { name: "", owner: "", objective: "" } : data.campaigns[i];
  const metrics = fieldKeys.filter((k) => data.availableFields.includes(k));
  const fields = `<div class="form-grid">${field("name", "Campaign name", source.name)}${field("owner", "Owner", source.owner)}<label class="field wide"><span>Objective</span><input name="objective" value="${esc(source.objective || "")}"></label>${metrics.map((k) => field(k, k[0].toUpperCase() + k.slice(1), source[k] ?? 0, "number", k === "spend" ? "any" : "1")).join("")}<p class="muted wide">Only measures present in this dataset can be edited here. Import a revised file to add new measure types.</p></div>`;
  openModal(isNew ? "Add campaign" : "Edit campaign", fields, (fd) => {
    const out = Object.fromEntries(fd),
      old = isNew ? null : data.campaigns[i];
    for (const k of metrics) {
      out[k] = Number(out[k]) || 0;
      if (out[k] < 0) throw Error("Campaign measures cannot be negative.");
    }
    if (!out.name.trim()) throw Error("Campaign name is required.");
    if (isNew) {
      if (!metrics.length)
        throw Error(
          "Import at least one campaign measure before adding a campaign.",
        );
      data.campaigns.push(out);
    } else {
      const changed = metrics.filter((k) => Number(old[k] || 0) !== out[k]);
      if (changed.length && old.weekly?.length)
        data.invalidWeeklyFields = [
          ...new Set([...(data.invalidWeeklyFields || []), ...changed]),
        ];
      Object.assign(old, out);
    }
    data.hasDataset = true;
    persist();
    render();
    toast("Campaign data updated");
  });
}
function editTargets() {
  const t = data.targets;
  const fields = `<p class="muted">Targets and show-up rate are planning inputs, not fields inferred from campaign activity.</p><div class="form-grid">${field("baseAttendees", "Base attendee target", t.baseAttendees, "number")}${field("stretchAttendees", "Stretch attendee target", t.stretchAttendees, "number")}${field("registrationGoal", "Registration target", t.registrationGoal, "number")}${field("budget", `Marketing budget (${currencyCode()})`, t.budget, "number")}${field("showRate", "Assumed show-up rate (0–1)", t.showRate, "number", "0.01")}${field("venueCapacity", "Venue capacity (optional)", t.venueCapacity, "number")}</div>`;
  openModal("Targets & assumptions", fields, (fd) => {
    for (const k of Object.keys(t)) {
      let v = fd.get(k);
      t[k] = v === "" ? null : Number(v);
    }
    if (
      Object.entries(t).some(
        ([k, v]) =>
          k !== "showRate" && v != null && (!Number.isFinite(v) || v < 0),
      )
    )
      throw Error("Targets and constraints must be zero or greater.");
    if (t.showRate != null && (t.showRate <= 0 || t.showRate > 1))
      throw Error("Show-up rate must be greater than 0 and no more than 1.");
    persist();
    render();
    toast("Targets updated");
  });
}
function editBet(i) {
  const isNew = i == null;
  const b = isNew
    ? {
        rank: data.bets.length + 1,
        name: "",
        owner: "",
        lift: 0,
        budget: 0,
        status: "Planned",
        hypothesis: "",
        successSignal: "",
        stopRule: "",
      }
    : { ...data.bets[i] };
  const fields = `<div class="form-grid">${field("name", "Growth bet", b.name)}${field("owner", "Owner", b.owner)}${field("lift", "Estimated incremental attendees", b.lift, "number")}${field("budget", `Budget cap (${currencyCode()})`, b.budget, "number")}<label class="field"><span>Status</span><select name="status">${["Planned", "Testing", "Scale", "Change", "Stopped"].map((x) => `<option ${x === b.status ? "selected" : ""}>${x}</option>`).join("")}</select></label><label class="field wide"><span>Hypothesis</span><textarea name="hypothesis">${esc(b.hypothesis)}</textarea></label><label class="field wide"><span>Success signal</span><textarea name="successSignal">${esc(b.successSignal)}</textarea></label><label class="field wide"><span>Stop / change threshold</span><textarea name="stopRule">${esc(b.stopRule)}</textarea></label></div>`;
  openModal(
    isNew ? "Add growth experiment" : "Update growth bet",
    fields,
    (fd) => {
      const out = Object.fromEntries(fd);
      out.rank = b.rank;
      out.lift = Number(out.lift) || 0;
      out.budget = Number(out.budget) || 0;
      if (!out.name.trim()) throw Error("Experiment name is required.");
      if (isNew) data.bets.push(out);
      else Object.assign(data.bets[i], out);
      persist();
      render();
      toast(isNew ? "Experiment added" : "Growth bet updated");
    },
  );
}
function editTask(i) {
  const t =
    i == null
      ? {
          title: "",
          initiative: "General",
          owner: "Unassigned",
          due: "",
          status: "Not started",
          notes: "",
        }
      : { ...data.tasks[i] };
  const fields = `<div class="form-grid">${field("title", "Task", t.title)}${field("initiative", "Related initiative", t.initiative)}${field("owner", "Owner", t.owner)}${field("due", "Deadline", t.due, "date")}<label class="field"><span>Status</span><select name="status">${["Not started", "In progress", "Blocked", "Done"].map((x) => `<option ${x === t.status ? "selected" : ""}>${x}</option>`).join("")}</select></label><label class="field wide"><span>Action notes</span><textarea name="notes">${esc(t.notes)}</textarea></label></div>`;
  openModal(i == null ? "Add task" : "Update task", fields, (fd) => {
    const out = Object.fromEntries(fd);
    if (!out.title.trim()) throw Error("Task title is required.");
    if (i == null) data.tasks.unshift({ id: crypto.randomUUID(), ...out });
    else Object.assign(data.tasks[i], out);
    persist();
    renderExecution();
    toast("Task saved");
  });
}
function bind() {
  $("#nav").onclick = (e) => {
    const b = e.target.closest("[data-view]");
    if (!b) return;
    $$(".view").forEach((x) =>
      x.classList.toggle("active", x.id === `view-${b.dataset.view}`),
    );
    $$("#nav button").forEach((x) => x.classList.toggle("active", x === b));
    $("#crumb").textContent = b.innerText.trim().replace(/^\S+\s*/, "");
  };
  $("#chartMetric").onchange = (e) => {
    drawBars(e.target.value);
    drawCampaignImpact(e.target.value);
  };
  $("#weeklyMetric").onchange = (e) => drawWeeklyTrend(e.target.value);
  $("#datasetSelect").onchange = (e) => activateDataset(e.target.value);
  $("#removeDataset").onclick = removeDataset;
  $("#compareSelect").onchange = () => {
    renderCompare();
    renderContext();
  };
  $("#compareMetric").onchange = renderCompare;
  $("#targetsBtn").onclick = editTargets;
  $("#addCampaign").onclick = () => editCampaign(null);
  $("#addTask").onclick = () => editTask(null);
  $("#addBet").onclick = () => editBet(null);
  $("#resetBtn").onclick = () => {
    if (
      confirm(
        "Clear the active dataset from the dashboard? Saved uploads will remain available in the selector.",
      )
    ) {
      activeId = "";
      data = blankState();
      localStorage.setItem(KEY, JSON.stringify({ library, activeId }));
      $("#messages").innerHTML =
        '<div class="assistant">Choose or import a dataset before asking questions. I will use the selected data only.</div>';
      render();
      toast("Active data cleared");
    }
  };
  $("#fileInput").onchange = importFiles;
  $("#loadReference").onclick = loadReferenceDataset;
  $("#importComparison").onclick = () => $("#fileInput").click();
  $("#modalForm").onsubmit = (e) => {
    e.preventDefault();
    try {
      modalSave(new FormData(e.currentTarget));
      $("#modal").close();
    } catch (err) {
      toast(err.message);
    }
  };
  $("#closeModal").onclick = $("#cancelModal").onclick = () =>
    $("#modal").close();
  $$(".prompt-chips button").forEach(
    (b) =>
      (b.onclick = () => {
        $("#chatInput").value = b.textContent;
        $("#chatInput").focus();
      }),
  );
  $("#chatForm").onsubmit = chat;
}
function normalizeHeader(s) {
  return String(s)
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/[_-]/g, " ")
    .replace(/\s+/g, " ");
}
function isoDate(x) {
  if (x == null || x === "") return "";
  const s = String(x).trim(),
    n = Number(s);
  if (/^\d+(?:\.\d+)?$/.test(s) && n > 20000 && n < 80000)
    return new Date((n - 25569) * 86400000).toISOString().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}
const aliases = {
  name: ["campaign", "campaign name", "name", "channel", "source"],
  owner: ["owner", "lead", "campaign owner"],
  reach: ["reach", "reported reach", "campaign reach"],
  sessions: ["sessions", "landing sessions", "landing page sessions"],
  starts: [
    "starts",
    "registration starts",
    "registration started",
    "registration start count",
  ],
  registrations: [
    "registrations",
    "registration",
    "registered",
    "registration count",
    "total registrations",
  ],
  confirmed: ["confirmed", "confirmed registrations", "confirmed count"],
  cancelled: ["cancelled", "canceled", "cancelled registrations"],
  waitlisted: ["waitlisted", "waitlist", "waitlisted registrations"],
  interested: ["interested", "interested registrations"],
  attendees: [
    "attendees",
    "unique attendees",
    "unique external attendees",
    "checkins",
    "check ins",
    "visitors",
    "check ins (unique)",
  ],
  spend: [
    "spend",
    "cost",
    "marketing spend",
    "marketing spend inr",
    "spend inr",
    "cost inr",
    "budget spent",
    "total spend",
  ],
  impressions: ["impressions"],
  clicks: ["clicks"],
  interactions: ["interactions", "tracked interactions", "engagements"],
  identified: [
    "identified",
    "identified people",
    "identified external people",
    "leads",
  ],
  date: ["date", "week", "activity date", "week start", "period", "event date"],
};
function parseCSV(s) {
  const rows = [];
  let row = [],
    v = "",
    q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '"' && q && s[i + 1] === '"') {
      v += '"';
      i++;
    } else if (c === '"') q = !q;
    else if (c === "," && !q) {
      row.push(v);
      v = "";
    } else if ((c === "\n" || c === "\r") && !q) {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(v);
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
      v = "";
    } else v += c;
  }
  if (q) throw Error("CSV has an unclosed quoted field.");
  row.push(v);
  if (row.some((x) => x.trim())) rows.push(row);
  if (rows.length < 2)
    throw Error("File needs a header row and at least one campaign record.");
  return rows;
}
async function parseXLSX(file) {
  if (file.size > 25000000)
    throw Error(
      "This workbook is larger than 25 MB. Split it into smaller files or save its campaign summary as CSV.",
    );
  if (typeof DecompressionStream === "undefined")
    throw Error(
      "This browser cannot open XLSX files directly. Save the sheet as CSV and import that file.",
    );
  const bytes = new Uint8Array(await file.arrayBuffer()),
    view = new DataView(bytes.buffer);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--)
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  if (end < 0)
    throw Error("This XLSX file does not have a readable ZIP directory.");
  const count = view.getUint16(end + 10, true),
    offset = view.getUint32(end + 16, true),
    decoder = new TextDecoder(),
    files = {};
  let p = offset,
    totalInflated = 0;
  for (let n = 0; n < count; n++) {
    if (p + 46 > bytes.length || view.getUint32(p, true) !== 0x02014b50)
      throw Error("This XLSX file has a damaged ZIP directory.");
    const method = view.getUint16(p + 10, true),
      size = view.getUint32(p + 20, true),
      uncompressedSize = view.getUint32(p + 24, true),
      nl = view.getUint16(p + 28, true),
      el = view.getUint16(p + 30, true),
      cl = view.getUint16(p + 32, true),
      local = view.getUint32(p + 42, true),
      name = decoder.decode(bytes.slice(p + 46, p + 46 + nl));
    totalInflated += uncompressedSize;
    if (totalInflated > 100000000)
      throw Error("This workbook expands beyond the 100 MB safety limit.");
    if (local + 30 > bytes.length || view.getUint32(local, true) !== 0x04034b50)
      throw Error("This XLSX file contains a damaged worksheet entry.");
    const ln = view.getUint16(local + 26, true),
      le = view.getUint16(local + 28, true),
      dataStart = local + 30 + ln + le,
      dataEnd = dataStart + size;
    if (dataEnd > bytes.length)
      throw Error("This XLSX file contains a truncated worksheet entry.");
    const chunk = bytes.slice(dataStart, dataEnd);
    let content;
    if (method === 0) content = chunk;
    else if (method === 8) {
      const stream = new Blob([chunk])
        .stream()
        .pipeThrough(new DecompressionStream("deflate-raw"));
      content = new Uint8Array(await new Response(stream).arrayBuffer());
    } else {
      p += 46 + nl + el + cl;
      continue;
    }
    files[name] = decoder.decode(content);
    p += 46 + nl + el + cl;
  }
  const shared = files["xl/sharedStrings.xml"]
      ? Array.from(
          new DOMParser()
            .parseFromString(files["xl/sharedStrings.xml"], "text/xml")
            .querySelectorAll("si"),
        ).map((x) =>
          [...x.querySelectorAll("t")].map((t) => t.textContent).join(""),
        )
      : [],
    workbook = files["xl/workbook.xml"],
    rels = files["xl/_rels/workbook.xml.rels"];
  if (!workbook) throw Error("Could not read the workbook tab list.");
  const relDoc = new DOMParser().parseFromString(
      rels || "<Relationships/>",
      "text/xml",
    ),
    relMap = new Map(
      [...relDoc.getElementsByTagName("Relationship")].map((r) => [
        r.getAttribute("Id"),
        r.getAttribute("Target"),
      ]),
    ),
    bookDoc = new DOMParser().parseFromString(workbook, "text/xml"),
    sheets = {},
    resolve = (target) => {
      const raw = target.startsWith("/")
          ? target.slice(1)
          : target.startsWith("xl/")
            ? target
            : `xl/${target}`,
        parts = raw.split("/"),
        out = [];
      for (const part of parts)
        if (part === "..") out.pop();
        else if (part !== "." && part) out.push(part);
      return out.join("/");
    };
  for (const sh of bookDoc.getElementsByTagName("sheet")) {
    const rid =
        sh.getAttribute("r:id") ||
        sh.getAttributeNS(
          "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
          "id",
        ),
      target = relMap.get(rid);
    if (!target) continue;
    const path = resolve(target),
      xmlText = files[path];
    if (!xmlText) continue;
    const xml = new DOMParser().parseFromString(xmlText, "text/xml"),
      matrix = [];
    for (const r of xml.getElementsByTagName("row")) {
      const row = [];
      for (const c of r.getElementsByTagName("c")) {
        const ref = c.getAttribute("r") || "",
          col = ref.match(/^[A-Z]+/)?.[0];
        if (!col) continue;
        let ci = 0;
        for (const ch of col) ci = ci * 26 + ch.charCodeAt(0) - 64;
        ci--;
        const typ = c.getAttribute("t"),
          v = c.getElementsByTagName("v")[0]?.textContent ?? "";
        row[ci] =
          typ === "s"
            ? shared[Number(v)] || ""
            : typ === "inlineStr"
              ? [...c.getElementsByTagName("t")]
                  .map((t) => t.textContent)
                  .join("")
              : v;
      }
      matrix.push(row.map((x) => x ?? ""));
    }
    sheets[sh.getAttribute("name") || path] = matrix;
  }
  if (!Object.keys(sheets).length)
    throw Error("Could not read any worksheets in this XLSX file.");
  return { sheets };
}
function matrixRecords(matrix) {
  if (!matrix?.length) return [];
  if (!Array.isArray(matrix[0])) return matrix;
  const known = new Set([
    "campaign",
    "campaign name",
    "campaign id",
    "name",
    "activity date",
    "person id",
    "registration id",
  ]);
  let hi = 0;
  for (let i = 0; i < Math.min(matrix.length, 8); i++) {
    const vals = matrix[i].map(normalizeHeader);
    if (vals.filter((v) => known.has(v)).length > 0) {
      hi = i;
      break;
    }
  }
  const heads = matrix[hi].map((x) => String(x || "").trim());
  return matrix
    .slice(hi + 1)
    .filter((row) => row.some((x) => String(x ?? "").trim() !== ""))
    .map((row) => Object.fromEntries(heads.map((h, i) => [h, row[i] ?? ""])));
}
function assignmentWorkbookToDataset(sheets, fileName) {
  const tableKey = (s) => normalizeHeader(s).replace(/[^a-z0-9]/g, ""),
    tables = Object.fromEntries(
      Object.entries(sheets).map(([name, matrix]) => [
        tableKey(name),
        matrixRecords(matrix),
      ]),
    ),
    find = (names) => names.map((n) => tables[tableKey(n)]).find(Boolean) || [];
  const campaignRows = find(["Campaigns", "Campaign"]),
    daily = find(["Daily Marketing"]),
    people = find(["People"]),
    registrations = find(["Registrations"]),
    history = find(["Registration History"]),
    checkins = find(["Check-ins"]),
    targetRows = find(["Targets"]),
    eventRows = find(["Event"]);
  if (!campaignRows.length)
    throw Error(
      `I found ${Object.keys(sheets).join(", ")} but no Campaigns table. Add a Campaigns tab or import a campaign summary with a Campaign column.`,
    );
  const value = (row, ...names) => {
    for (const n of names) {
      const actual = Object.keys(row || {}).find(
        (k) => tableKey(k) === tableKey(n),
      );
      if (actual && row[actual] !== "" && row[actual] != null)
        return row[actual];
    }
    return null;
  };
  const number = (x, allowNegative = false) => {
    if (x == null || String(x).trim() === "") return null;
    const n = Number(String(x).replace(/[₹,$,\s]/g, ""));
    if (!Number.isFinite(n) || (!allowNegative && n < 0))
      throw Error(
        `Invalid ${allowNegative ? "number" : "non-negative number"} in assignment workbook: ${x}`,
      );
    return n;
  };
  const date = (x) => isoDate(x);
  const byId = new Map(),
    byName = new Map(),
    campaigns = [];
  for (const row of campaignRows) {
    const id = String(value(row, "campaign_id") || ""),
      name = String(value(row, "campaign_name", "name") || "").trim();
    if (!name) continue;
    const campaign = {
      name,
      owner: String(value(row, "owner_name", "owner") || "Unassigned"),
      objective: String(value(row, "objective") || ""),
      audience: String(value(row, "target_audience", "audience") || ""),
      campaignId: id,
      reach: 0,
      sessions: 0,
      starts: 0,
      registrations: 0,
      confirmed: 0,
      cancelled: 0,
      waitlisted: 0,
      interested: 0,
      attendees: 0,
      identified: 0,
      spend: 0,
      impressions: 0,
      clicks: 0,
      interactions: 0,
      interactionTypes: {},
    };
    campaigns.push(campaign);
    byName.set(name, campaign);
    if (id) byId.set(id, campaign);
  }
  const unknown = () => {
    let c = byName.get("Unattributed / unknown");
    if (!c) {
      c = {
        name: "Unattributed / unknown",
        owner: "Unattributed",
        objective: "Source was not recorded",
        campaignId: "",
        reach: 0,
        sessions: 0,
        starts: 0,
        registrations: 0,
        confirmed: 0,
        cancelled: 0,
        waitlisted: 0,
        interested: 0,
        attendees: 0,
        identified: 0,
        spend: 0,
        impressions: 0,
        clicks: 0,
        interactions: 0,
        interactionTypes: {},
      };
      campaigns.push(c);
      byName.set(c.name, c);
    }
    return c;
  };
  const campaignFor = (row) =>
      byId.get(String(value(row, "campaign_id") || "")) ||
      byName.get(
        String(value(row, "campaign_name", "first_campaign_name") || ""),
      ) ||
      unknown(),
    available = new Set();
  const dailyMap = {
    impressions: ["impressions"],
    clicks: ["clicks"],
    reach: ["reported_reach", "reach"],
    sessions: ["landing_page_sessions", "sessions"],
    starts: ["registration_starts", "starts"],
    spend: ["marketing_spend_inr", "spend"],
  };
  for (const row of daily) {
    const c = campaignFor(row);
    for (const [field, columns] of Object.entries(dailyMap)) {
      const v = value(row, ...columns);
      if (v != null) {
        c[field] += number(v, field === "spend");
        available.add(field);
      }
    }
    const day = date(value(row, "activity_date", "date", "week"));
    if (day) {
      c.weekly ??= [];
      let w = c.weekly.find((x) => x.week === day);
      if (!w) {
        w = {
          week: day,
          impressions: 0,
          clicks: 0,
          reach: 0,
          sessions: 0,
          starts: 0,
          spend: 0,
        };
        c.weekly.push(w);
      }
      for (const [field, columns] of Object.entries(dailyMap)) {
        const v = value(row, ...columns);
        if (v != null) w[field] += number(v, field === "spend");
      }
    }
  }
  const externalIds = new Set(),
    personCampaign = new Map();
  for (const row of people)
    if (String(value(row, "person_type") || "").toLowerCase() === "external") {
      const id = String(value(row, "person_id") || "");
      if (id) {
        externalIds.add(id);
        personCampaign.set(
          id,
          byId.get(String(value(row, "first_campaign_id") || "")) ||
            byName.get(String(value(row, "first_campaign_name") || "")) ||
            null,
        );
      }
    }
  if (people.length) {
    available.add("identified");
    const seen = new Set();
    for (const row of people) {
      const id = String(value(row, "person_id") || "");
      if (!id || !externalIds.has(id) || seen.has(id)) continue;
      seen.add(id);
      const c =
        byId.get(String(value(row, "first_campaign_id") || "")) ||
        byName.get(String(value(row, "first_campaign_name") || "")) ||
        unknown();
      c.identified++;
    }
  }
  const eligible = (row) =>
      !people.length || externalIds.has(String(value(row, "person_id") || "")),
    registrationMap = new Map();
  const interactionRows = find([
      "Interest and Engagement",
      "Engagements",
      "Interactions",
    ]),
    interactionBreakdown = {};
  for (const row of interactionRows) {
    if (!eligible(row)) continue;
    const type = String(
      value(row, "event_type", "interaction_type", "type") || "Unspecified",
    );
    interactionBreakdown[type] = (interactionBreakdown[type] || 0) + 1;
    const campaign = campaignFor(row);
    campaign.interactions++;
    campaign.interactionTypes[type] =
      (campaign.interactionTypes[type] || 0) + 1;
    const day = date(value(row, "occurred_at", "activity_date", "date"));
    if (day) {
      campaign.weekly ??= [];
      let week = campaign.weekly.find((item) => item.week === day);
      if (!week) {
        week = { week: day, interactions: 0 };
        campaign.weekly.push(week);
      }
      week.interactions = (Number(week.interactions) || 0) + 1;
    }
  }
  if (interactionRows.length) available.add("interactions");
  for (const row of registrations) {
    const id = String(value(row, "registration_id") || "");
    if (!id || !eligible(row) || registrationMap.has(id)) continue;
    registrationMap.set(id, row);
    campaignFor(row).registrations++;
  }
  if (registrations.length) available.add("registrations");
  const latest = new Map();
  for (const row of history) {
    const id = String(value(row, "registration_id") || "");
    if (!id || !registrationMap.has(id)) continue;
    const at = String(value(row, "effective_at", "date") || "");
    if (!latest.has(id) || at > latest.get(id).at) latest.set(id, { at, row });
  }
  for (const [id, item] of latest) {
    const status = String(value(item.row, "status") || "").toLowerCase();
    if (
      ["confirmed", "cancelled", "waitlisted", "interested"].includes(status)
    ) {
      campaignFor(registrationMap.get(id))[status]++;
      available.add(status);
    }
  }
  if (history.length)
    for (const k of ["confirmed", "cancelled", "waitlisted", "interested"])
      available.add(k);
  const admitted = new Map();
  for (const row of checkins) {
    const person = String(value(row, "person_id") || "");
    if (people.length && !externalIds.has(person)) continue;
    const result = String(value(row, "result") || "").toLowerCase(),
      verified = String(value(row, "verification") || "").toLowerCase();
    if (result && result !== "admitted") continue;
    if (verified && verified !== "verified") continue;
    const id =
      person || String(value(row, "registration_id", "event_id") || "");
    if (id && !admitted.has(id)) admitted.set(id, row);
  }
  for (const row of admitted.values()) {
    const person = String(value(row, "person_id") || ""),
      registration = String(value(row, "registration_id") || ""),
      registered = registrationMap.get(registration);
    (
      personCampaign.get(person) ||
      (registered ? campaignFor(registered) : campaignFor(row))
    ).attendees++;
  }
  if (checkins.length) available.add("attendees");
  const event = eventRows[0] || {},
    eventName = String(
      value(event, "event_name", "name") || fileName.replace(/\.xlsx$/i, ""),
    ),
    target =
      [...targetRows]
        .sort((x, y) =>
          String(value(x, "effective_at") || "").localeCompare(
            String(value(y, "effective_at") || ""),
          ),
        )
        .at(-1) || {},
    targets = {
      baseAttendees: null,
      stretchAttendees: null,
      registrationGoal: null,
      budget: null,
      showRate: null,
      venueCapacity: null,
    };
  if (targetRows.length) {
    targets.baseAttendees = number(
      value(target, "unique_external_visitors_goal", "base_attendees"),
    );
    targets.registrationGoal = number(value(target, "registration_goal"));
    targets.budget = number(value(target, "marketing_budget_inr", "budget"));
  }
  return {
    datasetId: crypto.randomUUID(),
    datasetName: eventName,
    workspace: {
      name: `${eventName} · Attendee Growth`,
      challenge: "Attendee growth",
      event: eventName,
      period: {
        from: date(value(event, "history_start", "start_date")),
        through: date(value(event, "history_end", "end_date")),
      },
      source: `Uploaded multi-tab workbook: ${fileName}`,
    },
    currency: String(value(event, "currency") || "INR"),
    targets,
    campaigns,
    interactionBreakdown,
    bets: [],
    tasks: [],
    chat: [],
    availableFields: [...available],
    invalidWeeklyFields: [],
    hasDataset: true,
  };
}
function rowsToDataset(rows, fileName, bundle) {
  const norm = normalizeHeader,
    heads = Object.keys(rows[0] || {}),
    mapping = {};
  for (const [k, alts] of Object.entries(aliases)) {
    const h = heads.find((x) => alts.includes(norm(x)));
    if (h) mapping[k] = h;
  }
  if (!mapping.name)
    throw Error(`Could not find a Campaign or Name column in ${fileName}.`);
  const dateKey = mapping.date,
    fields = fieldKeys.filter((k) => mapping[k]),
    byName = new Map();
  for (const source of rows) {
    const name = String(source[mapping.name] || "").trim();
    if (!name) continue;
    const owner = String(source[mapping.owner] || "Unassigned"),
      rec = byName.get(name) || {
        name,
        owner,
        ...Object.fromEntries(fields.map((k) => [k, 0])),
      };
    for (const k of fields) {
      const raw = String(source[mapping[k]] ?? "").replace(/[₹,$,\s]/g, "");
      const value = raw === "" ? 0 : Number(raw);
      if (!Number.isFinite(value) || value < 0)
        throw Error(
          `Invalid ${k} value in ${fileName}; use non-negative numbers.`,
        );
      rec[k] += value;
    }
    if (dateKey) {
      let date = isoDate(source[dateKey]);
      if (date) {
        rec.weekly ??= [];
        let w = rec.weekly.find((x) => x.week === date);
        if (!w) {
          w = { week: date, ...Object.fromEntries(fields.map((k) => [k, 0])) };
          rec.weekly.push(w);
        }
        for (const k of fields) {
          const raw = String(source[mapping[k]] ?? "").replace(/[₹,$,\s]/g, "");
          const value = raw === "" ? 0 : Number(raw);
          if (!Number.isFinite(value) || value < 0)
            throw Error(
              `Invalid ${k} value in ${fileName}; use non-negative numbers.`,
            );
          w[k] += value;
        }
      }
    }
    byName.set(name, rec);
  }
  if (!byName.size)
    throw Error(`No campaign rows with names were found in ${fileName}.`);
  const campaigns = [...byName.values()];
  const targets = bundle?.targets || {
    baseAttendees: null,
    stretchAttendees: null,
    registrationGoal: null,
    budget: null,
    showRate: null,
    venueCapacity: null,
  };
  return {
    datasetId: crypto.randomUUID(),
    datasetName: fileName.replace(/\.(csv|xlsx|xls|json)$/i, ""),
    workspace: {
      ...(bundle?.workspace || {}),
      event:
        bundle?.workspace?.event ||
        fileName.replace(/\.(csv|xlsx|xls|json)$/i, ""),
      source: `Uploaded file: ${fileName}`,
      period: bundle?.workspace?.period || { from: "", through: "" },
    },
    currency: bundle?.currency || "INR",
    targets: { ...blankState().targets, ...targets },
    campaigns,
    invalidWeeklyFields: [],
    bets: bundle?.bets || [],
    tasks: bundle?.tasks || [],
    chat: [],
    availableFields: fields.filter((k) => k !== "date"),
    hasDataset: true,
  };
}
async function importFiles(e) {
  const files = [...e.target.files];
  if (!files.length) return;
  try {
    if (files.some((file) => file.size > 25000000))
      throw Error("Each import file must be 25 MB or smaller.");
    if (files.reduce((total, file) => total + file.size, 0) > 50000000)
      throw Error("Select files totaling 50 MB or less per import.");
    const added = [];
    for (const file of files) {
      let rows,
        bundle = null,
        ds;
      if (file.name.toLowerCase().endsWith(".xls"))
        throw Error(
          "Use .xlsx, .csv, or .json. Older .xls files are not supported.",
        );
      if (file.name.toLowerCase().endsWith(".json")) {
        const obj = JSON.parse(await file.text());
        if (Array.isArray(obj)) rows = obj;
        else if (obj.campaigns || obj.rows || obj.data) {
          bundle = obj;
          rows = obj.campaigns || obj.rows || obj.data;
        } else ds = assignmentWorkbookToDataset(obj, file.name);
      } else if (file.name.toLowerCase().endsWith(".xlsx")) {
        const book = await parseXLSX(file),
          tables = Object.fromEntries(
            Object.entries(book.sheets).map(([name, m]) => [
              normalizeHeader(name).replace(/[^a-z0-9]/g, ""),
              matrixRecords(m),
            ]),
          );
        if (tables.campaigns && tables.dailymarketing)
          ds = assignmentWorkbookToDataset(book.sheets, file.name);
        else {
          const candidates = Object.values(book.sheets).map(matrixRecords),
            first = candidates.find(
              (rs) =>
                rs.length &&
                Object.keys(rs[0]).some((k) =>
                  ["campaign", "campaign name", "name"].includes(
                    normalizeHeader(k),
                  ),
                ),
            );
          if (first) rows = first;
          else
            throw Error(
              `Could not find a campaign summary or the assignment tabs (Campaigns + Daily Marketing) in ${file.name}. Tabs found: ${Object.keys(book.sheets).join(", ") || "none"}.`,
            );
        }
      } else {
        const matrix = parseCSV(await file.text());
        rows = matrixRecords(matrix);
      }
      if (!ds) ds = rowsToDataset(rows, file.name, bundle);
      added.push(ds);
    }
    library.unshift(...added);
    data = added[0];
    activeId = data.datasetId;
    persist();
    render();
    toast(`${added.length} dataset${added.length === 1 ? "" : "s"} imported`);
  } catch (err) {
    toast(err.message);
  } finally {
    e.target.value = "";
  }
}
async function loadReferenceDataset() {
  try {
    let reference = library.find(
      (item) => item.datasetId === REFERENCE_DATASET_ID,
    );
    if (!reference) {
      const response = await fetch(
        "/data/reference/attendee_growth_original.json",
      );
      if (!response.ok)
        throw Error("The reference dataset could not be loaded.");
      const workbook = await response.json();
      reference = assignmentWorkbookToDataset(
        workbook,
        "attendee_growth_original.json",
      );
      reference.datasetId = REFERENCE_DATASET_ID;
      reference.datasetName = "Original assignment data · reference";
      reference.workspace.name = "Original assignment data · reference";
      reference.workspace.source =
        "Original assignment dataset · fictional historical reference · loaded for testing";
      reference.workspace.fictional = true;
      library.unshift(reference);
    }
    activeId = reference.datasetId;
    data = reference;
    persist();
    render();
    toast("Original assignment reference loaded");
  } catch (error) {
    toast(error.message || "Could not load the reference dataset.");
  }
}
function removeDataset() {
  if (!data.datasetId) return;
  if (
    confirm(
      `Remove ${data.datasetName || data.workspace.event} from saved datasets in this browser? The original file will not be deleted.`,
    )
  ) {
    library = library.filter((d) => d.datasetId !== data.datasetId);
    activeId = "";
    data = blankState();
    localStorage.setItem(KEY, JSON.stringify({ library, activeId }));
    render();
    toast("Saved dataset removed");
  }
}
function seriesFor(ds, key) {
  const out = new Map();
  if ((ds?.invalidWeeklyFields || []).includes(key)) return out;
  for (const c of ds?.campaigns || [])
    for (const w of c.weekly || []) {
      if (w[key] == null || !w.week) continue;
      const d = new Date(`${w.week}T00:00:00Z`);
      if (Number.isNaN(d.getTime())) continue;
      d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
      const week = d.toISOString().slice(0, 10);
      out.set(week, (out.get(week) || 0) + Number(w[key] || 0));
    }
  return out;
}
function drawWeeklyTrend(metric) {
  const node = $("#weeklyTrend"),
    select = $("#weeklyMetric");
  if (!node || !select) return;
  const labels = {
      reach: "Reported reach",
      impressions: "Impressions",
      clicks: "Clicks",
      interactions: "Tracked interactions",
      sessions: "Landing sessions",
      starts: "Registration starts",
      spend: "Marketing spend",
      registrations: "Registrations",
      confirmed: "Confirmed registrations",
      attendees: "Attendees",
    },
    dated = Object.keys(labels).filter(
      (k) =>
        !(data.invalidWeeklyFields || []).includes(k) &&
        data.campaigns.some((c) => (c.weekly || []).some((w) => w[k] != null)),
    ),
    selected = dated.includes(metric) ? metric : dated[0] || metric;
  if (
    select.options.length !== dated.length ||
    [...select.options].some((o, i) => o.value !== dated[i])
  )
    select.innerHTML = dated
      .map((k) => `<option value="${k}">${esc(labels[k])}</option>`)
      .join("");
  if (dated.length) select.value = selected;
  const series = seriesFor(data, selected),
    dates = [...series.keys()].sort(),
    values = dates.map((d) => series.get(d)),
    title = labels[selected] || selected;
  if (!dated.length) {
    node.innerHTML = (data.invalidWeeklyFields || []).length
      ? '<p class="muted">Dated trends were hidden for measures edited at campaign-total level because those edits are not assigned to dates. Re-import dated source records to restore a complete trend.</p>'
      : '<p class="muted">No dated campaign activity was provided in this dataset. Add a Date/Week column to see a trend.</p>';
    return;
  }
  if (dates.length < 2) {
    node.innerHTML = `<p class="muted">A weekly trend needs at least two dated records. This dataset has ${dates.length} available week${dates.length === 1 ? "" : "s"} for ${esc(title)}.</p>`;
    return;
  }
  const W = 720,
    H = 220,
    pad = { l: 42, r: 16, t: 18, b: 32 },
    hi = Math.max(...values, 1),
    x = (i) =>
      pad.l + (i * (W - pad.l - pad.r)) / Math.max(dates.length - 1, 1),
    y = (v) => H - pad.b - (v / hi) * (H - pad.t - pad.b),
    pts = values.map((v, i) => `${x(i)},${y(v)}`).join(" "),
    ticks = [0, 0.25, 0.5, 0.75, 1],
    shown = dates
      .map((d, i) =>
        i === 0 ||
        i === dates.length - 1 ||
        i % Math.ceil(dates.length / 5) === 0
          ? `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" font-size="9" fill="#738294">${esc(d)}</text>`
          : "",
      )
      .join("");
  node.innerHTML = `<div class="trend-summary"><b>${esc(title)}</b><span>${dates.length} weeks · ${esc(dates[0])} to ${esc(dates.at(-1))}</span></div><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Weekly ${esc(title)}">${ticks.map((t) => `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(hi * t)}" y2="${y(hi * t)}" stroke="#e8edf0"/><text x="${pad.l - 8}" y="${y(hi * t) + 3}" text-anchor="end" font-size="8" fill="#8795a2">${esc(metric === "spend" ? money(hi * t) : num(hi * t))}</text>`).join("")}<polyline points="${pts}" fill="none" stroke="#167d7d" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${values.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="3.5" fill="#da8c4c"><title>${esc(dates[i])}: ${esc(metric === "spend" ? money(v) : num(v))}</title></circle>`).join("")}${shown}</svg>`;
}
function renderCompare() {
  renderSelectors();
  const id = $("#compareSelect")?.value,
    other = getDataset(id),
    ok = !!(
      data.hasDataset &&
      id &&
      id !== activeId &&
      other?.campaigns?.length
    );
  $("#compareEmpty").hidden = ok;
  $("#compareContent").hidden = !ok;
  if (!ok) return;
  const metric = $("#compareMetric").value || "attendees",
    label =
      metric === "spend" ? "Spend" : metric[0].toUpperCase() + metric.slice(1),
    aOk = available(metric),
    bOk = other.availableFields.includes(metric),
    a = aOk ? total(metric) : null,
    b = bOk
      ? other.campaigns.reduce((n, c) => n + (Number(c[metric]) || 0), 0)
      : null,
    max = Math.max(a || 0, b || 0, 1);
  $("#compareTitle").textContent = label;
  $("#compareBars").innerHTML =
    [
      [data.datasetName || data.workspace.event, a, aOk, "var(--orange)"],
      [other.datasetName || other.workspace.event, b, bOk, "var(--teal)"],
    ]
      .map(
        ([name, v, has, color]) =>
          `<div class="compare-row"><span>${esc(name)}</span><div class="track"><i style="width:${has ? ((v || 0) / max) * 100 : 0}%;background:${color}"></i></div><b>${has ? (metric === "spend" ? money(v) : num(v)) : "Not provided"}</b></div>`,
      )
      .join("") +
    `<div class="compare-delta"><b>Difference</b><span>${!aOk || !bOk ? "Cannot compare: this measure is missing from one or both datasets." : `${metric === "spend" ? money(Math.abs(a - b)) : num(Math.abs(a - b))} ${a >= b ? "higher in selected dataset" : "higher in comparison dataset"}${Math.max(a, b) ? ` · ${pct(Math.abs(a - b), Math.max(a, b))} gap` : ""}`}</span></div>`;
  const funnel = [
    ["reach", "sessions"],
    ["sessions", "starts"],
    ["starts", "registrations"],
    ["registrations", "confirmed"],
    ["confirmed", "attendees"],
  ];
  const rateRows = funnel
    .map(([from, to]) => {
      const get = (ds, k) =>
        ds.availableFields.includes(k)
          ? ds.campaigns.reduce((n, c) => n + (Number(c[k]) || 0), 0)
          : null;
      const av = get(data, from),
        an = get(data, to),
        bv = get(other, from),
        bn = get(other, to);
      return `<div class="compare-rate"><b>${from} → ${to}</b><span>${av != null && an != null ? pct(an, av) : "N/A"}</span><span>${bv != null && bn != null ? pct(bn, bv) : "N/A"}</span></div>`;
    })
    .join("");
  $("#compareRates").innerHTML =
    `<div class="compare-rate compare-labels"><b>Stage</b><span>${esc(data.datasetName || "Selected")}</span><span>${esc(other.datasetName || "Comparison")}</span></div>${rateRows}`;
  $("#compareCampaigns").innerHTML = [
    [data.datasetName || data.workspace.event, data],
    [other.datasetName || other.workspace.event, other],
  ]
    .map(
      ([title, ds], idx) =>
        `<div class="compare-campaign-set"><h3>${esc(title)}</h3>${
          !ds.availableFields.includes(metric)
            ? '<p class="muted">Measure not provided in this dataset.</p>'
            : [...ds.campaigns]
                .sort(
                  (x, y) => (Number(y[metric]) || 0) - (Number(x[metric]) || 0),
                )
                .map(
                  (c) =>
                    `<div class="bar-row"><span>${esc(c.name)}</span><div class="track"><i style="width:${((Number(c[metric]) || 0) / Math.max(...ds.campaigns.map((x) => Number(x[metric]) || 0), 1)) * 100}%;background:${idx ? "var(--teal)" : "var(--orange)"}"></i></div><b>${metric === "spend" ? money(c[metric]) : num(c[metric])}</b></div>`,
                )
                .join("")
        }</div>`,
    )
    .join("");
  drawTrend(data, other, metric);
}
function drawTrend(first, second, metric) {
  const a = seriesFor(first, metric),
    b = seriesFor(second, metric),
    dates = [...new Set([...a.keys(), ...b.keys()])].sort(),
    node = $("#trendChart");
  if (a.size < 2 || b.size < 2) {
    const missing = [
      a.size < 2 ? first.datasetName || first.workspace.event : "",
      b.size < 2 ? second.datasetName || second.workspace.event : "",
    ]
      .filter(Boolean)
      .join(" and ");
    node.innerHTML = `<p class="muted">Trend comparison unavailable: ${esc(missing)} ${missing.includes(" and ") ? "do not" : "does not"} have at least two dated records for ${esc(metric)}. Only measures with dates in both selected datasets can be compared over time.</p>`;
    return;
  }
  const vals = [...a.values(), ...b.values()],
    hi = Math.max(...vals, 1),
    W = 660,
    H = 210,
    pad = 30,
    x = (i) => pad + (i * (W - 2 * pad)) / Math.max(dates.length - 1, 1),
    y = (v) => H - pad - (v / hi) * (H - 2 * pad),
    line = (m, color) => {
      const pts = dates
        .map((d, i) => (m.has(d) ? `${x(i)},${y(m.get(d))}` : null))
        .filter(Boolean)
        .join(" ");
      return m.size > 1
        ? `<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`
        : "";
    };
  node.innerHTML = `<div class="trend-legend"><span><i class="legend-orange"></i>${esc(first.datasetName || first.workspace.event)}</span><span><i class="legend-teal"></i>${esc(second.datasetName || second.workspace.event)}</span></div><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(metric)} by date"><path d="M${pad} ${pad}V${H - pad}H${W - pad}" fill="none" stroke="#dfe6ea"/>${line(a, "#da8c4c")}${line(b, "#167d7d")}${dates
    .filter(
      (_, i) =>
        i === 0 ||
        i === dates.length - 1 ||
        i % Math.ceil(dates.length / 5) === 0,
    )
    .map((d) => {
      let i = dates.indexOf(d);
      return `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" font-size="9" fill="#738294">${esc(d.slice(0, 10))}</text>`;
    })
    .join("")}</svg>`;
}

async function checkAI() {
  try {
    const r = await fetch("/api/status");
    const d = await r.json();
    $("#aiStatus").textContent = d.configured
      ? "AI connected"
      : "AI key not configured";
    $("#aiStatus").classList.toggle("connected", d.configured);
  } catch {
    $("#aiStatus").textContent = "AI service unavailable";
  }
}
function snapshot() {
  const stages = [
      ["reach", "Reported reach"],
      ["sessions", "Landing sessions"],
      ["starts", "Registration starts"],
      ["registrations", "Registrations"],
      ["confirmed", "Confirmed registrations"],
      ["attendees", "Verified attendees"],
    ],
    present = stages.filter(([k]) => available(k)),
    funnelDrops = present.slice(1).map((stage, i) => {
      const previous = present[i],
        from = total(previous[0]),
        to = total(stage[0]);
      return {
        from: previous[1],
        to: stage[1],
        fromCount: from,
        toCount: to,
        dropPercent: from
          ? Number((((from - to) / from) * 100).toFixed(2))
          : null,
        absoluteLost: from - to,
      };
    }),
    largestFunnelDrop = [...funnelDrops].sort(
      (a, b) => (b.dropPercent ?? -1) - (a.dropPercent ?? -1),
    )[0],
    comparison = getDataset($("#compareSelect")?.value),
    comparisonData =
      comparison && comparison.datasetId !== activeId
        ? {
            datasetName: comparison.datasetName || comparison.workspace.event,
            workspace: comparison.workspace,
            availableFields: comparison.availableFields,
            targets: comparison.targets,
            actuals: Object.fromEntries(
              [...fieldKeys].map((k) => [
                k,
                comparison.availableFields.includes(k)
                  ? comparison.campaigns.reduce(
                      (n, c) => n + (Number(c[k]) || 0),
                      0,
                    )
                  : null,
              ]),
            ),
            campaigns: comparison.campaigns,
          }
        : null;
  return {
    workspace: data.workspace,
    datasetName: data.datasetName,
    availableFields: data.availableFields,
    targets: data.targets,
    actuals: Object.fromEntries(
      [...fieldKeys].map((k) => [k, available(k) ? total(k) : null]),
    ),
    funnelAnalysis: {
      orderedStages: present.map(([key, label]) => ({
        label,
        count: total(key),
      })),
      drops: funnelDrops,
      largestPercentageDrop: largestFunnelDrop || null,
    },
    comparison: comparisonData,
    campaigns: data.campaigns,
    interactionBreakdown: data.interactionBreakdown,
    bets: data.bets,
    tasks: data.tasks,
    missing: [
      "unprovided metrics",
      "venue capacity if absent",
      "individual funnel journeys",
      "causal incrementality",
    ],
  };
}
async function chat(e) {
  e.preventDefault();
  let q = $("#chatInput").value.trim();
  if (!q) return;
  $("#chatInput").value = "";
  const box = $("#messages");
  if (!data.hasDataset || !data.campaigns.length) {
    box.insertAdjacentHTML(
      "beforeend",
      `<div class="user">${esc(q)}</div><div class="assistant">No campaign data is loaded yet. Import a CSV, XLSX, or JSON dataset, then I can answer from that workspace.</div>`,
    );
    box.scrollTop = box.scrollHeight;
    return;
  }
  box.insertAdjacentHTML(
    "beforeend",
    `<div class="user">${esc(q)}</div><div class="assistant pending">Thinking…</div>`,
  );
  box.scrollTop = box.scrollHeight;
  try {
    const msgs = [...data.chat, { role: "user", text: q }].slice(-10);
    const r = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ snapshot: snapshot(), messages: msgs }),
    });
    const d = await r.json();
    if (!r.ok) throw Error(d.error || "AI request failed");
    data.chat.push(
      { role: "user", text: q },
      { role: "assistant", text: d.answer },
    );
    const pending = box.querySelector(".pending");
    pending.classList.remove("pending");
    pending.textContent =
      d.answer +
      (d.evidence?.length ? `\nEvidence: ${d.evidence.join(" · ")}` : "");
    if (
      d.task_suggestion?.proposed &&
      confirm(
        `Add this suggested task?\n\n${d.task_suggestion.title}\n\n${d.task_suggestion.rationale}`,
      )
    ) {
      data.tasks.unshift({
        id: crypto.randomUUID(),
        title: d.task_suggestion.title,
        initiative: d.task_suggestion.initiative || "General",
        owner: d.task_suggestion.owner || "Unassigned",
        due: d.task_suggestion.due_date || "",
        status: "Not started",
        notes: d.task_suggestion.rationale || "",
      });
      persist();
      renderExecution();
    }
  } catch (err) {
    const p = box.querySelector(".pending");
    p.classList.remove("pending");
    p.textContent = err.message;
  }
  box.scrollTop = box.scrollHeight;
}
init();
