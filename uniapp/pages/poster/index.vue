<template>
  <view class="page">
    <view class="stage">
      <image v-if="posterPath" class="poster" :src="posterPath" mode="widthFix" show-menu-by-longpress />
      <view v-else class="skeleton">
        <view class="sk-cover"></view>
        <view class="sk-line"></view>
        <text class="sk-text">{{ tip }}</text>
      </view>
    </view>

    <view class="bottom-hold"></view>
    <view class="bottom-bar">
      <view class="bottom-inner">
        <button class="btn ghost" hover-class="none" @click="generate">重做一张</button>
        <!-- #ifdef MP-WEIXIN -->
        <button v-if="qrFailed" class="btn primary" open-type="share">分享资料卡片</button>
        <!-- #endif -->
        <view v-if="!qrFailed" class="btn primary" :class="{ off: !posterPath || saving }" @click="savePoster">
          {{ saving ? "保存中…" : "保存到相册" }}
        </view>
      </view>
      <text v-if="posterPath" class="bar-tip">保存后可分享给好友，扫码打开这份资料</text>
    </view>

    <view class="cv-wrap">
      <canvas canvas-id="posterCv" id="posterCv" class="cv"></canvas>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { needsCourseAd } from "../../utils/featuredCourses";
import { reportFlow, decodeParam, SHARE_COVER } from "../../utils/miniappFlow";
import { onLoad, onShareAppMessage } from "@dcloudio/uni-app";
import { coverHeadline, enabledFallbackCourses, formatViews, type CourseItem } from "../../config/courses.data";
import { COURSE_CACHE, fetchCourseDetail } from "../../api/courses";
import { useClientConfig } from "../../composables/useClientConfig";
import { resolveAssetUrl } from "../../utils/assetUrl";

const CW = 750;
const CH = 1200;

const { getEffectiveApiBase } = useClientConfig();

const item = ref<CourseItem | null>(null);
const posterPath = ref("");
const saving = ref(false);
const qrFailed = ref(false);
const tip = ref("正在生成海报…");

function readItem(id: string): CourseItem | null {
  try {
    const list = uni.getStorageSync(COURSE_CACHE);
    if (Array.isArray(list)) {
      const hit = list.find((x: any) => x && x.id === id);
      if (hit) return hit as CourseItem;
    }
  } catch (e) {
    // 忽略缓存异常
  }
  return enabledFallbackCourses().find((x) => x.id === id) || null;
}

function download(url: string): Promise<string | null> {
  return new Promise((resolve) => {
    if (!url) {
      resolve(null);
      return;
    }
    uni.downloadFile({
      url: url,
      success: (res: any) => {
        const ok = Number(res && res.statusCode) === 200 && res.tempFilePath;
        resolve(ok ? res.tempFilePath : null);
      },
      fail: () => resolve(null),
    });
  });
}

function validImage(src: string) {
  return new Promise<boolean>((resolve) => {
    uni.getImageInfo({ src, success: () => resolve(true), fail: () => resolve(false) });
  });
}

function imageSize(path: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve) => {
    uni.getImageInfo({
      src: path,
      success: (res: any) => resolve({ w: Number(res.width) || 1, h: Number(res.height) || 1 }),
      fail: () => resolve({ w: 1, h: 1 }),
    });
  });
}

/** 等比裁切填满区域，等价 image mode=aspectFill */
function drawCover(ctx: any, path: string, size: { w: number; h: number }, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / size.w, h / size.h);
  const dw = size.w * scale;
  const dh = size.h * scale;
  ctx.drawImage(path, x - (dw - w) / 2, y - (dh - h) / 2, dw, dh);
}

function setFont(ctx: any, size: number, bold: boolean) {
  ctx.setFontSize(size);
  ctx.font = (bold ? "bold " : "") + size + "px sans-serif";
}

/** 按宽度折行，最多 maxLines 行，超出补省略号 */
function wrapText(ctx: any, text: string, maxWidth: number, maxLines: number, size: number) {
  setFont(ctx, size, true);
  const chars = String(text || "").split("");
  const lines: string[] = [];
  let line = "";
  for (let i = 0; i < chars.length; i++) {
    const next = line + chars[i];
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = chars[i];
      if (lines.length >= maxLines) break;
    } else {
      line = next;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  return lines;
}

async function build() {
  const it = item.value;
  if (!it) return;

  tip.value = "正在生成海报…";
  posterPath.value = "";

  const base = getEffectiveApiBase();
  qrFailed.value = false;
  const qrPath = await download(base + "/wx/qrcode?id=" + encodeURIComponent(it.id) + "&w=430");
  if (!qrPath || !(await validImage(qrPath))) {
    qrFailed.value = true;
    tip.value = "小程序码暂不可用，请稍后重试";
    reportFlow("poster", "qr_failed");
    return;
  }
  const coverPath = it.coverUrl ? await download(resolveAssetUrl(it.coverUrl)) : null;
  const ctx = uni.createCanvasContext("posterCv");

  // 背景
  const bg = ctx.createLinearGradient(0, 0, 0, CH);
  bg.addColorStop(0, "#15151b");
  bg.addColorStop(0.6, "#1d1a15");
  bg.addColorStop(1, "#101014");
  ctx.setFillStyle(bg);
  ctx.fillRect(0, 0, CW, CH);

  // 封面铺满；没有真图用大字兜底
  if (coverPath) {
    const size = await imageSize(coverPath);
    drawCover(ctx, coverPath, size, 0, 0, CW, CH);
  } else {
    ctx.setTextAlign("center");
    setFont(ctx, 110, true);
    ctx.setFillStyle("rgba(201, 169, 97, 0.14)");
    ctx.fillText(coverHeadline(it.title).slice(0, 5), CW / 2, 430);
    ctx.setTextAlign("left");
  }

  // 压暗，保证文字可读
  const shade = ctx.createLinearGradient(0, 0, 0, CH);
  shade.addColorStop(0, "rgba(10,10,14,0.30)");
  shade.addColorStop(0.38, "rgba(10,10,14,0.45)");
  shade.addColorStop(0.62, "rgba(10,10,14,0.86)");
  shade.addColorStop(1, "rgba(10,10,14,0.98)");
  ctx.setFillStyle(shade);
  ctx.fillRect(0, 0, CW, CH);

  // 顶部品牌
  ctx.setFillStyle("#c9a961");
  ctx.fillRect(56, 72, 6, 26);
  setFont(ctx, 25, true);
  ctx.setFillStyle("#f2e4c2");
  ctx.fillText("精品资源库", 74, 95);
  ctx.setTextAlign("right");
  setFont(ctx, 20, false);
  ctx.setFillStyle("rgba(242,228,194,0.72)");
  ctx.fillText("盘搜", CW - 56, 95);
  ctx.setTextAlign("left");

  // 标题
  setFont(ctx, 46, true);
  const lines = wrapText(ctx, it.title, CW - 112, 2, 46);
  let y = 700;
  for (let i = 0; i < lines.length; i++) {
    ctx.setFillStyle("#ffffff");
    ctx.fillText(lines[i], 56, y);
    y += 60;
  }

  // 副信息
  setFont(ctx, 22, false);
  ctx.setFillStyle("rgba(255,255,255,0.66)");
  const sub = it.category + " · " + formatViews(it.views) + " 次领取 · " + (it.hasNetdisk ? "网盘分享" : "持续更新");
  ctx.fillText(sub, 56, y + 8);

  // 白色码卡
  const cardX = 56;
  const cardY = 912;
  const cardW = CW - 112;
  const cardH = 200;
  ctx.setFillStyle("rgba(255,255,255,0.97)");
  ctx.fillRect(cardX, cardY, cardW, cardH);

  const qrSize = 152;
  const qrX = cardX + 26;
  const qrY = cardY + 24;
  ctx.drawImage(qrPath, qrX, qrY, qrSize, qrSize);

  const tx = qrX + qrSize + 26;
  setFont(ctx, 27, true);
  ctx.setFillStyle("#1b1b23");
  ctx.fillText("扫码打开小程序", tx, cardY + 78);
  setFont(ctx, 19, false);
  ctx.setFillStyle("#6b7280");
  ctx.fillText(needsCourseAd(it.unlockType) ? "看完一段广告" : "扫码查看详情", tx, cardY + 120);
  ctx.fillText("免费领取网盘链接", tx, cardY + 150);

  // 页脚
  ctx.setTextAlign("center");
  setFont(ctx, 17, false);
  ctx.setFillStyle("rgba(255,255,255,0.40)");
  ctx.fillText("长按识别 · 盘搜精品", CW / 2, 1168);
  ctx.setTextAlign("left");

  await new Promise<void>((resolve) => {
    ctx.draw(false, () => setTimeout(() => resolve(), 150));
  });

  await new Promise<void>((resolve) => {
    uni.canvasToTempFilePath({
      canvasId: "posterCv",
      x: 0,
      y: 0,
      width: CW,
      height: CH,
      destWidth: CW,
      destHeight: CH,
      fileType: "png",
      quality: 1,
      success: (res: any) => {
        posterPath.value = res.tempFilePath;
        resolve();
      },
      fail: () => {
        tip.value = "生成失败，点「重做一张」再试";
        resolve();
      },
    } as any);
  });
}

async function generate() {
  if (!item.value) return;
  uni.showLoading({ title: "生成中", mask: true });
  try {
    await build();
  } catch (e) {
    tip.value = "生成失败，点「重做一张」再试";
  } finally {
    uni.hideLoading();
  }
}

function savePoster() {
  if (!posterPath.value || saving.value) return;
  saving.value = true;
  uni.saveImageToPhotosAlbum({
    filePath: posterPath.value,
    success: () => {
      saving.value = false;
      reportFlow("poster", "poster_saved");
      uni.showToast({ title: "已保存到相册", icon: "none" });
    },
    fail: (err: any) => {
      saving.value = false;
      const msg = String((err && err.errMsg) || "");
      if (msg.indexOf("auth deny") >= 0 || msg.indexOf("authorize") >= 0) {
        uni.showModal({
          title: "需要相册权限",
          content: "保存海报需要允许「保存到相册」，去设置里打开一下",
          confirmText: "去设置",
          success: (r) => {
            if (r.confirm) uni.openSetting({});
          },
        });
      } else {
        uni.showToast({ title: "保存失败，可长按图片保存", icon: "none" });
      }
    },
  });
}

onLoad(async (query: any) => {
  const id = decodeParam(query?.id);
  if (!id) {
    tip.value = "缺少资源 id";
    return;
  }
  // 缓存优先秒开；从分享链接首次进入没有缓存时再拉接口
  let it = readItem(id);
  if (!it) it = await fetchCourseDetail(getEffectiveApiBase(), id);
  if (!it) {
    tip.value = "资源不存在或已下架";
    return;
  }
  item.value = it;
  generate();
});

onShareAppMessage(() => {
  const it = item.value;
  reportFlow("poster", "share_intent");
  const base = {
    title: it ? it.title : "盘搜精品 · 资料合集",
    path: it ? "/pages/course/detail?id=" + encodeURIComponent(it.id) + "&from=poster" : "/pages/discover/index",
  };
  const cover = it && it.coverUrl ? resolveAssetUrl(it.coverUrl) : "";
  return { ...base, imageUrl: cover || SHARE_COVER };
});
</script>

<style>
.page {
  min-height: 100vh;
  background: #111116;
  padding: 16px 0 0;
}
.stage {
  padding: 0 18px;
}
.poster {
  width: 100%;
  border-radius: 14px;
  display: block;
  background: #1b1b23;
}
.skeleton {
  border-radius: 14px;
  background: linear-gradient(160deg, #1c1c24 0%, #16161c 100%);
  padding: 18px;
  min-height: 380px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.sk-cover {
  height: 200px;
  border-radius: 12px;
  background: rgba(201, 169, 97, 0.08);
}
.sk-line {
  height: 18px;
  width: 70%;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.08);
}
.sk-text {
  margin-top: auto;
  font-size: 12px;
  color: #7c7c88;
  text-align: center;
}
.bottom-hold {
  height: 128px;
}
.bottom-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 10px 16px calc(12px + env(safe-area-inset-bottom));
  background: rgba(17, 17, 22, 0.96);
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  z-index: 20;
}
.bottom-inner {
  display: flex;
  align-items: center;
  gap: 10px;
}
.bar-tip {
  display: block;
  margin-top: 7px;
  font-size: 10.5px;
  color: #6f6f7c;
  text-align: center;
}
.btn {
  margin: 0;
  height: 46px;
  border-radius: 23px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  font-weight: 700;
  line-height: 1;
}
.btn::after {
  border: none;
}
.btn.ghost {
  width: 108px;
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.08);
  color: #d8d8e0;
  font-weight: 500;
}
.btn.primary {
  flex: 1;
  background: linear-gradient(135deg, #d8b874 0%, #c9a961 100%);
  color: #201b12;
  box-shadow: 0 6px 18px rgba(201, 169, 97, 0.24);
}
.btn.primary.off {
  background: rgba(255, 255, 255, 0.10);
  color: #6f6f7c;
  box-shadow: none;
}
.cv-wrap {
  position: fixed;
  top: 0;
  left: 0;
  width: 375px;
  height: 600px;
  overflow: hidden;
  /* 不用 opacity:0 / display:none：部分安卓机型会整块不绘制，导出得到空白图 */
  opacity: 0.01;
  z-index: 1;
  pointer-events: none;
}
.cv {
  width: 750px;
  height: 1200px;
  transform: scale(0.5);
  transform-origin: 0 0;
}
</style>
