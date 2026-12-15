import { compareCourseOrder, NETDISK_LABELS, readCourses } from "../utils/adminCourses";

const aliases: Record<string, string> = { cat_men: "men", cat_fuye: "side", cat_chuangye: "business" };

function publicShare(value: string, code: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || !["pan.baidu.com", "pan.quark.cn", "www.alipan.com", "www.aliyundrive.com", "drive.uc.cn", "pan.xunlei.com", "115.com", "cloud.189.cn", "www.123pan.com"].includes(url.hostname) || url.username || url.password) return "";
    if (url.hostname === "pan.baidu.com" && code && !url.searchParams.has("pwd")) url.searchParams.set("pwd", code);
    return url.href;
  } catch {
    return "";
  }
}

export default defineEventHandler(async (event) => {
  setHeader(event, "cache-control", "no-store");
  const file = await readCourses();
  return file.categories.filter(category => category.webEnabled).map(category => ({
    slug: aliases[category.id] || category.id,
    name: category.name,
    summary: category.desc,
    items: file.items.filter(item => item.status === 1 && item.category === category.name)
      .sort(compareCourseOrder)
      .map(item => ({
        id: item.id, title: item.title, desc: item.desc, tags: item.tags,
        pinned: !!item.pinned,
        platform: NETDISK_LABELS[item.netdiskType],
        url: item.unlockType === "free" ? publicShare(item.netdiskUrl, item.netdiskCode) : "",
        code: item.unlockType === "free" ? item.netdiskCode : "",
        inMiniApp: category.enabled && !!item.netdiskUrl,
      })),
  }));
});
