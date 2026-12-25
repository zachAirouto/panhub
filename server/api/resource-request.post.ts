import { defineEventHandler, readRawBody, getRequestIP } from "h3";
import { appendFile, mkdir } from "node:fs/promises";
import { join } from "node:path";

interface RequestBody { resource?: string; contact?: string; note?: string }

// 简单限流：同一 IP 每小时最多 5 条
const hits = new Map<string, number[]>();

export default defineEventHandler(async (event) => {
  try {
    const raw = await readRawBody(event, "utf8");
    const body: RequestBody = raw ? JSON.parse(raw) : {};
    const resource = String(body?.resource || "").trim().slice(0, 100);
    const contact = String(body?.contact || "").trim().slice(0, 80);
    const note = String(body?.note || "").trim().slice(0, 300);
    if (!resource || !contact) {
      return { code: -1, message: "资源名和联系方式都要填", data: null };
    }
    const ip = getRequestIP(event, { xForwardedFor: true }) || "unknown";
    const now = Date.now();
    const recent = (hits.get(ip) || []).filter((t) => now - t < 3600_000);
    if (recent.length >= 5) {
      return { code: -1, message: "提交太频繁了，请稍后再试", data: null };
    }
    recent.push(now);
    hits.set(ip, recent);

    const dir = join(process.cwd(), "data");
    await mkdir(dir, { recursive: true });
    const line = JSON.stringify({ ts: new Date().toISOString(), resource, contact, note, ip }) + "\n";
    await appendFile(join(dir, "resource-requests.jsonl"), line, "utf8");
    return { code: 0, message: "success", data: null };
  } catch (error) {
    console.error("[POST /api/resource-request] failed");
    return { code: -1, message: "提交失败，请稍后再试", data: null };
  }
});
