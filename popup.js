// Toolbar popup: click the extension icon on a job page to save it in one step.
// It reads the current tab's title and link (allowed by the "activeTab" permission).

const company = document.getElementById("p-company");
const role = document.getElementById("p-role");
const url = document.getElementById("p-url");
const source = document.getElementById("p-source");
const status = document.getElementById("p-status");
const message = document.getElementById("message");
const form = document.getElementById("save-form");

// Make a best guess at role and company from a page title like "Data Engineer at Stripe | LinkedIn"
function guessFromTitle(title) {
  const main = (title || "").split(" | ")[0].trim();
  const match = main.match(/^(.*?)\s+at\s+(.+)$/i);
  if (match) return { role: match[1].trim(), company: match[2].trim() };
  return { role: main, company: "" };
}

function fillSelect(select, values) {
  values.forEach((value) => {
    const opt = document.createElement("option");
    opt.value = value;
    opt.textContent = value;
    select.append(opt);
  });
}

async function init() {
  fillSelect(source, SOURCES);
  fillSelect(status, STATUSES);

  // Prefill from the tab you are looking at
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && isWebUrl(tab.url)) {
      const guess = guessFromTitle(tab.title);
      role.value = guess.role;
      company.value = guess.company;
      url.value = tab.url;
    }
  } catch (error) {
    // If the tab can't be read, the form simply stays empty
  }

  (company.value ? role : company).focus();
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  await addApp({
    company: company.value,
    role: role.value,
    source: source.value,
    url: url.value,
    status: status.value,
  });
  message.textContent = "Saved.";
  setTimeout(() => window.close(), 700);
});

// Open the tracker (a blank new tab shows it, because this extension owns the new tab page)
document.getElementById("open-tracker").addEventListener("click", () => {
  chrome.tabs.create({});
  window.close();
});

init();
