export interface ClientConfig {
  announcement: string;
  opsMode: string;
  featureFlags: {
    allowUserPickSources: boolean;
    allowUserSetApiBase: boolean;
    enableTg: boolean;
  };
  ads: {
    weixinBannerUnitId: string;
    weixinRewardUnitId: string;
    weixinInterstitialUnitId: string;
    weixinNativeUnitId: string;
    uniadBannerAdpid: string;
  };
}

