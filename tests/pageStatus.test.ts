import { afterEach, beforeEach, expect, it, vi } from "vitest";

const sendMessage = vi.fn();
const setTitle = vi.fn();
const setIcon = vi.fn();
const get = vi.fn();
let onUpdated: (tabId: number, change: { status: string }) => void;

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  vi.resetAllMocks();
  const unused = { addListener: vi.fn() };
  vi.stubGlobal("chrome", {
    runtime: {
      onInstalled: unused, onStartup: unused, onConnect: unused, onMessage: unused,
      getURL: (path: string) => path
    },
    storage: { onChanged: unused },
    permissions: { onAdded: unused, onRemoved: unused },
    action: { setTitle, setIcon },
    tabs: {
      get, sendMessage, onActivated: unused, onRemoved: unused,
      onUpdated: { addListener: (listener: typeof onUpdated) => { onUpdated = listener; } }
    }
  });
  // Track which icon asset reaches the toolbar without decoding images in Node.
  vi.stubGlobal("fetch", async (path: string) => ({ ok: true, blob: () => path }));
  vi.stubGlobal("createImageBitmap", async (path: string) => path);
  vi.stubGlobal("OffscreenCanvas", class {
    getContext() {
      let image: string;
      return { drawImage: (path: string) => { image = path; }, getImageData: () => image };
    }
  });
  await import("../src/background/serviceWorker");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function navigate(url?: string, status = "complete") {
  get.mockResolvedValue({ url, status });
  onUpdated(42, { status });
  await vi.advanceTimersByTimeAsync(0);
}

function expectToolbar(label: string, icon = "disabled") {
  expect(setTitle).toHaveBeenLastCalledWith({ tabId: 42, title: "DeSpoilerize · " + label });
  expect(setIcon).toHaveBeenLastCalledWith({
    tabId: 42, imageData: expect.objectContaining({ 16: "public/" + icon + "-16.png" })
  });
}

it("clears a positive result on navigation and ignores an old document's late reply", async () => {
  const supported = "https://www.msn.com/";
  sendMessage.mockResolvedValueOnce({ status: "filtering" });
  await navigate(supported);
  expectToolbar("Filtering this page", "enabled");
  expect(sendMessage).toHaveBeenCalledWith(42, { type: "DESPOILERZE_GET_PAGE_STATUS" }, { frameId: 0 });

  let reply!: (value: unknown) => void;
  sendMessage.mockReturnValueOnce(new Promise(resolve => { reply = resolve; }));
  await navigate(supported);
  await navigate(supported, "loading");
  expectToolbar("Checking this page…");
  await navigate("edge://newtab/");
  expectToolbar("This page isn’t supported");
  reply({ status: "filtering" });
  await vi.advanceTimersByTimeAsync(1600);
  expectToolbar("This page isn’t supported");
  expect(sendMessage).toHaveBeenCalledTimes(2);
});

it("keeps a neutral icon for withheld access, a missing response or a match count alone", async () => {
  sendMessage.mockRejectedValueOnce(new Error("Cannot access contents of the page"));
  await navigate();
  expectToolbar("Can’t confirm filtering");

  sendMessage.mockResolvedValueOnce({ ok: true, matches: 0 });
  await navigate("https://www.bbc.com/");
  expectToolbar("Can’t confirm filtering");

  sendMessage.mockReturnValueOnce(new Promise(() => {}));
  await navigate("https://www.bbc.com/");
  expectToolbar("Checking this page…");
  await vi.advanceTimersByTimeAsync(1600);
  expectToolbar("Can’t confirm filtering");
});
