// MSN's feed and individual cards live inside nested open shadow roots.
export function isMSNPage(): boolean {
  return /^(www\.)?msn\.com$/i.test(window.location.hostname);
}

export function getContentRoots(root: ParentNode = document): ParentNode[] {
  const roots = [root];
  if (!isMSNPage()) return roots;

  for (let index = 0; index < roots.length; index += 1) {
    const current = roots[index];
    if (current instanceof Element && current.shadowRoot) roots.push(current.shadowRoot);
    for (const element of current.querySelectorAll("*")) {
      if (element.shadowRoot) roots.push(element.shadowRoot);
    }
  }

  return roots;
}

export function closestContentElement(element: Element, selector: string): HTMLElement | null {
  let current: Element | null = element;
  while (current) {
    const match = current.closest<HTMLElement>(selector);
    if (match) return match;
    const root = current.getRootNode();
    current = root instanceof ShadowRoot ? root.host : null;
  }
  return null;
}

export function findMSNContainer(element: HTMLElement): HTMLElement | null {
  const container = closestContentElement(element, "cs-responsive-card, article, [role='article'], li, [role='listitem']");
  if (!container || container === document.body || container === document.documentElement) return null;
  return container;
}

const msnCandidateSelector = [
  "cs-responsive-card[title]",
  "article",
  "[role='article']:not(cs-responsive-card)",
  "h1", "h2", "h3", "h4",
  "a[href*='/ar-']", "a[href*='/vi-']", "a[href*='/ss-']"
].join(", ");

export function findMSNCandidates(root: ParentNode): HTMLElement[] {
  const candidates = new Set<HTMLElement>();
  // A mutation inside a shadow root can update the title of its outer card.
  const element = root instanceof ShadowRoot ? root.host : root;
  if (element instanceof HTMLElement) {
    const container = findMSNContainer(element);
    if (container) candidates.add(container);
    const ancestor = element.closest<HTMLElement>(msnCandidateSelector);
    if (ancestor) candidates.add(ancestor);
  }
  for (const current of getContentRoots(root)) {
    current.querySelectorAll<HTMLElement>(msnCandidateSelector).forEach(candidate => candidates.add(candidate));
  }
  return Array.from(candidates);
}

export function getMSNStoryText(element: HTMLElement): string {
  // Prefer the published headline, avoiding slotted social controls and CSS text.
  return (element.getAttribute("title") || element.getAttribute("aria-label")
    || element.innerText || element.textContent || "").replace(/\s+/g, " ").trim();
}

export function getMSNStorySignature(container: HTMLElement): string {
  const parts = [container.id, getMSNStoryText(container)];
  for (const root of getContentRoots(container)) {
    for (const link of root.querySelectorAll<HTMLAnchorElement>("a.heading[href], a.articleContent[href]")) {
      parts.push(link.href.split(/[?#]/)[0], getMSNStoryText(link));
    }
  }
  return parts.join("\u0000");
}
