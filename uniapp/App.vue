<script setup lang="ts">
import { onLaunch } from "@dcloudio/uni-app";
import { useClientConfig } from "./composables/useClientConfig";
import { usePanhubSettings } from "./composables/usePanhubSettings";
import { fetchRemoteMyResources } from "./api/myResources";
import { applyRemoteMyResources } from "./utils/myResources";
import { probeBases } from "./utils/apiEndpoint";

onLaunch(() => {
  const { loadFromStorage, refreshFromServer, getEffectiveApiBase } = useClientConfig();
  const { loadAll, refreshRuntimeFromServer } = usePanhubSettings();

  loadFromStorage();
  loadAll();

  function bootstrap(base: string) {
    // 不阻塞启动；失败就用本地默认配置
    refreshRuntimeFromServer(base).catch(() => {});
    // 不阻塞启动；失败就用本地默认配置
    refreshFromServer().catch(() => {});
    // 资源清单由网页端管理员维护；拉取失败保留上一份缓存/内置清单
    fetchRemoteMyResources(base)
      .then((remote) => applyRemoteMyResources(remote))
      .catch(() => {});
  }

  const base = getEffectiveApiBase();
  bootstrap(base);

  // 主备域名探测：主域名失效时切到备用，再按新地址重拉一次配置
  probeBases()
    .then((next) => {
      if (next && next !== base) bootstrap(next);
    })
    .catch(() => {});
});
</script>

<style lang="scss">
@import "./uni.scss";
</style>
