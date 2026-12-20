// New tab page: shows all applications, lets you add, update, filter, delete and export them.
// Storage helpers (loadApps, saveApps, addApp, ...) live in shared.js.

const els = {
  today: document.getElementById("today"),
  stats: document.getElementById("stats"),
  form: document.getElementById("add-form"),
  company: document.getElementById("f-company"),
  role: document.getElementById("f-role"),
  source: document.getElementById("f-source"),
  url: document.getElementById("f-url"),
  date: document.getElementById("f-date"),
  filters: document.getElementById("filters"),
  body: document.getElementById("apps-body"),
  empty: document.getElementById("empty"),
  exportBtn: document.getElementById("export-csv"),
};

let apps = [];
let activeFilter = "All";

// An "Applied" job with no update for FOLLOW_UP_DAYS days needs a follow up
function isStale(app) {
  return app.status === "Applied" && daysSince(app.updatedOn) >= FOLLOW_UP_DAYS;
}

// Small helper to build an element with text (textContent keeps page titles safe)
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function formatDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IE", { day: "numeric", month: "short", year: "numeric" });
}

// ---------- Summary numbers ----------
function renderStats() {
  const total = apps.length;
  const lastWeek = apps.filter((a) => daysSince(a.appliedOn) < 7).length;
  const interviews = apps.filter((a) => a.status === "Interview" || a.status === "Offer").length;
  const followUp = apps.filter(isStale).length;

  const items = [
    ["Total applications", total, false],
    ["Applied in the last 7 days", lastWeek, false],
    ["Interviews or offers", interviews, false],
    ["Follow up due", followUp, followUp > 0],
  ];

  els.stats.replaceChildren(
    ...items.map(([label, value, alert]) => {
      const box = el("div", alert ? "stat alert" : "stat");
      box.append(el("div", "stat-value", String(value)), el("div", "stat-label", label));
      return box;
    })
  );
}

// ---------- Filter buttons ----------
function renderFilters() {
  const names = ["All", ...STATUSES, "Follow up"];
  els.filters.replaceChildren(
    ...names.map((name) => {
      const btn = el("button", "", name);
      btn.type = "button";
      btn.dataset.filter = name;
      btn.setAttribute("aria-pressed", String(name === activeFilter));
      return btn;
    })
  );
}

function matchesFilter(app) {
  if (activeFilter === "All") return true;
  if (activeFilter === "Follow up") return isStale(app);
  return app.status === activeFilter;
}

// ---------- Table ----------
function renderRows() {
  const visible = apps.filter(matchesFilter);

  els.body.replaceChildren(
    ...visible.map((app) => {
      const row = el("tr");

      row.append(el("td", "company", app.company));

      const roleCell = el("td");
      if (isWebUrl(app.url)) {
        const link = el("a", "", app.role);
        link.href = app.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        roleCell.append(link);
      } else {
        roleCell.textContent = app.role;
      }
      row.append(roleCell);

      row.append(el("td", "muted", app.source));
      row.append(el("td", "muted", formatDate(app.appliedOn)));

      // Status dropdown
      const statusCell = el("td");
      const select = el("select", "status-select");
      select.dataset.id = app.id;
      select.dataset.status = app.status;
      select.setAttribute("aria-label", "Status for " + app.company);
      STATUSES.forEach((s) => {
        const opt = el("option", "", s);
        opt.value = s;
        opt.selected = s === app.status;
        select.append(opt);
      });
      statusCell.append(select);
      row.append(statusCell);

      // Follow up flag
      const flagCell = el("td");
      if (isStale(app)) {
        flagCell.append(el("span", "flag", daysSince(app.updatedOn) + " days, no update"));
      }
      row.append(flagCell);

      // Delete
      const actionCell = el("td");
      const del = el("button", "delete", "Delete");
      del.type = "button";
      del.dataset.id = app.id;
      actionCell.append(del);
      row.append(actionCell);

      return row;
    })
  );

  // Empty state message
  if (visible.length === 0) {
    els.empty.hidden = false;
    els.empty.textContent =
      apps.length === 0
        ? "No applications yet. Add one above, or click the toolbar button on a job page."
        : "Nothing matches this filter.";
  } else {
    els.empty.hidden = true;
  }
}

function render() {
  renderStats();
  renderFilters();
  renderRows();
}

// ---------- Events ----------

// Add application from the form
els.form.addEventListener("submit", async (event) => {
  event.preventDefault();
  await addApp({
    company: els.company.value,
    role: els.role.value,
    source: els.source.value,
    url: els.url.value,
    appliedOn: els.date.value,
    status: "Applied",
  });
  els.form.reset();
  els.date.value = todayISO();
  els.company.focus();
});

// Filter buttons
els.filters.addEventListener("click", (event) => {
  const btn = event.target.closest("button[data-filter]");
  if (!btn) return;
  activeFilter = btn.dataset.filter;
  render();
});

// Change status from the dropdown
els.body.addEventListener("change", async (event) => {
  const select = event.target.closest("select.status-select");
  if (!select) return;
  const list = await loadApps();
  const app = list.find((a) => a.id === select.dataset.id);
  if (!app) return;
  app.status = select.value;
  app.updatedOn = todayISO();
  await saveApps(list);
});

// Delete an application
els.body.addEventListener("click", async (event) => {
  const btn = event.target.closest("button.delete");
  if (!btn) return;
  const list = await loadApps();
  const app = list.find((a) => a.id === btn.dataset.id);
  if (!app) return;
  if (!confirm("Delete " + app.role + " at " + app.company + "?")) return;
  await saveApps(list.filter((a) => a.id !== app.id));
});

// Export everything to a CSV file
els.exportBtn.addEventListener("click", () => {
  const csvCell = (value) => '"' + String(value ?? "").replace(/"/g, '""') + '"';
  const header = ["Company", "Role", "Source", "Link", "Applied", "Status", "Last update"];
  const lines = apps.map((a) =>
    [a.company, a.role, a.source, a.url, a.appliedOn, a.status, a.updatedOn].map(csvCell).join(",")
  );
  const csv = "﻿" + [header.map(csvCell).join(","), ...lines].join("\n");

  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.download = "job-applications-" + todayISO() + ".csv";
  link.click();
  URL.revokeObjectURL(link.href);
});

// Refresh when data changes (for example after saving from the popup)
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes[STORAGE_KEY]) {
    apps = changes[STORAGE_KEY].newValue || [];
    render();
  }
});

// ---------- Start ----------
async function init() {
  SOURCES.forEach((s) => {
    const opt = el("option", "", s);
    opt.value = s;
    els.source.append(opt);
  });
  els.date.value = todayISO();
  els.today.textContent = new Date().toLocaleDateString("en-IE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  apps = await loadApps();
  render();
}

init();
