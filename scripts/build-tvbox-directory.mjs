import { writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const outputPath = resolve(scriptDir, "../deploy/tvbox/data.json");
const apiBase = "https://api.github.com";
const token = process.env.GITHUB_TOKEN?.trim();
const headers = {
  Accept: "application/vnd.github+json",
  "User-Agent": "mctd-tvbox-directory-builder",
  "X-GitHub-Api-Version": "2022-11-28",
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
};

const configRepoSeeds = [
  { full_name: "gaotianliuyun/gao", default_branch: "master" },
  { full_name: "qist/tvbox", default_branch: "master" },
  { full_name: "scovis/TVBox", default_branch: "main" },
  { full_name: "liu673cn/box", default_branch: "main" },
];

const wait = (milliseconds) => new Promise((resolveWait) => setTimeout(resolveWait, milliseconds));

async function requestJson(url, retries = 2) {
  const response = await fetch(url, { headers });
  if ((response.status === 403 || response.status === 429) && retries > 0) {
    await wait(1200);
    return requestJson(url, retries - 1);
  }
  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}: ${url}`);
  }
  return response.json();
}

async function requestText(url, retries = 1) {
  const response = await fetch(url, {
    headers: { "User-Agent": headers["User-Agent"] },
  });
  if ((response.status === 429 || response.status >= 500) && retries > 0) {
    await wait(800);
    return requestText(url, retries - 1);
  }
  if (!response.ok) return null;
  return response.text();
}

async function github(path) {
  return requestJson(`${apiBase}${path}`);
}

async function searchRepositories(query, perPage = 50) {
  const params = new URLSearchParams({
    q: query,
    sort: "stars",
    order: "desc",
    per_page: String(perPage),
  });
  const result = await github(`/search/repositories?${params}`);
  return result.items ?? [];
}

async function mapLimit(items, limit, worker) {
  const output = new Array(items.length);
  let cursor = 0;

  async function run() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      try {
        output[index] = await worker(items[index], index);
      } catch (error) {
        console.warn(`skip: ${error.message}`);
        output[index] = null;
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return output;
}

function encodePath(path) {
  return path.split("/").map(encodeURIComponent).join("/");
}

function rawUrl(repo, branch, path) {
  return `https://raw.githubusercontent.com/${repo}/${encodeURIComponent(branch)}/${encodePath(path)}`;
}

function configPathScore(file) {
  const path = file.path.toLowerCase();
  const depth = file.path.split("/").length - 1;
  let score = 100 - depth * 18;
  if (/(config|tvbox|api|vod|0821|0825|0826|0827|0707|9918|367|fty|js)/.test(path)) score += 30;
  if (/^(xypq|xbpq|xyqhiker|biliext|json|jar|js)\//.test(path)) score -= 80;
  if (/(package|schema|manifest|setting|readme|example|demo)/.test(path)) score -= 60;
  if (file.size > 1_500_000) score -= 40;
  return score;
}

function isConfigCandidate(file) {
  if (file.type !== "blob" || file.size < 300 || file.size > 3_000_000) return false;
  if (!/\.(json|txt)$/i.test(file.path)) return false;
  if (/node_modules|\.github|package-lock|yarn\.lock|tsconfig/i.test(file.path)) return false;
  return configPathScore(file) > 0;
}

function looksLikeTvBoxConfig(text) {
  if (!text || text.length < 300) return false;
  const hasSites = /["']?sites["']?\s*:/.test(text);
  const hasSpider = /["']?spider["']?\s*:/.test(text);
  const hasSupportingKeys = /["']?(lives|parses|flags|wallpaper)["']?\s*:/.test(text);
  return hasSites || (hasSpider && hasSupportingKeys);
}

function fileLabel(path) {
  return path.split("/").pop().replace(/\.(json|txt)$/i, "");
}

async function buildConfigs() {
  const searchResults = await searchRepositories("tvbox config in:name,description,readme fork:false stars:>5", 30);
  const repoMap = new Map();
  [...configRepoSeeds, ...searchResults].forEach((repo) => {
    if (!repo.archived && repo.full_name && repo.default_branch) repoMap.set(repo.full_name, repo);
  });
  const repos = [...repoMap.values()].slice(0, 14);

  const trees = await mapLimit(repos, 6, async (repo) => {
    const branch = encodeURIComponent(repo.default_branch);
    const tree = await github(`/repos/${repo.full_name}/git/trees/${branch}?recursive=1`);
    return { repo, files: tree.tree ?? [] };
  });

  const candidates = trees.flatMap((entry) => {
    if (!entry) return [];
    return entry.files
      .filter(isConfigCandidate)
      .sort((left, right) => configPathScore(right) - configPathScore(left))
      .slice(0, 18)
      .map((file) => ({ repo: entry.repo, file }));
  });

  const checked = await mapLimit(candidates, 14, async ({ repo, file }) => {
    const url = rawUrl(repo.full_name, repo.default_branch, file.path);
    const text = await requestText(url);
    if (!looksLikeTvBoxConfig(text)) return null;
    return {
      name: `${repo.full_name.split("/")[1]} · ${fileLabel(file.path)}`,
      url,
      type: file.path.toLowerCase().endsWith(".txt") ? "txt" : "json",
      status: "可用",
      note: `GitHub 开源配置 · ${repo.full_name}/${file.path}`,
      category: "config",
      repo: repo.full_name,
      sourceUrl: `https://github.com/${repo.full_name}/blob/${repo.default_branch}/${encodePath(file.path)}`,
    };
  });

  const unique = new Map();
  checked.filter(Boolean).forEach((item) => unique.set(item.url, item));
  return [...unique.values()].slice(0, 60);
}

const regionAliases = { uk: "GB", xk: "XK" };

function liveSourceName(path) {
  const file = path.split("/").pop().replace(/\.m3u$/i, "");
  const code = (regionAliases[file.toLowerCase()] ?? file.split("_")[0]).toUpperCase();
  try {
    const display = new Intl.DisplayNames(["zh-CN"], { type: "region" }).of(code);
    return display && display !== code ? `${display}直播源` : `${file.toUpperCase()} 直播源`;
  } catch {
    return `${file.toUpperCase()} 直播源`;
  }
}

async function buildLiveSources() {
  const repo = "iptv-org/iptv";
  const branch = "master";
  const tree = await github(`/repos/${repo}/git/trees/${branch}?recursive=1`);
  const files = (tree.tree ?? [])
    .filter((file) => file.type === "blob" && /^streams\/[a-z0-9_-]+\.m3u$/i.test(file.path))
    .sort((left, right) => left.path.localeCompare(right.path, "en"))
    .slice(0, 135);

  return files.map((file) => ({
    name: liveSourceName(file.path),
    url: rawUrl(repo, branch, file.path),
    type: "m3u",
    status: "可用",
    note: `国家/地区频道列表 · ${repo}/${file.path}`,
    category: "live",
    repo,
    sourceUrl: `https://github.com/${repo}/blob/${branch}/${file.path}`,
  }));
}

function cleanSoftwareName(path) {
  const parts = path.split("/");
  if (parts[0] === "TVBox") {
    if (/q215613905/i.test(path)) return "TVBox q215613905";
    if (/takagen99/i.test(path)) return "TVBox takagen99";
    return "TVBox";
  }
  const fileName = parts.at(-1).replace(/\.apk$/i, "");
  const candidate = parts.length > 2 ? parts[1] : fileName;
  const aliases = [
    [/^宝盒/, "宝盒TV"],
    [/^电视家/, "电视家"],
    [/^好好看/, "好好看TV"],
    [/^宽带直播/, "宽带直播"],
    [/^魔/, "影视魔改"],
    [/^飯太硬|^饭太硬/, "饭太硬"],
    [/^七星影仓/, "七星影仓"],
  ];
  const alias = aliases.find(([pattern]) => pattern.test(candidate));
  if (alias) return alias[1];
  if (parts.length > 2) return candidate;
  return fileName
    .replace(/[\s_-]*(?:v|ver\.?|版本)?\d+(?:\.\d+)+(?:\.[a-z0-9]+)*/gi, "")
    .replace(/[\s_-]*(?:去广告|会员|修复|共存|内置|电视版|TV版).*$/i, "")
    .replace(/[\s_-]+$/g, "")
    .slice(0, 36);
}

function softwarePriority(name) {
  const featured = [
    "FongMi影视", "NewBox", "OK影视", "PeekPro", "WebHomeTV", "uz影视", "XMBOX",
    "宝盒TV", "小猫影视", "影视魔改", "猫窝Meow", "Cinetry", "观屿TV", "纯粹直播",
    "mytv-android", "VsTV", "DongYuTvWeb", "酷9直播", "TVBox q215613905", "TVBox takagen99",
  ];
  const index = featured.indexOf(name);
  return index === -1 ? 1000 : index;
}

async function buildSoftware() {
  const repo = "youhunwl/TVAPP";
  const branch = "main";
  const tree = await github(`/repos/${repo}/git/trees/${branch}?recursive=1`);
  const files = (tree.tree ?? [])
    .filter((file) => file.type === "blob" && /\.apk$/i.test(file.path))
    .filter((file) => /^(影视|电视直播|TVBox)\//.test(file.path));

  const groups = new Map();
  files.forEach((file) => {
    const name = cleanSoftwareName(file.path);
    const current = groups.get(name);
    if (!current || file.path.localeCompare(current.path, "zh-CN", { numeric: true }) > 0) {
      groups.set(name, file);
    }
  });

  return [...groups.entries()]
    .sort(([left], [right]) => softwarePriority(left) - softwarePriority(right) || left.localeCompare(right, "zh-CN"))
    .slice(0, 24)
    .map(([name, file]) => ({
      name,
      url: `https://github.com/${repo}/raw/refs/heads/${branch}/${encodePath(file.path)}`,
      type: "apk",
      status: "可用",
      note: `GitHub 直链安装包 · ${file.path.split("/").at(-1)}`,
      category: "software",
      repo,
      sourceUrl: `https://github.com/${repo}/blob/${branch}/${encodePath(file.path)}`,
      size: file.size,
    }));
}

const [configs, liveSources, software] = await Promise.all([
  buildConfigs(),
  buildLiveSources(),
  buildSoftware(),
]);

if (configs.length < 10) throw new Error(`配置源数量过少：${configs.length}`);
if (liveSources.length < 100) throw new Error(`直播源数量过少：${liveSources.length}`);
if (software.length < 10) throw new Error(`软件项目数量过少：${software.length}`);

const data = [...configs, ...liveSources, ...software];
await writeFile(outputPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");

console.log(JSON.stringify({
  output: outputPath,
  total: data.length,
  config: configs.length,
  live: liveSources.length,
  software: software.length,
}, null, 2));
