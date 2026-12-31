const dot = document.getElementById("status-dot");
const statusText = document.getElementById("status-text");
const form = document.getElementById("pair");
const portInput = document.getElementById("dashboard-port");
const dashboard = document.getElementById("dashboard");
const code = document.getElementById("code");
const message = document.getElementById("paired");
const save = form.querySelector("button");
let revision = 0;

function showStatus(text, verified = false) {
  dot.classList.toggle("online", verified);
  statusText.textContent = text;
}

async function checkDashboard(candidate) {
  const request = ++revision;
  const port = Number(portInput.value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    dashboard.removeAttribute("href");
    showStatus("Enter a port from 1 to 65535.");
    return false;
  }
  const origin = `http://127.0.0.1:${port}`;
  dashboard.href = origin + "/";
  showStatus("Checking the local app…");
  try {
    const response = await fetch(origin + "/api/session", {
      headers: { "X-Stalker-Companion": "1" },
      redirect: "error", cache: "no-store", signal: AbortSignal.timeout(3500),
    });
    if (!response.ok) throw new Error();
    const session = await response.json();
    if (request !== revision) return false;
    if (!/^[a-f0-9]{64}$/.test(session.token)) throw new Error();
    showStatus("Local app running on port " + port, true);
    return true;
  } catch {
    if (request === revision) showStatus(`Cannot reach Stalker Search on port ${port}.`);
    return false;
  }
}

async function initialize() {
  const { dashboardPort = 7878, pairingKey } = await browser.storage.local.get(["dashboardPort", "pairingKey"]);
  portInput.value = dashboardPort;
  portInput.disabled = false;
  save.disabled = false;
  await checkDashboard(pairingKey);
}

portInput.addEventListener("input", () => {
  revision++;
  message.textContent = "";
  dashboard.removeAttribute("href");
  showStatus("Check the dashboard port.");
});
portInput.addEventListener("change", async () => {
  const { pairingKey } = await browser.storage.local.get("pairingKey");
  if (!save.disabled && await checkDashboard(pairingKey)) {
    await browser.storage.local.set({ dashboardPort: Number(portInput.value) });
  }
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  const candidate = code.value;
  save.disabled = portInput.disabled = code.disabled = true;
  message.textContent = "";
  try {
    if (!await checkDashboard(candidate)) return;
    await browser.storage.local.set({ pairingKey: candidate, dashboardPort: Number(portInput.value) });
    message.textContent = "Code saved. Start a new scan.";
  } catch {
    showStatus("Could not save. Try a regular Firefox window.");
  } finally {
    code.value = "";
    save.disabled = portInput.disabled = code.disabled = false;
  }
});

initialize().catch(() => showStatus("Cannot read settings. Try a regular Firefox window."));
