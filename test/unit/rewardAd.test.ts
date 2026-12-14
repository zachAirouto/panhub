import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRewardPlayer, resolveAdUnitId } from "../../uniapp/utils/rewardAd";

function fakeWx() {
  let close: (value?: { isEnded?: boolean }) => void;
  let error: (err: { errCode: number }) => void;
  const video = {
    onClose: vi.fn((cb) => { close = cb; }),
    onError: vi.fn((cb) => { error = cb; }),
    onLoad: vi.fn(),
    offClose: vi.fn(),
    offError: vi.fn(),
    offLoad: vi.fn(),
    load: vi.fn(async () => {}),
    show: vi.fn(async () => { close({ isEnded: true }); }),
  };
  const create = vi.fn(() => video);
  vi.stubGlobal("wx", { createRewardedVideoAd: create });
  return { video, create, close: (end?: boolean) => close(end === undefined ? undefined : { isEnded: end }),
    fail: (code: number) => error({ errCode: code }) };
}

describe("微信激励广告", () => {
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("空配置和历史误填值使用流量主 ID，保留其它服务端配置", () => {
    for (const id of [undefined, "  ", "adunit-505b12ec4e4633"]) {
      expect(resolveAdUnitId(id)).toBe("adunit-505b12ec4a3e4633");
    }
    expect(resolveAdUnitId(" adunit-custom ")).toBe("adunit-custom");
  });

  it("预加载和连续点击只产生一次加载和一次展示", async () => {
    const { video, create } = fakeWx();
    const player = createRewardPlayer();
    player.preload();
    const first = player.show();
    expect(await player.show()).toEqual({ ok: false, reason: "busy" });
    expect(await first).toEqual({ ok: true });
    expect(create).toHaveBeenCalledWith({ adUnitId: "adunit-505b12ec4a3e4633" });
    expect(video.load).toHaveBeenCalledTimes(1);
    expect(video.show).toHaveBeenCalledTimes(1);
    player.dispose();
    expect(video.offClose).toHaveBeenCalledOnce();
  });

  it("提前关闭不解锁，也不拦下次点击", async () => {
    const { video, close } = fakeWx();
    video.show.mockImplementationOnce(async () => close(false));
    const player = createRewardPlayer();
    expect(await player.show()).toEqual({ ok: false, reason: "closed-early" });
    expect(await player.show()).toEqual({ ok: true });
    expect(video.show).toHaveBeenCalledTimes(2);
  });

  it.each([[1004, "no-fill"], [1005, "review"], [1002, "invalid-unit"]] as const)(
    "%i 预加载失败保留微信码，冷却后再尝试", async (code, reason) => {
      vi.useFakeTimers();
      const { video, fail } = fakeWx();
      video.load.mockImplementationOnce(async () => fail(code));
      const player = createRewardPlayer();
      player.preload();
      expect(await player.show()).toEqual({ ok: false, code, reason });
      expect(await player.show()).toEqual({ ok: false, code, reason });
      expect(video.show).not.toHaveBeenCalled();
      expect(video.load).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(60000);
      expect(await player.show()).toEqual({ ok: true });
    }
  );

  it("更换广告位不沿用旧冷却", async () => {
    const { video, create } = fakeWx();
    video.load.mockRejectedValueOnce({ errCode: 1002 });
    const player = createRewardPlayer();
    player.preload("old");
    expect(await player.show("new")).toEqual({ ok: true });
    expect(create).toHaveBeenLastCalledWith({ adUnitId: "new" });
  });

  it("过期素材展示失败时只重载一次", async () => {
    const { video } = fakeWx();
    video.show.mockRejectedValueOnce({ errCode: 1003 });
    expect(await createRewardPlayer().show()).toEqual({ ok: true });
    expect(video.show).toHaveBeenCalledTimes(2);
    expect(video.load).toHaveBeenCalledTimes(2);
  });

  it("微信不返回 load 结果时结束等待", async () => {
    vi.useFakeTimers();
    const { video } = fakeWx();
    video.load.mockImplementation(() => new Promise(() => {}));
    const result = createRewardPlayer().show();
    await vi.advanceTimersByTimeAsync(8000);
    expect(await result).toEqual({ ok: false, reason: "load-failed", code: -1 });
    expect(video.show).not.toHaveBeenCalled();
  });

  it("非微信环境不模拟播放", async () => {
    expect(await createRewardPlayer().show()).toEqual({ ok: false, reason: "unsupported" });
  });
});
