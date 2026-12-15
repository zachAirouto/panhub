<template>
  <div class="admin">
    <!-- 登录 -->
    <div v-if="!token" class="login-wrap">
      <form class="login-card" @submit.prevent="login">
        <div class="login-mark">5i</div>
        <h1>课程后台</h1>
        <p class="login-sub">输入管理令牌后可以维护「精品」页的频道与资源</p>
        <input
          v-model="tokenInput"
          class="input"
          type="password"
          placeholder="管理令牌"
          autocomplete="current-password"
        />
        <button class="btn primary block" type="submit" :disabled="busy">
          {{ busy ? "验证中…" : "进入后台" }}
        </button>
        <p v-if="err" class="err">{{ err }}</p>
      </form>
    </div>

    <!-- 主界面 -->
    <template v-else>
      <header class="bar">
        <div class="bar-left">
          <strong class="bar-title">课程后台</strong>
          <span class="chip">{{ onlineCount }} / {{ items.length }} 条</span>
          <span class="chip" :class="dirty ? 'chip-warn' : 'chip-ok'">
            {{ dirty ? "有未保存修改" : "已同步" }}
          </span>
        </div>
        <div class="bar-right">
          <input v-model="q" class="input search" placeholder="搜索标题 / 分类" />
          <button class="btn" :disabled="busy" @click="reload">重新加载</button>
          <button class="btn accent" @click="openBatch">批量粘贴导入</button>
          <button class="btn" @click="openCreate()">＋ 新增</button>
          <button class="btn primary" :disabled="!dirty || busy" @click="saveAll">
            {{ busy ? "保存中…" : "保存全部" }}
          </button>
          <button class="btn ghost" @click="logout">退出</button>
        </div>
      </header>

      <!-- 频道管理 -->
      <section class="channels">
        <div class="ch-head">
          <strong>频道管理</strong>
          <span class="ch-hint">
            ↑↓ 调整顺序，分别选择网站和小程序的展示频道，保存全部后生效。
          </span>
        </div>

        <div class="ch-list">
          <div
            v-for="(c, i) in categories"
            :key="c.id"
            class="ch-row"
            :class="{ off: !c.enabled && !c.webEnabled }"
            @input="dirty = true"
          >
            <input v-model="c.icon" class="ch-icon" maxlength="2" title="图标" />
            <input v-model="c.name" class="input ch-name" maxlength="10" />
            <input
              v-model="c.desc"
              class="input ch-desc"
              maxlength="40"
              placeholder="副标题（可留空）"
            />
            <label class="ch-web"><input v-model="c.webEnabled" type="checkbox" @change="dirty = true"> 网站展示</label>
            <span class="ch-count">{{ countOf(c.name) }} 条</span>
            <span class="ch-state" :class="c.enabled ? 'on' : 'off'">
              {{ c.enabled ? "小程序已开" : "小程序已关" }}
            </span>
            <div class="ch-ops">
              <button class="link" :disabled="i === 0" @click="moveCategory(i, -1)">↑</button>
              <button
                class="link"
                :disabled="i === categories.length - 1"
                @click="moveCategory(i, 1)"
              >
                ↓
              </button>
              <button class="link add" title="往这个频道加一条资源" @click="openCreate(c.name)">
                ＋资源
              </button>
              <button class="link" @click="toggleCategory(c)">
                {{ c.enabled ? "关闭" : "开启" }}
              </button>
              <button class="link danger" @click="removeCategory(i)">删除</button>
            </div>
          </div>
        </div>

        <div class="ch-add">
          <input
            v-model="newCategory"
            class="input"
            placeholder="新频道名称，回车添加（可稍后改图标）"
            @keyup.enter="addCategory"
          />
          <button class="btn" @click="addCategory">＋ 添加频道</button>
        </div>
      </section>

      <!-- 热词统计：看用户实际在搜什么，用于选题与置顶决策 -->
      <section class="hot-panel">
        <div class="ch-head">
          <strong>搜索热词</strong>
          <span class="ch-hint">
            网页端热搜排行（按搜索次数）+ 小程序最近搜索（按时间）。热词来自用户真实搜索，可作为选题与置顶参考。
          </span>
          <button class="btn" :disabled="hotLoading" @click="loadHotWords">
            {{ hotLoading ? "刷新中…" : "刷新热词" }}
          </button>
        </div>
        <div class="hot-grid">
          <div class="hot-col">
            <div class="hot-title">🔥 热搜排行（网页端 · 热度分）</div>
            <ol v-if="hotWords.length" class="hot-list">
              <li v-for="(h, i) in hotWords" :key="h.term + i">
                <span class="hot-rank" :class="{ top3: i < 3 }">{{ i + 1 }}</span>
                <span class="hot-term">{{ h.term }}</span>
                <span class="hot-num">{{ h.score }}</span>
              </li>
            </ol>
            <p v-else class="hot-empty">暂无数据（网页端产生搜索后自动记录）</p>
          </div>
          <div class="hot-col">
            <div class="hot-title">🕒 最近搜索（小程序 · 按时间）</div>
            <ol v-if="recentWords.length" class="hot-list">
              <li v-for="(h, i) in recentWords" :key="h.term + i">
                <span class="hot-rank">{{ i + 1 }}</span>
                <span class="hot-term">{{ h.term }}</span>
                <span class="hot-num">{{ hotTime(h.lastSearched) }}</span>
              </li>
            </ol>
            <p v-else class="hot-empty">暂无数据（小程序产生搜索后自动记录）</p>
          </div>
        </div>
      </section>

      <!-- 列表筛选 -->
      <div class="list-bar">
        <div class="pills">
          <button class="pill" :class="{ on: filterCat === '' }" @click="filterCat = ''">
            全部<span class="n">{{ items.length }}</span>
          </button>
          <button
            v-for="c in categories"
            :key="c.id"
            class="pill"
            :class="{ on: filterCat === c.name, dim: !c.enabled && !c.webEnabled }"
            @click="filterCat = c.name"
          >
            {{ c.name }}<span class="n">{{ catCount(c.name) }}</span>
          </button>
        </div>
        <label class="switch" :class="{ on: showDisabled }">
          <input v-model="showDisabled" type="checkbox" />
          显示已下架<template v-if="offlineCount">（{{ offlineCount }}）</template>
        </label>
      </div>

      <!-- 表格 -->
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th style="width: 56px">封面</th>
              <th>标题</th>
              <th style="width: 104px">分类</th>
              <th style="width: 92px">解锁方式</th>
              <th style="width: 108px">网盘</th>
              <th style="width: 72px">领取</th>
              <th style="width: 68px">精选</th>
              <th style="width: 96px">排序</th>
              <th style="width: 76px">状态</th>
              <th style="width: 170px">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(it, idx) in filtered"
              :key="it.id"
              :class="{ 'row-off': Number(it.status) !== 1 }"
            >
              <td>
                <img v-if="it.coverUrl" class="swatch-img" :src="coverPreview(it.coverUrl)" alt="" />
                <span v-else class="swatch" :style="gradientCss(it.cover)">{{ it.title.slice(0, 1) }}</span>
              </td>
              <td>
                <div class="cell-title">{{ it.title }}</div>
                <div class="cell-sub">{{ it.tags.join(" · ") || "无标签" }}</div>
              </td>
              <td>{{ it.category }}</td>
              <td>
                <span class="unlock-tag" :class="'u-' + it.unlockType">
                  {{ unlockText(it.unlockType) }}
                </span>
              </td>
              <td>
                <span class="disk">{{ netdiskText(it.netdiskType) }}</span>
                <div class="cell-sub">
                  {{ it.netdiskUrl ? (it.netdiskCode ? "含提取码" : "无提取码") : "未填链接" }}
                </div>
              </td>
              <td>{{ it.views }}</td>
              <td>
                <input
                  type="checkbox"
                  :checked="!!it.featured"
                  :title="it.featured ? '取消精选（不会出现在首页今日精品）' : '加入首页今日精品'"
                  @change="toggleFeatured(it)"
                />
              </td>
              <td class="sort-cell">
                <button
                  class="sbtn"
                  :disabled="!canMove(it, -1)"
                  title="在该频道内上移一位"
                  @click="moveItem(it, -1)"
                >↑</button>
                <button
                  class="sbtn"
                  :disabled="!canMove(it, 1)"
                  title="在该频道内下移一位"
                  @click="moveItem(it, 1)"
                >↓</button>
                <button
                  class="sbtn pin"
                  :class="{ on: it.pinned }"
                  :title="it.pinned ? '取消置顶' : '置顶到该频道最前'"
                  @click="togglePin(it)"
                >📌</button>
              </td>
              <td>
                <span class="status" :class="it.status === 1 ? 'on' : 'off'">
                  {{ it.status === 1 ? "上架" : "下架" }}
                </span>
              </td>
              <td class="ops">
                <button class="link" @click="openEdit(it)">编辑</button>
                <button class="link" @click="toggleStatus(it)">
                  {{ it.status === 1 ? "下架" : "上架" }}
                </button>
                <button class="link danger" @click="removeItem(idx)">删除</button>
              </td>
            </tr>
            <tr v-if="!filtered.length">
              <td colspan="10" class="empty">
                当前条件下没有资源{{ offlineCount && !showDisabled ? `（还有 ${offlineCount} 条已下架被隐藏）` : "" }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <footer class="foot">
        数据存于服务器 <code>data/courses.json</code>，保存后小程序刷新即可生效（接口缓存 60 秒）。
        <span v-if="savedAt">上次保存：{{ savedAt }}</span>
      </footer>
    </template>

    <!-- 批量粘贴导入 -->
    <div v-if="batchOpen" class="modal-mask" @click.self="closeBatch">
      <div class="modal wide">
        <h2 class="modal-title">批量粘贴导入</h2>

        <div class="batch-hint">
          一行一条，直接把手里的清单原样粘进来，下面这几种写法都能认：
          <code>标题 https://pan.quark.cn/s/xxxx 提取码 5i28</code>
          <code>标题 | https://pan.baidu.com/s/xxxx | 5i28</code>
          <code>https://pan.quark.cn/s/xxxx（标题）</code>
        </div>

        <textarea
          v-model="batchText"
          class="input textarea batch-area"
          rows="8"
          placeholder="在这里粘贴，一行一条…"
          @input="parseBatch"
        ></textarea>

        <div class="batch-bar">
          <span class="field-hint">
            共识别 {{ batchRows.length }} 行，其中 {{ batchValidCount }} 条带链接、{{ batchCheckedCount }} 条将被导入
          </span>
          <div class="batch-bar-ops">
            <button class="link" @click="selectAllBatch(true)">全选</button>
            <button class="link" @click="selectAllBatch(false)">全不选</button>
            <button class="link" @click="parseBatch">重新识别</button>
          </div>
        </div>

        <div v-if="batchRows.length" class="batch-list">
          <div
            v-for="(r, i) in batchRows"
            :key="r.key"
            class="batch-row"
            :class="{ bad: !r.url, suspect: r.url && r.suspect }"
          >
            <input v-model="r.keep" type="checkbox" :disabled="!r.url" />
            <span class="batch-idx">{{ i + 1 }}</span>
            <input v-model="r.title" class="input batch-title" placeholder="标题" />
            <span class="batch-disk">{{ r.url ? netdiskText(r.netdiskType) : "无链接" }}</span>
            <input
              v-model="r.code"
              class="input batch-code"
              placeholder="提取码"
              maxlength="20"
            />
            <button class="link danger" @click="batchRows.splice(i, 1)">删除</button>
          </div>
        </div>
        <div v-else class="batch-empty">粘进去内容后这里会出现识别结果，可以逐条改标题、改提取码</div>

        <div class="field-row">
          <label class="field">
            <span>导入到频道</span>
            <select v-model="batchCategory" class="input">
              <option v-for="c in categories" :key="c.id" :value="c.name">
                {{ c.icon }} {{ c.name }}{{ c.enabled ? "" : "（已关闭）" }}
              </option>
            </select>
          </label>
          <label class="field">
            <span>解锁方式</span>
            <select v-model="batchUnlock" class="input">
              <option v-for="o in UNLOCK_OPTIONS" :key="o.value" :value="o.value">
                {{ o.label }}
              </option>
            </select>
          </label>
          <label class="field">
            <span>正文</span>
            <select v-model="batchContentMode" class="input">
              <option value="empty">先留空，稍后补</option>
              <option value="plain">用标题当一句话简介</option>
            </select>
          </label>
        </div>

        <div class="modal-actions">
          <button class="btn ghost" @click="closeBatch">取消</button>
          <button
            class="btn primary"
            :disabled="busy || !batchCheckedCount"
            @click="applyBatch"
          >
            {{ busy ? "保存中…" : `导入 ${batchCheckedCount} 条并保存` }}
          </button>
        </div>
      </div>
    </div>

    <!-- 编辑弹窗 -->
    <div v-if="editing" class="modal-mask" @click.self="editing = null">
      <div class="modal">
        <h2 class="modal-title">{{ form.id ? "编辑课程" : "新增课程" }}</h2>

        <label class="field">
          <span>标题 <i>*</i></span>
          <input v-model="form.title" class="input" maxlength="60" placeholder="课程标题，尽量具体" />
        </label>

        <div class="field-row">
          <label class="field">
            <span>分类</span>
            <select v-model="form.category" class="input">
              <option v-for="c in categories" :key="c.id" :value="c.name">
                {{ c.icon }} {{ c.name }}{{ c.enabled ? "" : "（已关闭）" }}
              </option>
            </select>
          </label>
          <label class="field">
            <span>解锁方式</span>
            <select v-model="form.unlockType" class="input">
              <option v-for="o in UNLOCK_OPTIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
            </select>
          </label>
          <label class="field">
            <span>封面配色</span>
            <select v-model.number="form.cover" class="input">
              <option v-for="n in 8" :key="n" :value="n">{{ n }} 号</option>
            </select>
          </label>
        </div>

        <div class="field">
          <span>封面图（留空则用上面的渐变配色）</span>
          <div class="cover-pick">
            <div
              class="cover-drop"
              :class="{ on: form.coverUrl, busy: uploading }"
              @click="pickCover"
              @dragover.prevent
              @drop.prevent="onCoverDrop"
            >
              <img
                v-if="form.coverUrl && !uploading"
                :src="coverPreview(form.coverUrl)"
                class="cover-thumb"
                alt=""
              />
              <div v-else class="cover-tip">
                <b>{{ uploading ? "上传中…" : "点击选择图片" }}</b>
                <i>也可以把图拖进来，或直接 Ctrl+V 粘贴 · 建议 3:4 竖图，单张 ≤5MB</i>
              </div>
            </div>
            <div class="cover-ops">
              <button class="btn" type="button" @click.stop="pickCover">
                {{ form.coverUrl ? "换一张" : "上传图片" }}
              </button>
              <button
                v-if="form.coverUrl"
                class="btn ghost"
                type="button"
                @click.stop="form.coverUrl = ''"
              >
                清除
              </button>
              <span class="cover-hint">
                上传后地址自动填好，存的是 <code>/uploads/…</code>，换域名也不用改
              </span>
            </div>
          </div>
          <input
            v-model="form.coverUrl"
            class="input cover-url"
            placeholder="也可以直接贴外链图片地址 https://…"
          />
          <div class="field-hint">
            外链建议用 https 图床；本站上传的图小程序端要能访问，需在微信后台把域名加到
            downloadFile 合法域名。
          </div>
        </div>
        <input
          ref="coverInput"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif"
          class="cover-file"
          @change="onCoverFile"
        />

        <div class="field-row">
          <label class="field">
            <span>网盘类型</span>
            <select v-model="form.netdiskType" class="input">
              <option v-for="o in NETDISK_OPTIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
            </select>
          </label>
          <label class="field">
            <span>提取码（可留空）</span>
            <input v-model="form.netdiskCode" class="input" placeholder="如 5i28" maxlength="20" />
          </label>
        </div>

        <label class="field">
          <span>网盘链接 <i>*</i></span>
          <input
            v-model="form.netdiskUrl"
            class="input"
            placeholder="https://pan.quark.cn/s/xxxx"
            @blur="autoDetectPlatform"
          />
        </label>

        <label class="field">
          <span>标签（逗号分隔，最多 4 个）</span>
          <input v-model="form.tagsText" class="input" placeholder="实操, 含模板, PDF" />
        </label>

        <label class="field">
          <span>一句话简介（卡片和详情页顶部）</span>
          <textarea v-model="form.desc" class="input textarea" rows="2" maxlength="200"></textarea>
        </label>

        <label class="field">
          <span>详情页正文（换行分段，小标题用【】包住）</span>
          <textarea
            v-model="form.content"
            class="input textarea content-area"
            rows="10"
            maxlength="4000"
            placeholder="【第一部分：账号定位】&#10;这里写正文…&#10;&#10;【第二部分：选题库】&#10;继续写…"
          ></textarea>
        </label>
        <div class="field-hint">当前 {{ form.content.length }} 字 / 上限 4000 字</div>

        <div class="field-row">
          <label class="field">
            <span>领取人数（展示用）</span>
            <input v-model.number="form.views" class="input" type="number" min="0" />
          </label>
          <label class="field inline">
            <input v-model="form.featured" type="checkbox" />
            <span>推荐位</span>
          </label>
          <label class="field">
            <span>状态</span>
            <select v-model.number="form.status" class="input">
              <option :value="1">上架</option>
              <option :value="0">下架</option>
            </select>
          </label>
        </div>

        <div class="modal-actions">
          <button class="btn ghost" @click="editing = null">取消</button>
          <button class="btn primary" @click="applyEdit">确定</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from "vue";

useHead({
  title: "课程后台",
  meta: [{ name: "robots", content: "noindex, nofollow" }],
});

type UnlockType = "free" | "ad" | "share" | "vip";

interface CourseItem {
  id: string;
  title: string;
  category: string;
  coverUrl: string;
  cover: number;
  unlockType: UnlockType;
  desc: string;
  content: string;
  netdiskType: string;
  hasNetdisk: boolean;
  netdiskUrl: string;
  netdiskCode: string;
  views: number;
  tags: string[];
  featured?: boolean;
  /** 是否在所属频道内置顶 */
  pinned?: boolean;
  status: number;
  sort?: number;
}

/** 频道：对应前台的一个分类 tab */
interface Category {
  webEnabled?: boolean;
  id: string;
  name: string;
  icon: string;
  desc: string;
  enabled: boolean;
  sort: number;
}

/**
 * 解锁方式：与小程序端 UNLOCK_TABS 保持一致。
 * 历史数据里可能还留着 share / vip，列表里会兜底显示成「看广告解锁」「限时免费」，
 * 但新建/编辑时不再提供这两个选项（不做付费墙、不做分享诱导）。
 */
const UNLOCK_OPTIONS: { value: UnlockType; label: string }[] = [
  { value: "free", label: "限时免费" },
  { value: "ad", label: "看广告解锁" },
];

const NETDISK_OPTIONS = [
  { value: "quark", label: "夸克网盘" },
  { value: "baidu", label: "百度网盘" },
  { value: "aliyun", label: "阿里云盘" },
  { value: "uc", label: "UC 网盘" },
  { value: "xunlei", label: "迅雷云盘" },
  { value: "115", label: "115 网盘" },
  { value: "other", label: "其他网盘" },
];

function unlockText(t: string): string {
  return UNLOCK_OPTIONS.find((x) => x.value === t)?.label || "限时免费";
}

function netdiskText(t: string): string {
  return NETDISK_OPTIONS.find((x) => x.value === t)?.label || "网盘";
}

const GRADIENTS = [
  "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
  "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)",
  "linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)",
  "linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)",
  "linear-gradient(135deg, #fa709a 0%, #fee140 100%)",
  "linear-gradient(135deg, #30cfd0 0%, #330867 100%)",
  "linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)",
  "linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%)",
];

function gradientCss(cover: number): string {
  const idx = Math.min(GRADIENTS.length - 1, Math.max(0, (cover || 1) - 1));
  return `background:${GRADIENTS[idx]}`;
}

const TOKEN_KEY = "panhub_admin_token";

const token = ref("");
const tokenInput = ref("");
const err = ref("");
const busy = ref(false);

/** 搜索热词：网页端热搜排行 + 小程序最近搜索 */
interface HotTerm { term: string; score?: number; lastSearched?: number }
const hotWords = ref<HotTerm[]>([]);
const recentWords = ref<HotTerm[]>([]);
const hotLoading = ref(false);

function hotTime(ts?: number): string {
  if (!ts) return "";
  const d = new Date(ts);
  const now = Date.now();
  const diff = now - ts;
  if (diff < 3600_000) return `${Math.max(1, Math.floor(diff / 60_000))} 分钟前`;
  if (diff < 86400_000) return `${Math.floor(diff / 3600_000)} 小时前`;
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

async function loadHotWords() {
  hotLoading.value = true;
  try {
    const [hotRes, recentRes] = await Promise.all([
      $fetch<any>("/api/hot-searches?limit=20"),
      $fetch<any>("/api/recent-searches?limit=20"),
    ]);
    hotWords.value = Array.isArray(hotRes?.data?.hotSearches) ? hotRes.data.hotSearches : [];
    recentWords.value = Array.isArray(recentRes?.data?.terms) ? recentRes.data.terms : [];
  } catch {
    // 热词是辅助信息，失败不影响后台主功能
  } finally {
    hotLoading.value = false;
  }
}
const dirty = ref(false);
const savedAt = ref("");
const q = ref("");

const items = ref<CourseItem[]>([]);
const categories = ref<Category[]>([]);
const newCategory = ref("");
/** 加载时的频道名快照，保存时用来判断哪些频道被改名，需要同步迁移资源 */
const catSnapshot = ref<Record<string, string>>({});

const editing = ref<CourseItem | null>(null);

/* ---------- 封面上传 ---------- */
const coverInput = ref<HTMLInputElement | null>(null);
const uploading = ref(false);

/** 相对路径 → 当前后台域名下的可预览地址；外链原样返回 */
function coverPreview(url: string): string {
  const u = String(url || "").trim();
  if (!u) return "";
  if (/^https?:\/\//i.test(u)) return u;
  if (u.startsWith("/") && typeof window !== "undefined") return window.location.origin + u;
  return u;
}

function pickCover() {
  coverInput.value?.click();
}

function onCoverFile(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files && input.files[0];
  input.value = "";
  if (file) uploadCover(file);
}

function onCoverDrop(e: DragEvent) {
  const file = e.dataTransfer?.files && e.dataTransfer.files[0];
  if (file) uploadCover(file);
}

async function uploadCover(file: File) {
  if (!file) return;
  if (!/^image\//i.test(file.type) && !/\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(file.name)) {
    alert("只支持 jpg / png / webp / gif 这几种图片");
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    alert("图片太大了，单张最多 5MB，先压缩一下再传");
    return;
  }

  uploading.value = true;
  try {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/admin/upload", {
      method: "POST",
      headers: authHeaders(),
      body: fd,
    });
    const data: any = await res.json().catch(() => null);
    if (!res.ok || !data || data.code !== 0) {
      alert(data?.message || "上传失败，稍后再试");
      return;
    }
    // 存相对路径：小程序按当前接口域名拼，以后换域名/换机器都不用改数据
    form.coverUrl = data.data.path;
    dirty.value = true;
  } catch {
    alert("上传失败，检查一下网络");
  } finally {
    uploading.value = false;
  }
}

/** 弹窗打开时支持 Ctrl+V 直接粘截图进来 */
function onPasteImage(e: ClipboardEvent) {
  if (!editing.value) return;
  const items = e.clipboardData?.items;
  if (!items) return;
  for (let i = 0; i < items.length; i += 1) {
    if (items[i].type && items[i].type.indexOf("image") === 0) {
      const file = items[i].getAsFile();
      if (file) {
        e.preventDefault();
        uploadCover(file);
        return;
      }
    }
  }
}

const form = reactive({
  idx: -1,
  id: "",
  title: "",
  category: "",
  coverUrl: "",
  cover: 1,
  unlockType: "free" as UnlockType,
  desc: "",
  content: "",
  netdiskType: "quark",
  netdiskUrl: "",
  netdiskCode: "",
  views: 0,
  tagsText: "",
  featured: false,
  status: 1,
});

/** 频道筛选：空串表示全部频道 */
const filterCat = ref("");
/** 默认隐藏已下架（status !== 1），勾选后显示 */
const showDisabled = ref(false);

/**
 * 列表展示顺序：置顶 → 精选 → sort → 浏览量。
 * 与 server/utils/adminCourses.ts 的 compareCourseOrder 保持一致，
 * 这样后台看到的就是小程序里的顺序。
 */
function compareOrder(a: CourseItem, b: CourseItem): number {
  if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
  if (!!b.featured !== !!a.featured) return b.featured ? 1 : -1;
  const sa = a.sort ?? 999;
  const sb = b.sort ?? 999;
  if (sa !== sb) return sa - sb;
  return b.views - a.views;
}

const filtered = computed(() => {
  const kw = q.value.trim().toLowerCase();
  const list = items.value.filter((x) => {
    if (!showDisabled.value && Number(x.status) !== 1) return false;
    if (filterCat.value && x.category !== filterCat.value) return false;
    if (!kw) return true;
    return `${x.title} ${x.category} ${x.tags.join(" ")}`.toLowerCase().includes(kw);
  });
  // filter 产出的是新数组，排序不会打乱 items 本身
  return list.sort(compareOrder);
});

/** 同频道的上架资源，按展示顺序排好；下架条目不参与排序 */
function orderIndexOf(it: CourseItem) {
  const list = items.value
    .filter((x) => x.category === it.category && Number(x.status) === 1)
    .sort(compareOrder);
  return { list, idx: list.findIndex((x) => x.id === it.id) };
}

function canMove(it: CourseItem, dir: -1 | 1): boolean {
  const { list, idx } = orderIndexOf(it);
  const j = idx + dir;
  return idx >= 0 && j >= 0 && j < list.length;
}

/** 把该频道所有上架资源按当前顺序重编号为 1..N */
function renumberCategory(name: string) {
  const list = items.value
    .filter((x) => x.category === name && Number(x.status) === 1)
    .sort(compareOrder);
  list.forEach((x, i) => {
    x.sort = i + 1;
  });
}

/**
 * 上移 / 下移一位。
 * 置顶和精选按「位置槽」一起交换，所以点一次一定会移动一格，
 * 不会出现「点了没反应」（因为跨过置顶边界时标记会被带过去）。
 */
function moveItem(it: CourseItem, dir: -1 | 1) {
  const { list, idx } = orderIndexOf(it);
  const j = idx + dir;
  if (idx < 0 || j < 0 || j >= list.length) return;
  const a = list[idx]!;
  const b = list[j]!;
  const fa = { pinned: !!a.pinned, featured: !!a.featured };
  const fb = { pinned: !!b.pinned, featured: !!b.featured };
  a.pinned = fb.pinned;
  a.featured = fb.featured;
  b.pinned = fa.pinned;
  b.featured = fa.featured;
  [list[idx], list[j]] = [b, a];
  list.forEach((item, index) => { item.sort = index + 1; });
  dirty.value = true;
}

/** 置顶 / 取消置顶：置顶的永远排在该频道最前 */
function togglePin(it: CourseItem) {
  it.pinned = !it.pinned;
  if (it.pinned) it.sort = 0;
  renumberCategory(it.category);
  dirty.value = true;
}

/** 每个频道下的资源数（含已下架，用于筛选条上的计数） */
function catCount(name: string): number {
  return items.value.filter((x) => x.category === name).length;
}

const onlineCount = computed(() => items.value.filter((x) => Number(x.status) === 1).length);
const offlineCount = computed(() => items.value.length - onlineCount.value);

function authHeaders() {
  return { "x-admin-token": token.value };
}

async function login() {
  const t = tokenInput.value.trim();
  if (!t) return;
  busy.value = true;
  err.value = "";
  try {
    await $fetch("/api/admin/courses", { query: { token: t } });
    token.value = t;
    if (import.meta.client) sessionStorage.setItem(TOKEN_KEY, t);
    await reload();
    tokenInput.value = "";
  } catch {
    err.value = "令牌不正确，或接口未部署";
  } finally {
    busy.value = false;
  }
}

function logout() {
  token.value = "";
  items.value = [];
  dirty.value = false;
  if (import.meta.client) sessionStorage.removeItem(TOKEN_KEY);
}

/** 兼容纯字符串（旧版接口）与对象两种分类结构 */
function normalizeCats(raw: unknown): Category[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((x: any, i: number): Category | null => {
      if (typeof x === "string") {
        const name = x.trim();
        if (!name) return null;
        return { id: `cat_${i}`, name, icon: "📁", desc: "", enabled: true, sort: i + 1 };
      }
      if (!x || typeof x !== "object") return null;
      const name = String(x.name ?? "").trim();
      if (!name) return null;
      return {
        id: String(x.id || `cat_${i}`),
        name,
        icon: String(x.icon || "📁"),
        desc: String(x.desc || ""),
        enabled: x.enabled !== false,
        webEnabled: x.webEnabled === true,
        sort: Number(x.sort) || i + 1,
      };
    })
    .filter((x): x is Category => !!x)
    .sort((a, b) => a.sort - b.sort);
}

function snapshotCats() {
  const map: Record<string, string> = {};
  for (const c of categories.value) map[c.id] = c.name;
  catSnapshot.value = map;
}

function countOf(name: string): number {
  return items.value.filter((x) => x.category === name).length;
}

async function reload() {
  busy.value = true;
  try {
    const res: any = await $fetch("/api/admin/courses", { headers: authHeaders() });
    const data = res?.data || {};
    items.value = Array.isArray(data.items) ? data.items : [];
    categories.value = normalizeCats(data.categories);
    snapshotCats();
    dirty.value = false;
    savedAt.value = data.updatedAt
      ? new Date(data.updatedAt).toLocaleString("zh-CN")
      : "";
    // 热词是辅助面板，失败静默，不阻塞后台主功能
    if (!hotWords.value.length) loadHotWords();
  } catch (e: any) {
    if (String(e?.statusCode || e?.status || "").includes("401")) {
      err.value = "令牌已失效，请重新登录";
      logout();
    }
  } finally {
    busy.value = false;
  }
}

async function saveAll() {
  // 频道改名时，把原来挂在这个名字下的资源一起迁过去，
  // 否则服务端会把它们当成「未知分类」丢回第一个频道。
  for (const c of categories.value) {
    const old = catSnapshot.value[c.id];
    if (old && old !== c.name) {
      for (const it of items.value) {
        if (it.category === old) it.category = c.name;
      }
    }
  }

  const payloadCats = categories.value.map((c, i) => ({
    id: c.id,
    name: c.name.trim(),
    icon: c.icon,
    desc: c.desc,
    enabled: c.enabled,
    webEnabled: !!c.webEnabled,
    sort: i + 1,
  }));

  busy.value = true;
  try {
    const res: any = await $fetch("/api/admin/courses", {
      method: "POST",
      headers: authHeaders(),
      body: {
        action: "save",
        items: items.value,
        categories: payloadCats,
      },
    });
    const data = res?.data || {};
    items.value = Array.isArray(data.items) ? data.items : items.value;
    categories.value = Array.isArray(data.categories)
      ? normalizeCats(data.categories)
      : categories.value;
    snapshotCats();
    dirty.value = false;
    savedAt.value = new Date().toLocaleString("zh-CN");
  } catch (e: any) {
    alert(`保存失败：${e?.data?.message || e?.message || "未知错误"}`);
  } finally {
    busy.value = false;
  }
}

const ICON_POOL = ["💼", "🏪", "⚡", "🔤", "📚", "🎁", "🎨", "💻", "📊", "📝", "🎬", "🧠"];

function addCategory() {
  const name = newCategory.value.trim();
  if (!name) return;
  if (categories.value.some((c) => c.name === name)) {
    newCategory.value = "";
    return;
  }
  categories.value.push({
    id: `cat_${Date.now().toString(36)}`,
    name,
    icon: ICON_POOL[categories.value.length % ICON_POOL.length],
    desc: "",
    enabled: true,
    sort: categories.value.length + 1,
  });
  newCategory.value = "";
  dirty.value = true;
}

function moveCategory(i: number, dir: -1 | 1) {
  const j = i + dir;
  if (j < 0 || j >= categories.value.length) return;
  const list = categories.value;
  [list[i], list[j]] = [list[j], list[i]];
  dirty.value = true;
}

function toggleCategory(c: Category) {
  c.enabled = !c.enabled;
  dirty.value = true;
}

function removeCategory(i: number) {
  const target = categories.value[i];
  if (!target) return;
  if (categories.value.length <= 1) {
    alert("至少保留一个频道");
    return;
  }
  const used = countOf(target.name);
  if (used > 0) {
    alert(
      `「${target.name}」下还有 ${used} 条资源。\n先把这些资源改到别的频道，或者用「关闭」隐藏这个频道（数据会保留）。`
    );
    return;
  }
  if (!confirm(`确定删除频道「${target.name}」？`)) return;
  categories.value.splice(i, 1);
  dirty.value = true;
}

const firstCategoryName = computed(
  () =>
    (categories.value.find((c) => c.enabled) || categories.value[0])?.name || "副业变现"
);

/* ================= 批量粘贴导入 ================= */

interface BatchRow {
  key: string;
  keep: boolean;
  title: string;
  url: string;
  code: string;
  netdiskType: string;
  /** 标题洗完为空（整行只是网盘分享文案）→ 标黄、默认不导入 */
  suspect: boolean;
}

const batchOpen = ref(false);
const batchText = ref("");
const batchRows = ref<BatchRow[]>([]);
const batchCategory = ref("");
const batchUnlock = ref<UnlockType>("free");
const batchContentMode = ref<"empty" | "plain">("empty");

const batchValidCount = computed(() => batchRows.value.filter((r) => !!r.url).length);
const batchCheckedCount = computed(
  () => batchRows.value.filter((r) => r.url && r.keep).length
);

/** 从链接识别网盘类型 */
function detectPlatform(url: string): string {
  const u = String(url || "").toLowerCase();
  if (u.includes("pan.quark.cn")) return "quark";
  if (u.includes("pan.baidu.com") || u.includes("yun.baidu.com")) return "baidu";
  if (u.includes("aliyundrive.com") || u.includes("alipan.com")) return "aliyun";
  if (u.includes("drive.uc.cn")) return "uc";
  if (u.includes("pan.xunlei.com")) return "xunlei";
  if (u.includes("115.com") || u.includes("115cdn.com")) return "115";
  return "other";
}

const BATCH_URL_RE = /https?:\/\/[^\s"'<>，,、|｜（）()【】\]]+/i;
const BATCH_CODE_LABEL_RE =
  /(?:提取码|访问码|密码|口令|pwd|code)\s*[:：=]?\s*([a-zA-Z0-9]{3,10})/i;

function cleanTitle(s: string): string {
  return String(s || "")
    // 网盘分享文案里的固定噪音，先整段去掉（否则会把「复制这段内容…」当成标题）
    .replace(/复制这段内容[^。！!]*[。！!]?/g, " ")
    .replace(/点击链接[^。！!]*[。！!]?/g, " ")
    .replace(/[（(]?\s*链接\s*[:：]\s*/g, " ")
    .replace(/(?:打开|复制)[^。！!]{0,24}(?:APP|App|app)[^。！!]*[。！!]?/g, " ")
    .replace(/提取码\s*[:：]?\s*[a-zA-Z0-9]{3,10}/g, " ")
    .replace(/[|｜]+/g, " ")
    .replace(/[【】\[\]]/g, " ")
    .replace(/^\s*[（(【\[]\s*/, "")
    .replace(/\s*[）)】\]]\s*$/, "")
    .replace(/^(?:[-—:：,，、\s])+/, "")
    .replace(/(?:[-—:：,，、\s])+$/, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * 解析一行文本 → 标题 / 链接 / 提取码 / 网盘类型。
 * 认这几种写法：
 *   标题 https://pan.quark.cn/s/xxxx 提取码 5i28
 *   标题 | https://pan.baidu.com/s/xxxx | 5i28
 *   https://pan.quark.cn/s/xxxx（标题）
 *   https://pan.baidu.com/s/1abc?pwd=5i28
 */
function parseOneLine(line: string, i: number): BatchRow | null {
  const raw = String(line || "").trim();
  if (!raw) return null;

  let url = "";
  let rawUrl = "";
  const um = raw.match(BATCH_URL_RE);
  if (um) {
    rawUrl = um[0].replace(/[。．.、,，)）】\]]+$/g, "");
    url = rawUrl;
  }

  let code = "";
  const cm = raw.match(BATCH_CODE_LABEL_RE);
  if (cm) code = cm[1];

  // 百度盘常把码放在 ?pwd= 里，抠出来并从链接去掉
  if (url) {
    const pm = url.match(/[?&]pwd=([a-zA-Z0-9]{4})/i);
    if (pm) {
      if (!code) code = pm[1];
      url = url.replace(/[?&]pwd=[a-zA-Z0-9]{4}/i, "");
    }
  }

  // 去掉原始链接（含 ?pwd= 那段）和「提取码 xx」标签，剩下的才是标题
  let rest = raw;
  if (rawUrl) rest = rest.split(rawUrl).join(" ");
  if (cm) rest = rest.replace(cm[0], " ");

  // 没有显式标签时，认「链接后面跟的最后一个 4 位 token」为提取码
  if (!code && url) {
    const tokens = rest.split(/[\s|｜,，、]+/).filter(Boolean);
    const last = tokens[tokens.length - 1] || "";
    if (tokens.length >= 2 && /^[a-zA-Z0-9]{4}$/.test(last)) {
      code = last;
    }
  }

  // 把残留的提取码 token 从标题里清掉（含重复出现的）
  if (code) {
    const esc = code.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    rest = rest.replace(
      new RegExp(`(?:^|[\\s|｜,，、])${esc}(?=$|[\\s|｜,，、])`, "g"),
      " "
    );
  }

  const cleaned = cleanTitle(rest);
  // 洗完什么都不剩（整行只是分享文案）→ 标为可疑，默认不勾选，避免脏标题入库
  const suspect = cleaned.length < 2;
  const title = suspect ? `未命名资源 ${i + 1}` : cleaned;
  return {
    key: `b_${i}_${Math.random().toString(36).slice(2, 7)}`,
    keep: !!url && !suspect,
    suspect,
    title,
    url,
    code,
    netdiskType: url ? detectPlatform(url) : "other",
  };
}

function parseBatch() {
  const out: BatchRow[] = [];
  batchText.value.split(/\r?\n/).forEach((line, i) => {
    const row = parseOneLine(line, i);
    if (row) out.push(row);
  });
  batchRows.value = out;
}

function openBatch() {
  batchOpen.value = true;
  if (!batchCategory.value) batchCategory.value = firstCategoryName.value;
  if (batchText.value.trim()) parseBatch();
}

function closeBatch() {
  batchOpen.value = false;
}

function selectAllBatch(on: boolean) {
  for (const r of batchRows.value) if (r.url) r.keep = on;
}

async function applyBatch() {
  const rows = batchRows.value.filter((r) => r.url && r.keep);
  if (!rows.length) return;
  const stamp = Date.now();
  const cat = batchCategory.value || firstCategoryName.value;
  const created: CourseItem[] = rows.map((r, i) => ({
    id: `c_${stamp}_${i}`,
    title: cleanTitle(r.title) || `未命名资源 ${i + 1}`,
    category: cat,
    coverUrl: "",
    cover: (i % 8) + 1,
    unlockType: batchUnlock.value,
    desc: batchContentMode.value === "plain" ? cleanTitle(r.title) : "",
    content: "",
    netdiskType: r.netdiskType || "quark",
    hasNetdisk: true,
    netdiskUrl: r.url,
    netdiskCode: r.code || "",
    views: 0,
    tags: [],
    featured: false,
    status: 1,
    sort: 999,
  }));
  items.value.unshift(...created);
  dirty.value = true;
  await saveAll();
  batchOpen.value = false;
  batchText.value = "";
  batchRows.value = [];
}

/** 单条表单里粘完链接自动认网盘、顺手把 ?pwd= 抠成提取码 */
function autoDetectPlatform() {
  const u = form.netdiskUrl.trim();
  if (!u) return;
  const t = detectPlatform(u);
  if (t !== "other") form.netdiskType = t;
  const pm = u.match(/[?&]pwd=([a-zA-Z0-9]{4})/i);
  if (pm && !form.netdiskCode) {
    form.netdiskCode = pm[1];
    form.netdiskUrl = u.replace(/[?&]pwd=[a-zA-Z0-9]{4}/i, "");
  }
}

function openCreate(categoryName?: string) {
  editing.value = {} as CourseItem;
  Object.assign(form, {
    idx: -1,
    id: "",
    title: "",
    category: categoryName || firstCategoryName.value,
    coverUrl: "",
    cover: (Math.floor(Math.random() * 8) + 1),
    unlockType: "free",
    desc: "",
    content: "",
    netdiskType: "quark",
    netdiskUrl: "",
    netdiskCode: "",
    views: 0,
    tagsText: "",
    featured: false,
    status: 1,
  });
}

function openEdit(it: CourseItem) {
  editing.value = it;
  Object.assign(form, {
    idx: items.value.findIndex((x) => x.id === it.id),
    id: it.id,
    title: it.title,
    category: it.category,
    coverUrl: it.coverUrl || "",
    cover: it.cover || 1,
    unlockType: it.unlockType || "free",
    desc: it.desc || "",
    content: it.content || "",
    netdiskType: it.netdiskType || "quark",
    netdiskUrl: it.netdiskUrl || "",
    netdiskCode: it.netdiskCode || "",
    views: it.views || 0,
    tagsText: (it.tags || []).join(", "),
    featured: !!it.featured,
    status: it.status,
  });
}

function applyEdit() {
  if (!form.title.trim()) {
    alert("标题不能为空");
    return;
  }
  const tags = form.tagsText
    .split(/[,，、\s]+/)
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 4);

  const netdiskUrl = form.netdiskUrl.trim();
  // 按 id 定位真实位置：列表可能被频道/搜索/下架过滤过，不能用行号
  const realIdx = items.value.findIndex((x) => x.id === form.id);
  const payload: CourseItem = {
    id: form.id || `c_${Date.now()}`,
    title: form.title.trim(),
    category: form.category || firstCategoryName.value,
    coverUrl: form.coverUrl.trim(),
    cover: Number(form.cover) || 1,
    unlockType: form.unlockType,
    desc: form.desc.trim(),
    content: form.content.trim(),
    netdiskType: form.netdiskType,
    hasNetdisk: !!netdiskUrl,
    netdiskUrl,
    netdiskCode: form.netdiskCode.trim(),
    views: Math.max(0, Number(form.views) || 0),
    tags,
    featured: form.featured,
    pinned: realIdx >= 0 ? !!items.value[realIdx]?.pinned : false,
    status: Number(form.status) === 0 ? 0 : 1,
    sort: realIdx >= 0 ? items.value[realIdx]?.sort : 999,
  };

  if (realIdx >= 0) items.value[realIdx] = payload;
  else items.value.unshift(payload);

  dirty.value = true;
  editing.value = null;
}

function toggleStatus(it: CourseItem) {
  it.status = it.status === 1 ? 0 : 1;
  dirty.value = true;
}

function toggleFeatured(it: CourseItem) {
  it.featured = !it.featured;
  dirty.value = true;
}

function removeItem(idx: number) {
  const target = filtered.value[idx];
  if (!target) return;
  if (!confirm(`确定删除「${target.title}」？保存后生效。`)) return;
  const realIdx = items.value.findIndex((x) => x.id === target.id);
  if (realIdx >= 0) items.value.splice(realIdx, 1);
  dirty.value = true;
}

onMounted(() => {
  if (!import.meta.client) return;
  window.addEventListener("paste", onPasteImage);
  const saved = sessionStorage.getItem(TOKEN_KEY);
  if (saved) {
    token.value = saved;
    reload();
  }
});

onBeforeUnmount(() => {
  if (!import.meta.client) return;
  window.removeEventListener("paste", onPasteImage);
});
</script>

<style scoped>
.admin {
  min-height: 100vh;
  background: #f5f6fa;
  color: #1f2937;
  font-size: 14px;
  padding-bottom: 40px;
}

/* 登录 */
.login-wrap {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}
.login-card {
  width: 100%;
  max-width: 340px;
  background: #ffffff;
  border-radius: 14px;
  padding: 28px 24px;
  box-shadow: 0 10px 40px rgba(20, 20, 40, 0.08);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.login-mark {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: linear-gradient(135deg, #c9a961, #8a6d2f);
  color: #fff;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
}
.login-card h1 {
  margin: 4px 0 0;
  font-size: 18px;
}
.login-sub {
  margin: 0;
  color: #6b7280;
  font-size: 13px;
  line-height: 1.6;
}
.err {
  margin: 0;
  color: #dc2626;
  font-size: 13px;
}

/* 工具栏 */
.bar {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 20px;
  background: #ffffff;
  border-bottom: 1px solid #e5e7eb;
}
.bar-left,
.bar-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.bar-title {
  font-size: 15px;
}
.chip {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 10px;
  background: #f3f4f6;
  color: #4b5563;
}
.chip-ok {
  background: #e8f7ee;
  color: #067a3d;
}
.chip-warn {
  background: #fff4e5;
  color: #b45309;
}

/* 分类条 */
/* 频道管理 */
.channels {
  margin: 16px 20px 0;
  background: #ffffff;
  border-radius: 12px;
  box-shadow: 0 2px 12px rgba(20, 20, 40, 0.04);
  overflow: hidden;
}
.ch-head {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 16px;
  border-bottom: 1px solid #eef0f5;
}
.ch-head strong {
  font-size: 14px;
}
.ch-hint {
  color: #9ca3af;
  font-size: 12px;
  line-height: 1.5;
}
.ch-list {
  display: flex;
  flex-direction: column;
}
.ch-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  border-bottom: 1px solid #f5f6f9;
}
.ch-row:last-child {
  border-bottom: none;
}
.ch-row.off {
  background: #fafafa;
}
.ch-row.off .ch-name {
  color: #9ca3af;
  text-decoration: line-through;
}
.ch-icon {
  width: 34px;
  height: 32px;
  text-align: center;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  font-size: 16px;
  background: #fff;
}
.ch-name {
  width: 120px;
  flex: none;
}
.ch-desc {
  flex: 1;
  min-width: 120px;
}
.ch-count {
  width: 56px;
  text-align: right;
  color: #6b7280;
  font-size: 12px;
  flex: none;
}
.ch-state {
  width: 56px;
  text-align: center;
  font-size: 12px;
  border-radius: 10px;
  padding: 2px 0;
  flex: none;
}
.ch-state.on {
  color: #067a3d;
  background: #e8f7ee;
}
.ch-state.off {
  color: #9ca3af;
  background: #f1f2f5;
}
.ch-ops {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
}
.ch-ops .link:disabled {
  color: #d1d5db;
  cursor: not-allowed;
}
.ch-add {
  display: flex;
  gap: 8px;
  padding: 12px 16px;
  background: #fafbfc;
}
.ch-add .input {
  flex: 1;
  max-width: 320px;
}

/* 列表筛选条 */
.list-bar {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 4px 20px 0;
  flex-wrap: wrap;
}
.pills {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  flex: 1;
  min-width: 240px;
}
.pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border: 1px solid #e9e5db;
  border-radius: 999px;
  background: #fff;
  color: #55555f;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.pill:hover {
  border-color: #d7d1c3;
  background: #faf9f6;
}
.pill.on {
  background: #17171d;
  border-color: #17171d;
  color: #fff;
}
.pill.dim {
  opacity: 0.55;
}
.pill .n {
  font-size: 11px;
  opacity: 0.7;
  font-variant-numeric: tabular-nums;
}
.switch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #55555f;
  cursor: pointer;
  user-select: none;
  white-space: nowrap;
}
.switch.on {
  color: #a9834b;
  font-weight: 600;
}
.switch input {
  width: 15px;
  height: 15px;
  accent-color: #a9834b;
  cursor: pointer;
}
/* 已下架行弱化显示，但内容仍可读可编辑 */
tr.row-off td {
  opacity: 0.62;
}
tr.row-off .cell-title {
  text-decoration: line-through;
  text-decoration-color: #c9c4b8;
}

/* 表格 */
.table-wrap {
  padding: 16px 20px;
  overflow-x: auto;
}
.table {
  width: 100%;
  min-width: 1040px;
  border-collapse: collapse;
  background: #ffffff;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 2px 12px rgba(20, 20, 40, 0.04);
}
.table th,
.table td {
  padding: 10px 12px;
  text-align: left;
  vertical-align: middle;
  border-bottom: 1px solid #f1f2f6;
}
.table th {
  font-size: 12px;
  font-weight: 600;
  color: #6b7280;
  background: #fafbfd;
  white-space: nowrap;
}
.table tbody tr:hover {
  background: #fcfcfe;
}
.swatch {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 8px;
  color: #fff;
  font-weight: 700;
  font-size: 14px;
}
.swatch-img {
  display: block;
  width: 34px;
  height: 34px;
  border-radius: 8px;
  object-fit: cover;
  background: #eef0f5;
}

/* 封面上传 */
.cover-pick {
  display: flex;
  gap: 14px;
  align-items: stretch;
}
.cover-drop {
  position: relative;
  width: 96px;
  height: 128px;
  flex: 0 0 auto;
  border: 1.5px dashed #cfd6e4;
  border-radius: 10px;
  background: #fafbfe;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  overflow: hidden;
  transition: border-color 0.15s, background 0.15s;
}
.cover-drop:hover {
  border-color: #4f6ef7;
  background: #f3f6ff;
}
.cover-drop.on {
  border-style: solid;
  border-color: #e2e6f0;
  background: #fff;
}
.cover-drop.busy {
  opacity: 0.65;
  cursor: progress;
}
.cover-thumb {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.cover-tip {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px;
  text-align: center;
}
.cover-tip b {
  font-size: 12.5px;
  color: #4f6ef7;
  font-weight: 600;
}
.cover-tip i {
  font-style: normal;
  font-size: 11px;
  color: #9aa3b5;
  line-height: 1.45;
}
.cover-ops {
  display: flex;
  flex-direction: column;
  gap: 8px;
  justify-content: center;
  min-width: 0;
}
.cover-ops .btn {
  align-self: flex-start;
}
.cover-hint {
  font-size: 11.5px;
  color: #9aa3b5;
  line-height: 1.5;
  max-width: 260px;
}
.cover-hint code {
  background: #eef1f8;
  padding: 1px 4px;
  border-radius: 4px;
  font-size: 11px;
  color: #5b6478;
}
.cover-file {
  display: none;
}
.cover-url {
  margin-top: 8px;
  font-size: 12.5px;
}
.cell-title {
  font-weight: 600;
  color: #111827;
  line-height: 1.4;
}
.cell-sub {
  font-size: 12px;
  color: #9ca3af;
  margin-top: 2px;
}
.unlock-tag {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 10px;
  white-space: nowrap;
}
.unlock-tag.u-free {
  background: #e8f7ee;
  color: #067a3d;
}
.unlock-tag.u-ad {
  background: #eee9ff;
  color: #5b3fd6;
}
.unlock-tag.u-share {
  background: #e5f5fd;
  color: #0b7fb0;
}
.unlock-tag.u-vip {
  background: #ffe9f0;
  color: #c92a5e;
}
.disk {
  font-size: 12.5px;
  color: #374151;
}
.status {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 10px;
}
.status.on {
  background: #e8f7ee;
  color: #067a3d;
}
.status.off {
  background: #f3f4f6;
  color: #6b7280;
}
.ops {
  display: flex;
  gap: 10px;
}
.link {
  background: none;
  border: none;
  padding: 0;
  color: #2563eb;
  cursor: pointer;
  font-size: 13px;
}
.link.danger {
  color: #dc2626;
}
.sort-cell {
  white-space: nowrap;
}
.sbtn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  margin-right: 3px;
  padding: 0;
  border: 1px solid #e2e5f0;
  border-radius: 7px;
  background: #fff;
  color: #4b5563;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
}
.sbtn:hover:not(:disabled) {
  border-color: #c9cffa;
  color: #4338ca;
}
.sbtn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}
.sbtn.pin {
  font-size: 12px;
  filter: grayscale(1);
}
.sbtn.pin.on {
  background: #fff7e6;
  border-color: #f0c26b;
  filter: none;
}
.empty {
  text-align: center;
  color: #9ca3af;
  padding: 30px 0;
}

.foot {
  padding: 0 20px;
  color: #9ca3af;
  font-size: 12px;
}
.foot code {
  background: #eef0f5;
  padding: 1px 5px;
  border-radius: 4px;
}

/* 通用控件 */
.input {
  height: 34px;
  padding: 0 10px;
  border: 1px solid #dcdfe6;
  border-radius: 8px;
  font-size: 13px;
  color: #1f2937;
  background: #fff;
  outline: none;
}
.input:focus {
  border-color: #c9a961;
}
.search {
  width: 180px;
}
.textarea {
  height: auto;
  padding: 8px 10px;
  line-height: 1.6;
  resize: vertical;
}
.content-area {
  min-height: 180px;
  font-family: inherit;
  line-height: 1.75;
}
.field-hint {
  margin: -6px 0 4px;
  font-size: 11.5px;
  color: #9ca3af;
  text-align: right;
}
.btn {
  height: 34px;
  padding: 0 14px;
  border: 1px solid #dcdfe6;
  border-radius: 8px;
  background: #fff;
  color: #374151;
  font-size: 13px;
  cursor: pointer;
}
.btn:hover {
  border-color: #c9a961;
}
.btn.primary {
  background: #c9a961;
  border-color: #c9a961;
  color: #fff;
  font-weight: 600;
}
.btn.primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* ===== 批量粘贴导入 ===== */
.btn.accent {
  background: #1b1b23;
  border-color: #1b1b23;
  color: #e6d6ae;
}
.btn.accent:hover {
  background: #2b2b35;
}
.link.add {
  color: #b48a2c;
}
.modal.wide {
  max-width: 900px;
}
.batch-hint {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 9px 11px;
  background: #fafbfc;
  border: 1px solid #eef0f3;
  border-radius: 8px;
  font-size: 12px;
  color: #6b7280;
  line-height: 1.6;
}
.batch-hint code {
  font-size: 11.5px;
  color: #374151;
  background: #eef1f5;
  border-radius: 4px;
  padding: 2px 6px;
  align-self: flex-start;
  white-space: nowrap;
}
.batch-area {
  min-height: 170px;
  font-family: inherit;
  line-height: 1.8;
}
.batch-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.batch-bar .field-hint {
  margin: 0;
  text-align: left;
}
.batch-bar-ops {
  display: flex;
  gap: 12px;
  flex: none;
}
.batch-list {
  max-height: 300px;
  overflow-y: auto;
  border: 1px solid #eef0f3;
  border-radius: 10px;
}
.batch-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border-bottom: 1px solid #f2f4f7;
}
.batch-row:last-child {
  border-bottom: none;
}
.batch-row.bad {
  background: #fff7ed;
}
.batch-row.suspect {
  background: #fffbeb;
}
.batch-row.suspect .batch-title {
  border-color: #fcd34d;
}
.batch-idx {
  width: 22px;
  font-size: 11px;
  color: #b6b6be;
  flex: none;
}
.batch-title {
  flex: 1;
  height: 30px;
  min-width: 0;
}
.batch-disk {
  flex: none;
  width: 76px;
  font-size: 11.5px;
  color: #6b7280;
}
.batch-row.bad .batch-disk {
  color: #f59e0b;
}
.batch-code {
  flex: none;
  width: 84px;
  height: 30px;
}
.batch-empty {
  padding: 16px;
  text-align: center;
  font-size: 12px;
  color: #9ca3af;
  background: #fafbfc;
  border: 1px dashed #e5e7eb;
  border-radius: 10px;
}
.btn.ghost {
  color: #6b7280;
}
.btn.block {
  width: 100%;
  height: 38px;
}

/* 弹窗 */
.modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(17, 24, 39, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  z-index: 50;
}
.modal {
  width: 100%;
  max-width: 680px;
  max-height: 90vh;
  overflow-y: auto;
  background: #fff;
  border-radius: 14px;
  padding: 20px 22px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.modal-title {
  margin: 0 0 4px;
  font-size: 16px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
}
.field > span {
  font-size: 12.5px;
  color: #4b5563;
}
.field > span i {
  color: #dc2626;
  font-style: normal;
}
.field.inline {
  flex-direction: row;
  align-items: center;
  gap: 8px;
}
.field-row {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}
.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 6px;
}

/* 搜索热词面板 */
.hot-panel {
  margin: 14px 0;
  padding: 14px 16px;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
}
.hot-panel .ch-head {
  margin-bottom: 12px;
}
.hot-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
}
.hot-col {
  min-width: 0;
}
.hot-title {
  font-size: 13px;
  font-weight: 600;
  color: #374151;
  margin-bottom: 8px;
}
.hot-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
  max-height: 240px;
  overflow-y: auto;
}
.hot-list li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  padding: 5px 8px;
  background: #f9fafb;
  border-radius: 6px;
}
.hot-rank {
  flex: 0 0 22px;
  height: 22px;
  line-height: 22px;
  text-align: center;
  border-radius: 50%;
  background: #e5e7eb;
  color: #6b7280;
  font-size: 11px;
  font-weight: 700;
}
.hot-rank.top3 {
  background: #fef3c7;
  color: #b45309;
}
.hot-term {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #1f2937;
}
.hot-num {
  flex: 0 0 auto;
  font-size: 12px;
  color: #9ca3af;
}
.hot-empty {
  font-size: 12.5px;
  color: #9ca3af;
  margin: 4px 0;
}
@media (max-width: 720px) {
  .hot-grid { grid-template-columns: 1fr; }
}
</style>
