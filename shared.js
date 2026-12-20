// Shared helpers used by both the new tab page and the toolbar popup.
// Applications are stored in chrome.storage.local under one key, so both pages see the same data.

const STORAGE_KEY = "applications";
const STATUSES = ["Applied", "Interview", "Offer", "Rejected"];
const SOURCES = ["Web", "Email", "Other"];
const FOLLOW_UP_DAYS = 7; // an "Applied" job with no update for this many days gets flagged

// Today's date as YYYY-MM-DD in local time
function todayISO() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}

// Whole days between a YYYY-MM-DD date and today
function daysSince(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const then = new Date(y, m - 1, d);
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((start - then) / 86400000);
}

async function loadApps() {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  return Array.isArray(result[STORAGE_KEY]) ? result[STORAGE_KEY] : [];
}

async function saveApps(list) {
  await chrome.storage.local.set({ [STORAGE_KEY]: list });
}

// Add one application to the top of the list
async function addApp({ company, role, source, url, appliedOn, status }) {
  const list = await loadApps();
  const date = appliedOn || todayISO();
  list.unshift({
    id: crypto.randomUUID(),
    company: company.trim(),
    role: role.trim(),
    source: SOURCES.includes(source) ? source : "Other",
    url: (url || "").trim(),
    appliedOn: date,
    updatedOn: date,
    status: STATUSES.includes(status) ? status : "Applied",
  });
  await saveApps(list);
}

// Only allow normal web links to be opened from the tracker
function isWebUrl(value) {
  return /^https?:\/\//i.test(value || "");
}
