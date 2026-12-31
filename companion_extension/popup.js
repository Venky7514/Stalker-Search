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

async function checkPairing(candidate) {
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
    // The app proves it knows the code. The code never leaves extension storage or the popup.
    const challenge = Array.from(crypto.getRandomValues(new Uint8Array(32)),
      b => b.toString(16).padStart(2, "0")).join("");
    const response = await fetch(origin + "/api/session", {
      headers: { "X-Stalker-Companion": "1", "X-Stalker-Challenge": challenge },
      redirect: "error", cache: "no-store", signal: AbortSignal.timeout(3500),
    });
    if (!response.ok) throw new Error();
    const session = await response.json();
    if (request !== revision) return false;
    if (!/^[a-f0-9]{64}$/.test(session.token)) throw new Error();
    if (session.pairingProof === undefined) {
      showStatus("Update Stalker Search to 1.3.1 or newer to verify pairing.");
      return false;
    }
    if (!session.pairingProof || !candidate) {
      showStatus(session.pairingProof ? "Paste your code below." : "Generate a code in Pair Firefox first.");
      return false;
    }
    if (!/^[a-f0-9]{64}$/.test(session.pairingProof)) throw new Error();
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey("raw", encoder.encode(candidate),
      { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    const proof = Uint8Array.from(session.pairingProof.match(/../g), pair => parseInt(pair, 16));
    const valid = await crypto.subtle.verify("HMAC", key, proof,
      encoder.encode(`stalker-pair-v1:${port}:${challenge}`));
    if (request !== revision) return false;
    showStatus(valid ? `Paired on port ${port}` : "Code does not match. Check Pair Firefox and the port.", valid);
    return valid;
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
  await checkPairing(pairingKey);
}

portInput.addEventListener("input", () => {
  revision++;
  message.textContent = "";
  dashboard.removeAttribute("href");
  showStatus("Check the dashboard port.");
});
portInput.addEventListener("change", async () => {
  const { pairingKey } = await browser.storage.local.get("pairingKey");
  if (!save.disabled && await checkPairing(pairingKey)) {
    await browser.storage.local.set({ dashboardPort: Number(portInput.value) });
  }
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  const candidate = code.value;
  save.disabled = portInput.disabled = code.disabled = true;
  message.textContent = "";
  try {
    if (!await checkPairing(candidate)) return;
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
