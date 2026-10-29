import type { RiskResult } from "../shared/types";
import { isGoogleSearchPage, isYouTubePage } from "./containerSelection";
import { closestContentElement, getContentRoots, getMSNStorySignature, isMSNPage } from "./msn";

const SHELL_CLASS = "despoilerze-shell";
const WRAPPER_CLASS = "despoilerze-wrapper";
const BLUR_CLASS = "despoilerze-blurred";
const OVERLAY_CLASS = "despoilerze-overlay";
const PROCESSED_ATTR = "data-despoilerze-processed";
const HIDDEN_ATTR = "data-despoilerze-hidden";
const SHELL_ATTR = "data-despoilerze-shell";
const TARGET_ID_ATTR = "data-despoilerze-target-id";
const DETACHED_OVERLAY_ATTR = "data-despoilerze-detached-overlay";
const REVEALED_ATTR = "data-despoilerze-revealed";
let nextTargetId = 1;
const detachedOverlays = new Map<HTMLElement, HTMLElement>();
const youtubeProtection = new WeakMap<HTMLElement, { identity: string; signature: string }>();
const msnProtection = new WeakMap<HTMLElement, string>();
let overlayResizeObserver: ResizeObserver | null = null;
let overlayUpdateFrame: number | null = null;

export function injectStyles(root: Document | ShadowRoot = document): void {
  if (root.querySelector("#despoilerze-style")) return;

  const style = document.createElement("style");
  style.id = "despoilerze-style";
  style.textContent = `
    .${SHELL_CLASS} {
      display: block !important;
      width: 100% !important;
      max-width: 100% !important;
      box-sizing: border-box !important;
      margin: 0 !important;
      padding: 0 !important;
    }

    .${WRAPPER_CLASS} {
      outline: 2px solid rgba(255, 255, 255, 0.22) !important;
      border-radius: 8px !important;
      overflow: hidden !important;
    }

    .${BLUR_CLASS} {
      filter: blur(10px) !important;
      user-select: none !important;
      pointer-events: none !important;
    }

    .${OVERLAY_CLASS} {
      display: block !important;
      position: static !important;
      z-index: 2147483647 !important;
      pointer-events: auto !important;
      padding: 0 !important;
      margin: 0 0 8px 0 !important;
      box-sizing: border-box !important;
      color: #fff !important;
      font-family: system-ui, -apple-system, Segoe UI, sans-serif !important;
      text-align: left !important;
      transform: none !important;
      filter: none !important;
      direction: ltr !important;
      writing-mode: horizontal-tb !important;
    }

    .despoilerze-detached-overlay {
      position: absolute !important;
      z-index: 2147483647 !important;
      display: block !important;
      pointer-events: auto !important;
      padding: 0 !important;
      margin: 0 !important;
      box-sizing: border-box !important;
      transform: none !important;
      filter: none !important;
      direction: ltr !important;
      writing-mode: horizontal-tb !important;
      text-align: left !important;
      color: #fff !important;
      font-family: system-ui, -apple-system, Segoe UI, sans-serif !important;
    }

    .despoilerze-card {
      display: inline-block !important;
      max-width: min(360px, 100%) !important;
      background: rgba(0, 0, 0, 0.88) !important;
      border: 1px solid rgba(255,255,255,0.28) !important;
      border-radius: 8px !important;
      padding: 10px 12px !important;
      box-shadow: 0 6px 20px rgba(0,0,0,0.35) !important;
      box-sizing: border-box !important;
      color: #fff !important;
    }

    .despoilerze-title {
      font-weight: 700 !important;
      margin-bottom: 4px !important;
      font-size: 14px !important;
      line-height: 1.25 !important;
      color: #fff !important;
    }

    .despoilerze-reason {
      font-size: 12px !important;
      line-height: 1.35 !important;
      opacity: 0.85 !important;
      margin-bottom: 8px !important;
      color: #fff !important;
    }

    .despoilerze-button {
      appearance: none !important;
      border: 1px solid rgba(255,255,255,0.35) !important;
      border-radius: 5px !important;
      padding: 4px 8px !important;
      background: rgba(255,255,255,0.12) !important;
      color: #fff !important;
      cursor: pointer !important;
      font-size: 12px !important;
      line-height: 1.2 !important;
      margin: 0 6px 0 0 !important;
    }

    .despoilerze-button:hover {
      background: rgba(255,255,255,0.24) !important;
    }
  `;
  (root instanceof Document ? root.documentElement : root).appendChild(style);
}

export function markProcessed(element: HTMLElement): void {
  element.setAttribute(PROCESSED_ATTR, contentSignature(element));
}

export function isProcessed(element: HTMLElement): boolean {
  const processedSignature = element.getAttribute(PROCESSED_ATTR);
  return processedSignature !== null && processedSignature === contentSignature(element);
}

export function clearProcessed(root: ParentNode = document): void {
  if (root instanceof HTMLElement) {
    root.removeAttribute(PROCESSED_ATTR);
  }

  for (const current of getContentRoots(root)) {
    current.querySelectorAll(`[${PROCESSED_ATTR}]`).forEach(element => {
      element.removeAttribute(PROCESSED_ATTR);
    });
  }
}

export function refreshMSNProtection(root: ParentNode): void {
  if (!isMSNPage()) return;
  const selector = `[${HIDDEN_ATTR}='true'], [${REVEALED_ATTR}='true']`;
  const targets = new Set<HTMLElement>();
  for (const current of getContentRoots(root)) {
    current.querySelectorAll<HTMLElement>(selector).forEach(target => targets.add(target));
  }
  const element = root instanceof ShadowRoot ? root.host : root;
  if (element instanceof Element) {
    const ancestor = closestContentElement(element, selector);
    if (ancestor) targets.add(ancestor);
  }
  for (const target of targets) {
    const previous = msnProtection.get(target);
    if (previous !== undefined && previous !== getMSNStorySignature(target)) resetProtection(target);
  }
}

export function refreshYouTubeProtection(root: ParentNode): void {
  if (!isYouTubePage()) return;

  const selector = `[${HIDDEN_ATTR}='true'], [${REVEALED_ATTR}='true']`;
  const targets = new Set<HTMLElement>(root.querySelectorAll<HTMLElement>(selector));
  if (root instanceof HTMLElement) {
    const ancestor = root.closest<HTMLElement>(selector);
    if (ancestor) targets.add(ancestor);
  }

  for (const target of targets) {
    // The Shorts tracker handles its separately hydrated player and heading.
    if (target.closest("ytd-reel-video-renderer")) continue;
    const previous = youtubeProtection.get(target);
    if (!previous) continue;

    const identity = youtubeCardIdentity(target);
    const changedContent = target.hasAttribute(HIDDEN_ATTR)
      && previous.signature !== contentSignature(target, true);
    if (identity !== previous.identity || changedContent) {
      resetProtection(target);
    }
  }
}

export function resetHiddenProtection(preservePendingShorts = false): void {
  for (const root of getContentRoots()) {
    for (const target of root.querySelectorAll<HTMLElement>(`[${HIDDEN_ATTR}='true']`)) {
      // Keep existing cover until the Shorts tracker can assess complete metadata.
      if (preservePendingShorts && target.closest("[data-despoilerze-shorts-pending='true']")) continue;
      resetProtection(target);
    }
  }
}

function rememberYouTubeProtection(container: HTMLElement): void {
  if (!isYouTubePage() || container.closest("ytd-reel-video-renderer")) return;
  youtubeProtection.set(container, {
    identity: youtubeCardIdentity(container),
    signature: contentSignature(container, true)
  });
}

function youtubeCardIdentity(container: HTMLElement): string {
  const links = container.matches("a[href]")
    ? [container as HTMLAnchorElement]
    : Array.from(container.querySelectorAll<HTMLAnchorElement>("a[href]"));
  for (const link of links) {
    let url: URL;
    try {
      url = new URL(link.href, window.location.origin);
    } catch {
      continue;
    }
    if (!/(^|\.)youtube\.com$/i.test(url.hostname)) continue;
    const videoId = url.pathname === "/watch" ? url.searchParams.get("v")
      : /^\/shorts\/([^/]+)/.exec(url.pathname)?.[1];
    if (videoId) return `video:${videoId}`;
    const playlistId = url.pathname === "/playlist" ? url.searchParams.get("list") : null;
    if (playlistId) return `playlist:${playlistId}`;
  }
  return contentSignature(container);
}

export function isAlreadyHidden(element: HTMLElement): boolean {
  return element.getAttribute(HIDDEN_ATTR) === "true" || !!element.closest(`[${SHELL_ATTR}="true"]`);
}

export function obfuscate(container: HTMLElement, risk: RiskResult): void {
  if (isAlreadyHidden(container)) return;
  if (!container.parentNode) return;

  injectStyles();
  const root = container.getRootNode();
  if (root instanceof ShadowRoot) injectStyles(root);

  // Preserve the host's grid/flex children and parent-dependent sizing rules.
  if (isGoogleSearchPage() || isYouTubePage() || isMSNPage()) {
    obfuscateWithDetachedOverlay(container, risk);
    return;
  }

  const shell = document.createElement("div");
  shell.className = SHELL_CLASS;
  shell.setAttribute(SHELL_ATTR, "true");

  const overlay = createOverlay(container, risk);

  container.parentNode.insertBefore(shell, container);
  shell.appendChild(overlay);
  shell.appendChild(container);

  hideContainer(container, risk);
}

function obfuscateWithDetachedOverlay(container: HTMLElement, risk: RiskResult): void {
  const targetId = getOrCreateTargetId(container);
  const overlay = createOverlay(container, risk);
  overlay.classList.add("despoilerze-detached-overlay");
  overlay.setAttribute(DETACHED_OVERLAY_ATTR, "true");
  overlay.setAttribute(TARGET_ID_ATTR, targetId);

  hideContainer(container, risk);
  positionDetachedOverlay(overlay, container);
  document.body.appendChild(overlay);
  detachedOverlays.set(container, overlay);

  if (detachedOverlays.size === 1) {
    window.addEventListener("resize", queueDetachedOverlayUpdate);
    document.addEventListener("scroll", queueDetachedOverlayUpdate, true);
    if (typeof ResizeObserver !== "undefined") {
      overlayResizeObserver = new ResizeObserver(queueDetachedOverlayUpdate);
      overlayResizeObserver.observe(document.body);
    }
  }
  overlayResizeObserver?.observe(container);
}

function createOverlay(container: HTMLElement, risk: RiskResult): HTMLElement {
  const overlay = document.createElement("div");
  overlay.className = OVERLAY_CLASS;
  overlay.innerHTML = `
    <div class="despoilerze-card">
      <div class="despoilerze-title">Possible spoiler hidden</div>
      <div class="despoilerze-reason">${escapeHtml(risk.reasons[0] ?? "Spoiler protection is active")}</div>
      <button class="despoilerze-button" data-action="reveal-once">Reveal once</button>
      <button class="despoilerze-button" data-action="reveal-all">Reveal all on page</button>
    </div>
  `;

  overlay.addEventListener("click", event => {
    event.stopPropagation();

    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const button = target.closest<HTMLButtonElement>("button[data-action]");
    const action = button?.getAttribute("data-action");

    if (action === "reveal-once") {
      reveal(container);
      return;
    }

    if (action === "reveal-all") {
      revealAll();
    }
  });

  return overlay;
}

function hideContainer(container: HTMLElement, risk: RiskResult): void {
  container.classList.add(WRAPPER_CLASS, BLUR_CLASS);
  container.setAttribute(HIDDEN_ATTR, "true");
  container.setAttribute("data-despoilerze-score", String(risk.score));
  container.setAttribute("data-despoilerze-reasons", risk.reasons.join(" | "));
  rememberYouTubeProtection(container);
  if (isMSNPage()) msnProtection.set(container, getMSNStorySignature(container));
}

function positionDetachedOverlay(overlay: HTMLElement, container: HTMLElement): void {
  const rect = container.getBoundingClientRect();
  const top = Math.max(0, rect.top + window.scrollY + 8);
  const left = Math.max(0, rect.left + window.scrollX + 8);

  overlay.style.top = `${top}px`;
  overlay.style.left = `${left}px`;
  overlay.style.maxWidth = `${Math.max(0, Math.min(360, rect.width - 16))}px`;
  overlay.style.visibility = rect.width > 0 && rect.height > 0 ? "visible" : "hidden";
}

export function queueDetachedOverlayUpdate(): void {
  if (detachedOverlays.size === 0 || overlayUpdateFrame !== null) return;

  overlayUpdateFrame = window.requestAnimationFrame(() => {
    overlayUpdateFrame = null;
    for (const [container, overlay] of detachedOverlays) {
      if (!container.isConnected) {
        removeDetachedOverlay(container);
        container.classList.remove(WRAPPER_CLASS, BLUR_CLASS);
        container.removeAttribute(HIDDEN_ATTR);
        // A virtualised feed may insert the same card again later.
        clearProcessed(container);
        continue;
      }
      positionDetachedOverlay(overlay, container);
    }
  });
}

function removeDetachedOverlay(container: HTMLElement): void {
  detachedOverlays.get(container)?.remove();
  detachedOverlays.delete(container);
  container.removeAttribute(TARGET_ID_ATTR);
  overlayResizeObserver?.unobserve(container);

  if (detachedOverlays.size === 0) {
    window.removeEventListener("resize", queueDetachedOverlayUpdate);
    document.removeEventListener("scroll", queueDetachedOverlayUpdate, true);
    overlayResizeObserver?.disconnect();
    overlayResizeObserver = null;
    if (overlayUpdateFrame !== null) {
      window.cancelAnimationFrame(overlayUpdateFrame);
      overlayUpdateFrame = null;
    }
  }
}

function getOrCreateTargetId(container: HTMLElement): string {
  const existing = container.getAttribute(TARGET_ID_ATTR);
  if (existing) return existing;

  const id = `despoilerze-target-${nextTargetId++}`;
  container.setAttribute(TARGET_ID_ATTR, id);
  return id;
}

export function reveal(container: HTMLElement): void {
  /*
   * Mark this item as deliberately revealed for the lifetime of the page.
   * Without this, the MutationObserver can immediately re-scan and re-hide
   * the same result after the overlay/shell DOM changes.
   */
  container.setAttribute(REVEALED_ATTR, "true");
  restoreContainer(container);
  rememberYouTubeProtection(container);
  if (isMSNPage()) msnProtection.set(container, getMSNStorySignature(container));
}

export function resetProtection(container: HTMLElement): void {
  restoreContainer(container);
  container.removeAttribute(REVEALED_ATTR);
  container.removeAttribute("data-despoilerze-score");
  container.removeAttribute("data-despoilerze-reasons");
  clearProcessed(container);
  youtubeProtection.delete(container);
  msnProtection.delete(container);
}

function restoreContainer(container: HTMLElement): void {
  const shell = container.closest(`[${SHELL_ATTR}="true"]`);
  container.classList.remove(WRAPPER_CLASS, BLUR_CLASS);
  container.removeAttribute(HIDDEN_ATTR);

  removeDetachedOverlay(container);

  if (shell?.parentElement) {
    shell.parentElement.insertBefore(container, shell);
    shell.remove();
    return;
  }

  for (const overlay of Array.from(container.querySelectorAll(`.${OVERLAY_CLASS}`))) {
    overlay.remove();
  }
}

export function revealAll(): void {
  for (const root of getContentRoots()) {
    for (const element of root.querySelectorAll<HTMLElement>(`[${HIDDEN_ATTR}="true"]`)) {
      reveal(element);
    }
  }
}

function escapeHtml(input: string): string {
  return input.replace(/[&<>"']/g, char => {
    switch (char) {
      case "&": return "&amp;";
      case "<": return "&lt;";
      case ">": return "&gt;";
      case '"': return "&quot;";
      case "'": return "&#039;";
      default: return char;
    }
  });
}

function contentSignature(element: HTMLElement, includeDescendantLabels = false): string {
  const parts = [
    element.getAttribute("aria-label") ?? "",
    element.getAttribute("title") ?? "",
    element.innerText ?? element.textContent ?? ""
  ];
  if (includeDescendantLabels) {
    for (const child of element.querySelectorAll("[aria-label], [title]")) {
      parts.push(child.getAttribute("aria-label") ?? "", child.getAttribute("title") ?? "");
    }
  }
  const content = parts.join("\u0000");
  let hash = 2166136261;

  for (let index = 0; index < content.length; index += 1) {
    hash ^= content.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return `${content.length}:${(hash >>> 0).toString(36)}`;
}
