import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";

vi.mock("@dcloudio/uni-app", () => ({ onShow: vi.fn(), onHide: vi.fn() }));
vi.mock("vue", async (importOriginal) => ({
  ...await importOriginal<typeof import("vue")>(),
  onUnmounted: vi.fn(),
}));

import { useLinkCopy, useLinkReward } from "../../uniapp/composables/useLinkReward";

describe("搜索按次复制与精品领取权益", () => {
  let close: (result: { isEnded: boolean }) => void;
  const show = vi.fn(async () => close({ isEnded: true }));
  const load = vi.fn(async () => {});
  const clipboard = vi.fn((opts: { success: () => void; fail: () => void }) => opts.success());
  beforeEach(() => {
    vi.useFakeTimers();
    const memory = new Map<string, unknown>();
    vi.stubGlobal("uni", {
      getStorageSync: (key: string) => memory.get(key),
      setStorageSync: (key: string, value: unknown) => memory.set(key, value),
      showToast: vi.fn(),
      setClipboardData: clipboard,
    });
    vi.stubGlobal("wx", {
      createRewardedVideoAd: () => ({
        onClose: (handler: typeof close) => { close = handler; },
        onError: vi.fn(),
        onLoad: vi.fn(),
        show,
        load,
      }),
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.clearAllMocks();
    vi.useRealTimers();
  });

  it("搜索完播后仍需逐次观看，精品和清单可以使用十分钟权益", async () => {
    const search = useLinkReward("search", () => "");
    expect(search.needsAd.value).toBe(true);
    expect(await search.allowLink()).toBe(true);
    const detail = useLinkReward("course", () => "");
    const resources = useLinkReward("resources", () => "");
    expect(search.needsAd.value).toBe(true);
    expect(search.needsCatalogAd.value).toBe(false);
    expect(detail.needsAd.value).toBe(false);
    expect(resources.needsAd.value).toBe(false);
    expect(await detail.allowLink()).toBe(true);
    expect(show).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(600000);
    expect(search.needsAd.value).toBe(true);
    expect(detail.needsAd.value).toBe(true);
    expect(resources.needsAd.value).toBe(true);
  });

  it("已有精品权益仍为每条搜索链接播放广告，重复复制同一条也要播放", async () => {
    const detail = useLinkReward("course", () => "");
    await detail.allowLink();
    show.mockClear();
    const search = useLinkCopy("search", () => "");
    search.preload();
    expect(show).not.toHaveBeenCalled();
    for (const url of ["https://example.org/a", "https://example.org/b", "https://example.org/b"]) {
      await search.copyItem(url);
    }
    expect(show).toHaveBeenCalledTimes(3);
    expect(clipboard).toHaveBeenCalledTimes(3);
    for (let i = 0; i < 3; i++) {
      expect(show.mock.invocationCallOrder[i]).toBeLessThan(clipboard.mock.invocationCallOrder[i]!);
    }
  });

  it("搜索复制在微信无广告时提示并放行，下次点击立即重试", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    load.mockRejectedValueOnce({ errCode: 1004 });
    const search = useLinkCopy("search", () => "");
    await search.copyItem("https://example.org/a");
    expect(show).not.toHaveBeenCalled();
    expect(clipboard).toHaveBeenCalledOnce();
    expect(uni.showToast).toHaveBeenCalledWith(expect.objectContaining({ title: "广告暂不可用，链接已复制" }));
    await search.copyItem("https://example.org/b");
    expect(show).toHaveBeenCalledOnce();
    expect(clipboard).toHaveBeenCalledTimes(2);
  });

  it("提前关闭不允许复制", async () => {
    show.mockImplementationOnce(async () => close({ isEnded: false }));
    const search = useLinkCopy("search", () => "");
    await search.copyItem("https://example.org/a");
    expect(clipboard).not.toHaveBeenCalled();
    expect(search.needsAd.value).toBe(true);
  });

  it("清单中途关闭不写入剪贴板，重复点击只写入一次", async () => {
    const list = useLinkCopy("resources", () => "");
    const url = "https://example.org/link";
    show.mockImplementationOnce(async () => close({ isEnded: false }));
    await list.copyItem(url);
    expect(clipboard).not.toHaveBeenCalled();
    expect(list.copiedKey.value).toBe("");
    const first = list.copyItem(url);
    await list.copyItem("https://example.org/another");
    await first;
    expect(clipboard).toHaveBeenCalledTimes(1);
    expect(clipboard).toHaveBeenCalledWith(expect.objectContaining({ data: url }));
    expect(list.copiedKey.value).toBe(url);
    await vi.advanceTimersByTimeAsync(1600);
    expect(list.copiedKey.value).toBe("");
  });

  it("剪贴板失败后保留完播权益，重试成功才标记已复制", async () => {
    const search = useLinkCopy("search", () => "");
    const url = "https://example.org/link";
    clipboard.mockImplementationOnce((opts) => opts.fail());
    await search.copyItem(url);
    expect(search.copiedKey.value).toBe("");
    expect(search.copyingKey.value).toBe("");
    await search.copyItem(url);
    expect(search.copiedKey.value).toBe(url);
    expect(show).toHaveBeenCalledOnce();
    await search.copyItem(url);
    expect(show).toHaveBeenCalledTimes(2);
  });

  it("审核中仅放行本次操作，不能计为完整观看", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    load.mockRejectedValueOnce({ errCode: 1005 });
    const search = useLinkReward("search", () => "");
    expect(await search.allowLink()).toBe(true);
    expect(show).not.toHaveBeenCalled();
    expect(search.needsAd.value).toBe(true);
    await vi.advanceTimersByTimeAsync(60000);
    expect(await search.allowLink()).toBe(true);
    expect(show).toHaveBeenCalledOnce();
  });
});
