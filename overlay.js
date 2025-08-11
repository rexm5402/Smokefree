// Smoke-Free Timer overlay (MV3 content script)
// ------------------------------------------------
const KEY_LAST_SMOKED = "lastSmokedAt";
const BOX_ID = "smoke-timer-overlay";
const STYLE_ID = "smoke-timer-style";
const LOG = (...a) => console.log("[SmokeFree]", ...a);

const get = (keys) => new Promise(res => chrome.storage.local.get(keys, res));
const set = (obj) => new Promise(res => chrome.storage.local.set(obj, res));

function formatDuration(ms) {
  if (ms < 0) ms = 0;
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${d}d ${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(sec).padStart(2, "0")}s`;
}

async function waitForBody() {
  if (document.body) return;
  await new Promise((resolve) => {
    const obs = new MutationObserver(() => {
      if (document.body) { obs.disconnect(); resolve(); }
    });
    obs.observe(document.documentElement, { childList: true, subtree: true });
  });
}

function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    #${BOX_ID}{
      position:fixed;
      bottom:20px; right:20px; /* change to top/left if you prefer */
      background:rgba(0,0,0,0.85);
      color:#fff;
      font:13px/1.35 system-ui,-apple-system,Segoe UI,Roboto,Arial;
      padding:10px 14px;
      border-radius:12px;
      z-index:2147483647;
      box-shadow:0 6px 16px rgba(0,0,0,0.35);
      user-select:none;
      display:flex; gap:8px; align-items:center;
    }
    #${BOX_ID} .dot{width:8px;height:8px;border-radius:999px;background:#22c55e;opacity:.9}
    #${BOX_ID} .time{font-weight:700;font-variant-numeric:tabular-nums}
    #${BOX_ID} small{display:block;color:#cbd5e1;font-size:10px;margin-top:2px}
    #${BOX_ID}:hover{opacity:.96;cursor:pointer}
    @media (max-width:480px){ #${BOX_ID}{font-size:12px;padding:8px 10px} }
  `;
  document.documentElement.appendChild(style);
}

function createOverlay() {
  let box = document.getElementById(BOX_ID);
  if (box) return box;
  box = document.createElement("div");
  box.id = BOX_ID;
  box.innerHTML = `
    <span class="dot"></span>
    <div>
      <div class="time">Loading…</div>
      <small>Click to reset</small>
    </div>
  `;
  document.body.appendChild(box);
  return box;
}

function startTicker(el, startTs) {
  const label = el.querySelector(".time");
  const tick = () => (label.textContent = formatDuration(Date.now() - startTs));
  tick();
  const id = setInterval(tick, 1000);
  return () => clearInterval(id);
}

async function initOnce() {
  if (location.protocol === "chrome:" || location.hostname === "chrome.google.com") {
    LOG("Not injecting on restricted page.");
    return;
  }

  await waitForBody();
  injectStyles();
  const box = createOverlay();

  let { [KEY_LAST_SMOKED]: last } = await get([KEY_LAST_SMOKED]);
  if (!last) {
    last = Date.now();
    await set({ [KEY_LAST_SMOKED]: last });
  }
  let stop = startTicker(box, last);

  box.addEventListener("click", async () => {
    if (!confirm("Reset timer to now?")) return;
    stop();
    const now = Date.now();
    await set({ [KEY_LAST_SMOKED]: now });
    stop = startTicker(box, now);
  });

  // Keep overlay alive if SPA replaces DOM
  const keepAlive = new MutationObserver(() => {
    if (!document.getElementById(BOX_ID) && document.body) {
      LOG("Overlay missing; re-adding.");
      injectStyles();
      const re = createOverlay();
      stop = startTicker(re, last);
    }
  });
  keepAlive.observe(document.documentElement, { childList: true, subtree: true });

  LOG("Injected on", location.href);
}

if (!window.__smokefree_inited__) {
  window.__smokefree_inited__ = true;
  initOnce().catch(err => console.error("[SmokeFree] init error:", err));
}
