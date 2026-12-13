import { msnOrigins } from "../shared/supportedSites";

const scriptId = "despoilerize-msn";
let pending = Promise.resolve<string[]>([]);

// Permission events and Settings can arrive together. Only one registration may own this ID.
export function syncMsnAccess(): Promise<string[]> {
  pending = pending.then(reconcile, reconcile);
  return pending;
}

async function reconcile(): Promise<string[]> {
  const granted = await chrome.permissions.getAll();
  if (!granted.permissions?.includes("scripting")) return [];

  const matches = msnOrigins.filter(origin => granted.origins?.includes(origin));
  const [script] = await chrome.scripting.getRegisteredContentScripts({ ids: [scriptId] });
  if (!matches.length) {
    if (script) await chrome.scripting.unregisterContentScripts({ ids: [scriptId] });
  } else if (!script) {
    await chrome.scripting.registerContentScripts([{
      id: scriptId, matches, js: ["assets/contentScript.js"], runAt: "document_idle",
      persistAcrossSessions: true
    }]);
  } else if (script.matches?.length !== matches.length || matches.some(origin => !script.matches?.includes(origin))) {
    await chrome.scripting.updateContentScripts([{ id: scriptId, matches }]);
  }
  return matches;
}
