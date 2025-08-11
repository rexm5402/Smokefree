// Ensures the overlay is present on ALL existing + future tabs
async function injectIntoTab(tabId) {
    try {
      // Skip restricted urls
      const tab = await chrome.tabs.get(tabId);
      if (!tab.url || /^chrome(|-extension):|^chrome\.google\.com/.test(new URL(tab.url).protocol + tab.url)) return;
  
      await chrome.scripting.executeScript({
        target: { tabId, allFrames: true },
        files: ["overlay.js"]
      });
    } catch (e) {
      // Some tabs disallow injection; ignore
    }
  }
  
  chrome.runtime.onInstalled.addListener(async () => {
    // Register a persistent rule (belt & suspenders)
    try {
      await chrome.scripting.registerContentScripts([{
        id: "smokefree-overlay",
        js: ["overlay.js"],
        matches: ["http://*/*", "https://*/*"],
        runAt: "document_end",
        allFrames: true
      }]);
    } catch (_) {}
  
    // Inject into all current tabs
    const tabs = await chrome.tabs.query({ status: "complete" });
    for (const t of tabs) injectIntoTab(t.id);
  });
  
  chrome.runtime.onStartup.addListener(async () => {
    // Re-inject when Chrome starts
    const tabs = await chrome.tabs.query({ status: "complete" });
    for (const t of tabs) injectIntoTab(t.id);
  });
  
  // Also inject when you create a new tab or update one (covers SPA navigations)
  chrome.tabs.onUpdated.addListener((tabId, info) => {
    if (info.status === "complete") injectIntoTab(tabId);
  });
  