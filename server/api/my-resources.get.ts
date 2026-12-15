import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { setHeader, setResponseStatus } from "h3";
import { coursesFile } from "../utils/adminCourses";

/**
 * GET /api/my-resources
 *
 * 网页端维护的资源清单，小程序启动时拉一份覆盖内置基线。
 * 原来只在备用站的 Python 服务上提供，主站一直 404；这里读同一个挂载目录里的
 * my-resources.json，两站一致。
 *
 * 文件不存在就 404 —— 小程序端对空清单本来就跳过，别用空数组把本地基线冲掉。
 */
export default defineEventHandler(async (event) => {
  const file = join(dirname(coursesFile()), "my-resources.json");

  let data: any;
  try {
    data = JSON.parse(await readFile(file, "utf-8"));
  } catch {
    setResponseStatus(event, 404);
    setHeader(event, "cache-control", "no-store");
    return { code: 404, message: "my-resources not found", data: null };
  }

  const items = Array.isArray(data?.items) ? data.items : [];
  setHeader(event, "cache-control", "no-store");

  return {
    code: 0,
    message: "success",
    data: {
      items,
      total: items.length,
      version: Number(data?.version) || 0,
      updatedAt: Number(data?.updatedAt) || 0,
    },
  };
});
