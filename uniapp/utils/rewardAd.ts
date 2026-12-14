/** 微信流量主激励广告。每个页面各自持有实例，避免跨页面复用失效的广告。 */
export const REWARD_AD_UNIT_ID = "adunit-505b12ec4a3e4633";
const FAILED_UNIT_ID = "adunit-505b12ec4e4633";
const LOAD_TIMEOUT_MS = 8000;
const COOLDOWN_MS = 60000;

interface AdError {
  errCode?: number;
  errMsg?: string;
}
type CloseHandler = (res?: { isEnded?: boolean }) => void;
interface RewardVideo {
  load(): Promise<void>;
  show(): Promise<void>;
  onLoad(cb: () => void): void;
  onError(cb: (e: AdError) => void): void;
  onClose(cb: CloseHandler): void;
  offLoad?(cb: () => void): void;
  offError?(cb: (e: AdError) => void): void;
  offClose?(cb: CloseHandler): void;
}

declare const wx: {
  createRewardedVideoAd(options: { adUnitId: string }): RewardVideo;
};

function getWeixin() {
  // #ifdef MP-WEIXIN
  // 微信运行时注入的是 wx，全局对象上不一定能取到同一份 API。
  if (typeof wx !== "undefined" && typeof wx.createRewardedVideoAd === "function") return wx;
  // #endif
  return null;
}

export function supportRewardAd(): boolean {
  return !!getWeixin();
}

export function resolveAdUnitId(unitId?: string): string {
  const value = String(unitId || "").trim();
  // 兼容旧版下发和本机缓存的漏字 ID，其他有效广告位仍由运营配置优先。
  return !value || value === FAILED_UNIT_ID ? REWARD_AD_UNIT_ID : value;
}

export type RewardAdResult =
  | { ok: true }
  | {
      ok: false;
      reason: "unsupported" | "busy" | "closed-early" | "review" | "no-fill" | "invalid-unit" | "load-failed";
      code?: number;
    };

function failure(error: unknown): RewardAdResult {
  const code = Number((error as AdError)?.errCode) || 0;
  const reason = code === 1005 ? "review" : code === 1004 ? "no-fill"
    : [1001, 1002, 1006, 1007, 1008].includes(code) ? "invalid-unit" : "load-failed";
  console.warn("[rewardAd]", reason, code, (error as AdError)?.errMsg);
  return { ok: false, reason, code };
}

function withTimeout(request: Promise<void>): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject({ errCode: -1, errMsg: "timeout" }), LOAD_TIMEOUT_MS);
    request.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

export function createRewardPlayer({ cooldownMs = COOLDOWN_MS } = {}) {
  let ad: RewardVideo | undefined;
  let id = "";
  let ready = false;
  let pending: Promise<RewardAdResult> | undefined;
  let cooldown: { until: number; result: RewardAdResult } | undefined;
  let showing = false;
  let disposed = false;
  let finish: ((result: RewardAdResult) => void) | undefined;
  let visible = true;
  let failLoad: ((err: AdError) => void) | undefined;

  function onLoad() {
    ready = true;
    cooldown = undefined;
  }

  function onError(err: AdError) {
    ready = false;
    if (failLoad) failLoad(err);
    else finish?.(failure(err));
  }

  // 旧版微信不传 res。显式提前关闭或缺失完成标记时不发放奖励。
  const onClose: CloseHandler = (res) => {
    finish?.(res === undefined || res?.isEnded === true
      ? { ok: true } : { ok: false, reason: "closed-early" });
  };

  function detach() {
    ad?.offClose?.(onClose);
    ad?.offError?.(onError);
    ad?.offLoad?.(onLoad);
    ad = undefined;
    ready = false;
    cooldown = undefined;
  }

  function remember(result: RewardAdResult) {
    if (cooldownMs > 0 && !result.ok && result.reason !== "closed-early" && result.reason !== "busy") {
      cooldown = { result, until: Date.now() + cooldownMs };
    }
    return result;
  }

  async function load(unit: string): Promise<RewardAdResult> {
    const api = getWeixin();
    if (!api) return { ok: false, reason: "unsupported" };
    if (disposed) return { ok: false, reason: "busy" };
    if (pending) {
      if (unit === id) return pending;
      await pending;
      return load(unit);
    }
    if (id !== unit) {
      detach();
      id = unit;
    }
    if (ready) return { ok: true };
    if (cooldown && cooldown.until > Date.now()) return cooldown.result;
    try {
      if (!ad) {
        ad = api.createRewardedVideoAd({ adUnitId: unit });
        ad.onLoad(onLoad);
        ad.onError(onError);
        ad.onClose(onClose);
      }
      const video = ad;
      const request = new Promise<void>((resolve, reject) => {
        failLoad = reject;
        video.load().then(resolve, reject);
      });
      pending = withTimeout(request).then((): RewardAdResult => {
        onLoad();
        return { ok: true };
      }, (error) => remember(failure(error))).finally(() => {
        pending = undefined;
        failLoad = undefined;
      });
      return pending;
    } catch (err) {
      return remember(failure(err));
    }
  }

  function play(video: RewardVideo): Promise<RewardAdResult> {
    ready = false;
    return new Promise((resolve) => {
      const done = (result: RewardAdResult) => {
        if (finish !== done) return;
        finish = undefined;
        resolve(result);
      };
      finish = done;
      // 只限制拉起广告所用的时间，视频播放多久由微信决定。
      try {
        withTimeout(video.show()).catch((err) => done(failure(err)));
      } catch (err) {
        done(failure(err));
      }
    });
  }

  async function show(unitId?: string): Promise<RewardAdResult> {
    if (showing || disposed) return { ok: false, reason: "busy" };
    showing = true;
    try {
      const unit = resolveAdUnitId(unitId);
      const loaded = await load(unit);
      if (!loaded.ok) return loaded;
      if (disposed || !visible || !ad) return { ok: false, reason: "busy" };
      const result = await play(ad);
      // 预加载素材过期时重新拉一次，审核中、无填充、用户关闭都不重播。
      if (!result.ok && result.reason === "load-failed" && result.code !== -1) {
        const retry = await load(unit);
        if (!retry.ok) return retry;
        if (disposed || !visible || !ad) return { ok: false, reason: "busy" };
        return remember(await play(ad));
      }
      return remember(result);
    } finally {
      showing = false;
    }
  }

  return {
    show,
    setVisible(value: boolean) {
      visible = value;
    },
    preload(unitId?: string) {
      if (!showing) void load(resolveAdUnitId(unitId));
    },
    dispose() {
      disposed = true;
      finish?.({ ok: false, reason: "busy" });
      detach();
    },
  };
}
