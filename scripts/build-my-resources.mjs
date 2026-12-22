#!/usr/bin/env node
/**
 * 把「我的网盘资源清单」编译成小程序可内置检索的静态索引。
 *
 * 输入：data/my-resources.txt（每行：标题<TAB/空格>分享链接）
 *      可选 --from-raw：先由 data/my-resources.raw.txt（用户原始粘贴文本）规范化生成该清单
 * 输出：uniapp/config/myResources.data.ts
 *
 * 用法：
 *   node scripts/build-my-resources.mjs --from-raw   # 首次导入原始粘贴内容
 *   node scripts/build-my-resources.mjs              # 日常：手工改 txt 后重新生成
 *   node scripts/build-my-resources.mjs --check      # 只校验，不写文件
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RAW = path.join(ROOT, "data/my-resources.raw.txt");
const TXT = path.join(ROOT, "data/my-resources.txt");
const OUT = path.join(ROOT, "uniapp/config/myResources.data.ts");

const LINK_RE = /https?:\/\/(?:pan\.quark\.cn\/s\/|pan\.baidu\.com\/s\/|www\.alipan\.com\/s\/|drive\.uc\.cn\/s\/|cloud\.189\.cn\/t\/|115\.com\/s\/|pan\.xunlei\.com\/s\/|www\.123pan\.com\/s\/)[^\s\t"'<>，,；;)]+/gi;

/** 从一行里抽出链接（取第一个有效网盘分享链接） */
function extractLink(line) {
  LINK_RE.lastIndex = 0;
  const all = line.match(LINK_RE) || [];
  if (!all.length) return "";
  return all[0].replace(/[，,；;。、]+$/, "").trim();
}

/** 标题：链接之前的部分，多列时只取第一列 */
function extractTitle(line, link) {
  const cut = link ? line.indexOf(link) : line.length;
  let head = (cut > 0 ? line.slice(0, cut) : line)
    .replace(/<user_query>/g, "")
    .replace(/<\/user_query>/g, "")
    .trim();
  const first = head.split(/\t+/)[0].trim();
  head = first || head;
  head = head
    .replace(/^[\s\-·,，、;；:：]+/, "")
    .replace(/[\s\-·,，、;；:：]+$/, "");
  // 原始粘贴内容常把正文和第一条资源连在同一行，超长时取最后一个分句
  if (head.length > 60) {
    const parts = head.split(/[，,。；;]/).map((s) => s.trim()).filter(Boolean);
    if (parts.length) head = parts[parts.length - 1];
  }
  return head.slice(0, 120);
}

/** 从链接推断网盘类型 */
export function inferPlatform(url) {
  const u = String(url || "").toLowerCase();
  if (u.includes("pan.quark.cn")) return "quark";
  if (u.includes("pan.baidu.com")) return "baidu";
  if (u.includes("alipan.com")) return "aliyun";
  if (u.includes("drive.uc.cn")) return "uc";
  if (u.includes("cloud.189.cn")) return "tianyi";
  if (u.includes("115.com")) return "115";
  if (u.includes("xunlei.com")) return "xunlei";
  if (u.includes("123pan")) return "123";
  return "others";
}

/** 按标题关键词打分类标签，用于提升搜索命中率与结果页展示 */
const CATEGORY_RULES = [
  { tag: "英语启蒙", re: /英语|启蒙|RAZ|raz|牛津树|自然拼读|字母|分级|儿歌|SSS|动画|BBC|Wow English|Super Simple|Alphablocks|Numberblocks|数字积木|Word World|Yakka|Pocoyo|小猪|佩奇|布鲁伊|道奇|芝麻街|西游记|Journey|单词|音标|绘本|外教|少儿|幼儿|儿童|宝宝|亲子/i },
  { tag: "数学逻辑", re: /数学|逻辑|思维|数字|积木|Numberblocks|Wonderblocks/i },
  { tag: "课程教程", re: /教程|课程|训练营|实战|指南|教学|入门|全套|课|面试|建站|工作流|coze|AI|WorkBuddy|WordPress|电工|网安|RAG|DeepSeek|小红书|闲鱼|带货|变现|创业|项目|拆解|私域|跨境/i },
  { tag: "音乐", re: /音乐|歌曲|专辑|歌单|FLAC|WAV|Hi-Res|无损|MV|MP3|周杰伦|五月天|刀郎|网易云|U盘|音质/i },
  { tag: "影视", re: /电影|剧场版|电视剧|综艺|动漫|番剧|蓝光|1080P|4K|HDR|字幕|合集|季全|108集|488集|纪录片|权利的游戏|林正英|瑞克|指环王|冰雪奇缘/i },
  { tag: "图片", re: /写真|图片|图册|套图|\.zip|\.rar|\.apk|\.xapk|\.mp4|\.pdf|\.jpg|\.png/i },
];

function categorize(title) {
  const tags = CATEGORY_RULES.filter((r) => r.re.test(title)).map((r) => r.tag);
  return tags.length ? tags : ["其他"];
}

/**
 * 合规过滤：命中侵权/擦边/付费资源/破解工具等关键词的条目不进入小程序内置基线。
 * 与 uniapp/utils/complianceFilter.ts 保持一致（审核要求源头也干净）。
 */
const VIOLATION_RE =
  /写真|擦边|洗头|超模|房中术|房中|坏男孩|强肾|固肾|壮腰|延时|持久|彭祖|男士个人|男士训练|男人终极|高段位男士|蠢沫沫|坂坂白|封疆疆|可甜资源|情感咨询|私域|切片爆单|诉讼|金瓶梅|林正英|权利的游戏|权力的游戏|瑞克和莫蒂|指环王|冰雪奇缘|哈利波特|米奇妙妙屋|芝麻街|布鲁伊|佩格和小猫|Dave and Ava|迪士尼|漫威|复仇者|复联|西游记 Journey|各大平台付费视频|付费购买|付费视频|25年付费|周杰伦|五月天|刀郎|网易云|FLAC|Hi-Res|无损音乐|车载U盘|歌曲|歌单|音乐|专辑|音质|finalshell|一键转卖|破解|盗版|未删减|磁力|种子|torrent|bt下载|在线看片|成人|1080P|4K|蓝光|纪录片|短剧|漫剧|video_\d{8}|__UNI__|\.apk|\.xapk|\.zip|\.rar|\.mp4$/i;

function parseLines(text) {
  const seen = new Set();
  const items = [];
  let skipped = 0;
  let violations = 0;
  for (const raw of String(text || "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const link = extractLink(line);
    if (!link) continue;
    const title = extractTitle(line, link);
    if (!title) { skipped++; continue; }
    if (seen.has(link)) { skipped++; continue; }
    seen.add(link);
    if (VIOLATION_RE.test(title)) { violations++; continue; }
    items.push({ title, url: link, platform: inferPlatform(link), tags: categorize(title) });
  }
  return { items, skipped, violations };
}

const args = process.argv.slice(2);
const fromRaw = args.includes("--from-raw");
const checkOnly = args.includes("--check");

if (fromRaw) {
  if (!fs.existsSync(RAW)) {
    console.error("缺少原始清单：", RAW);
    process.exit(1);
  }
  const { items, skipped, violations } = parseLines(fs.readFileSync(RAW, "utf8"));
  const txt = items.map((i) => `${i.title}\t${i.url}`).join("\n") + "\n";
  fs.mkdirSync(path.dirname(TXT), { recursive: true });
  fs.writeFileSync(TXT, txt, "utf8");
  console.log(`已从原始文本生成 ${TXT}：${items.length} 条（跳过 ${skipped} 行，合规过滤 ${violations} 条）`);
}

if (!fs.existsSync(TXT)) {
  console.error("缺少清单文件：", TXT);
  process.exit(1);
}

const { items, skipped, violations } = parseLines(fs.readFileSync(TXT, "utf8"));
if (!items.length) {
  console.error("清单里没有解析出有效链接");
  process.exit(1);
}

const byTag = {};
for (const it of items) for (const t of it.tags) byTag[t] = (byTag[t] || 0) + 1;
console.log(`解析完成：${items.length} 条，跳过 ${skipped} 行，合规过滤 ${violations} 条`);
console.log("分类分布：", JSON.stringify(byTag, null, 0));

if (checkOnly) process.exit(0);

const lines = items.map((i) =>
  `  { title: ${JSON.stringify(i.title)}, url: ${JSON.stringify(i.url)}, platform: ${JSON.stringify(i.platform)}, tags: ${JSON.stringify(i.tags)} },`
);

const banner = `// 由 scripts/build-my-resources.mjs 生成，请勿手工编辑。
// 源清单：data/my-resources.txt（改完重新运行脚本即可）
// 生成时间：${new Date().toISOString()}

export interface MyResourceItem {
  title: string;
  url: string;
  platform: string;
  tags: string[];
}

/** 我的网盘资源索引（内置基线，运行时可被本地导入的清单覆盖/追加） */
export const MY_RESOURCES: MyResourceItem[] = [
${lines.join("\n")}
];

export const MY_RESOURCES_COUNT = MY_RESOURCES.length;
`;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, banner, "utf8");
console.log(`已生成 ${OUT}（${items.length} 条，${Buffer.byteLength(banner)} 字节）`);
