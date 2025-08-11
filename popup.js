const KEY_LAST_SMOKED = "lastSmokedAt";

// Elements
const timerEl = document.getElementById("timer");
const sinceEl  = document.getElementById("since");
const smokedBtn = document.getElementById("smokedBtn");
const setBtn = document.getElementById("setBtn");
const setDialog = document.getElementById("setDialog");
const datetimeInput = document.getElementById("datetime");
const applySetBtn = document.getElementById("applySet");

let tickHandle = null;

function formatDuration(ms) {
  if (ms < 0) ms = 0;
  const s = Math.floor(ms / 1000);
  const days = Math.floor(s / 86400);
  const hours = Math.floor((s % 86400) / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const dd = String(days) + "d";
  const hh = String(hours).padStart(2, "0") + "h";
  const mm = String(mins).padStart(2, "0") + "m";
  const ss = String(secs).padStart(2, "0") + "s";
  return `${dd} ${hh} ${mm} ${ss}`;
}

function getStorage(keys) {
  return new Promise(resolve => chrome.storage.local.get(keys, resolve));
}
function setStorage(obj) {
  return new Promise(resolve => chrome.storage.local.set(obj, resolve));
}

async function ensureInit() {
  const { [KEY_LAST_SMOKED]: last } = await getStorage([KEY_LAST_SMOKED]);
  if (!last) {
    const now = Date.now();
    await setStorage({ [KEY_LAST_SMOKED]: now });
    return now;
  }
  return last;
}

function updateSinceLabel(ts) {
  const d = new Date(ts);
  sinceEl.textContent = `Last reset: ${d.toLocaleString()}`;
}

function startTicker(startTs) {
  if (tickHandle) clearInterval(tickHandle);
  const tick = () => {
    const elapsed = Date.now() - startTs;
    timerEl.textContent = formatDuration(elapsed);
  };
  tick();
  tickHandle = setInterval(tick, 1000);
}

async function boot() {
  const lastTs = await ensureInit();
  updateSinceLabel(lastTs);
  startTicker(lastTs);
}

async function resetToNow() {
  const now = Date.now();
  await setStorage({ [KEY_LAST_SMOKED]: now });
  updateSinceLabel(now);
  startTicker(now);
  smokedBtn.disabled = true;
  setTimeout(() => (smokedBtn.disabled = false), 400);
}

smokedBtn.addEventListener("click", async () => {
  const confirmReset = confirm("Reset timer to now?");
  if (!confirmReset) return;
  await resetToNow();
});

setBtn.addEventListener("click", async () => {
  const { [KEY_LAST_SMOKED]: last } = await getStorage([KEY_LAST_SMOKED]);
  const dt = new Date(last ?? Date.now());
  const pad = (n) => String(n).padStart(2, "0");
  const local = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000);
  const value = `${local.getFullYear()}-${pad(local.getMonth()+1)}-${pad(local.getDate())}T${pad(local.getHours())}:${pad(local.getMinutes())}`;
  datetimeInput.value = value;
  setDialog.showModal();
});

applySetBtn.addEventListener("click", async (e) => {
  e.preventDefault();
  const value = datetimeInput.value;
  if (!value) { setDialog.close(); return; }
  const picked = new Date(value);
  if (Number.isNaN(+picked)) {
    alert("Invalid date/time.");
    return;
  }
  await setStorage({ [KEY_LAST_SMOKED]: picked.getTime() });
  updateSinceLabel(picked.getTime());
  startTicker(picked.getTime());
  setDialog.close();
});

boot();
