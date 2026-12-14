/**
 * 自有索引插件单元测试
 *
 * 覆盖：关键词打分、阈值过滤、平台推断、空索引与关闭开关。
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { OwnIndexPlugin, inferPlatform, scoreItem } from "../../server/core/plugins/ownindex";
import { OWN_INDEX } from "../../server/core/plugins/ownindex.data";

const sample = {
  title: "线性代数 同济第六版 教材 PDF + 课后习题答案",
  url: "https://pan.quark.cn/s/abc123",
  password: "8k2d",
  platform: "quark",
  note: "PDF 教材 + 手写详解",
  size: "128MB",
  datetime: "2026-12-01T10:00:00.000Z",
  tags: ["线代", "同济", "教材", "习题答案"],
};

describe("inferPlatform", () => {
  it("应识别主流网盘域名", () => {
    expect(inferPlatform("https://pan.quark.cn/s/x")).toBe("quark");
    expect(inferPlatform("https://pan.baidu.com/s/1x")).toBe("baidu");
    expect(inferPlatform("https://www.alipan.com/s/x")).toBe("aliyun");
    expect(inferPlatform("https://www.aliyundrive.com/s/x")).toBe("aliyun");
    expect(inferPlatform("https://drive.uc.cn/s/x")).toBe("uc");
    expect(inferPlatform("https://cloud.189.cn/t/x")).toBe("tianyi");
    expect(inferPlatform("https://115.com/s/x")).toBe("115");
    expect(inferPlatform("https://www.123pan.com/s/x")).toBe("123");
  });

  it("未知域名应回落到 others", () => {
    expect(inferPlatform("https://example.com/file")).toBe("others");
    expect(inferPlatform("")).toBe("others");
  });
});

describe("scoreItem", () => {
  it("标题完整命中的得分应最高", () => {
    const exact = scoreItem(sample, "线性代数");
    const tagOnly = scoreItem(sample, "线代");
    expect(exact).toBeGreaterThan(tagOnly);
    expect(exact).toBeGreaterThanOrEqual(100);
  });

  it("只命中标签也应超过阈值", () => {
    expect(scoreItem(sample, "同济")).toBeGreaterThanOrEqual(55);
  });

  it("无关关键词应低于阈值", () => {
    expect(scoreItem(sample, "英语四级")).toBeLessThan(55);
    expect(scoreItem(sample, "视频剪辑")).toBeLessThan(55);
  });

  it("多词查询应累加得分", () => {
    const one = scoreItem(sample, "教材");
    const two = scoreItem(sample, "教材 习题");
    expect(two).toBeGreaterThan(one);
  });

  it("空关键词得 0 分", () => {
    expect(scoreItem(sample, "")).toBe(0);
    expect(scoreItem(sample, "   ")).toBe(0);
  });

  it("标点与空格不应影响命中", () => {
    expect(scoreItem(sample, "线性 代数")).toBeGreaterThanOrEqual(55);
    expect(scoreItem(sample, "线性代数！")).toBeGreaterThanOrEqual(55);
  });
});

describe("OwnIndexPlugin", () => {
  const plugin = new OwnIndexPlugin();

  it("名称与优先级应为 ownindex / 0（排最前）", () => {
    expect(plugin.name()).toBe("ownindex");
    expect(plugin.priority()).toBe(0);
  });

  it("空关键词应返回空数组", async () => {
    expect(await plugin.search("")).toEqual([]);
    expect(await plugin.search("  ")).toEqual([]);
  });

  it("命中时应返回带链接的结果", async () => {
    if (OWN_INDEX.length === 0) return; // 未生成索引时跳过
    const first = OWN_INDEX[0]!;
    const kw = first.tags?.[0] || first.title.slice(0, 4);
    const res = await plugin.search(kw);
    expect(res.length).toBeGreaterThan(0);
    const hit = res.find((r) => r.links[0]?.url === first.url);
    expect(hit).toBeTruthy();
    expect(hit!.links[0]!.type).toBe(first.platform || inferPlatform(first.url));
    expect(hit!.title).toBe(first.title);
    expect(hit!.source).toBe("ownindex");
  });

  it("无关关键词应返回空数组", async () => {
    const res = await plugin.search("zzzz_完全不可能命中的词_9527");
    expect(res).toEqual([]);
  });

  it("PANHUB_OWN_INDEX=off 时应关闭", async () => {
    const old = process.env.PANHUB_OWN_INDEX;
    process.env.PANHUB_OWN_INDEX = "off";
    const res = await plugin.search("线性代数");
    expect(res).toEqual([]);
    if (old === undefined) delete process.env.PANHUB_OWN_INDEX;
    else process.env.PANHUB_OWN_INDEX = old;
  });
});

describe("插件注册", () => {
  it("应已注册到全局插件表，且搜索结果结构可被合并层消费", async () => {
    const { getRegisteredPlugins } = await import("../../server/core/plugins/manager");
    const names = getRegisteredPlugins().map((p) => p.name());
    expect(names).toContain("ownindex");

    const plugin = new OwnIndexPlugin();
    if (OWN_INDEX.length === 0) return;
    // 注册测试关注返回结构，使用当前索引中存在的词。
    const first = OWN_INDEX[0]!;
    const res = await plugin.search(first.tags?.[0] || first.title.slice(0, 4));
    expect(res.length).toBeGreaterThan(0);
    for (const r of res) {
      // merge 层依赖这几个字段：title 用于展示、links[] 用于分组、datetime 用于排序
      expect(typeof r.title).toBe("string");
      expect(r.title.length).toBeGreaterThan(0);
      expect(Array.isArray(r.links)).toBe(true);
      expect(r.links.length).toBeGreaterThan(0);
      expect(typeof r.links[0]!.type).toBe("string");
      expect(r.links[0]!.type).not.toBe("");
      expect(/^https?:\/\//.test(r.links[0]!.url)).toBe(true);
      expect(typeof r.datetime).toBe("string");
    }
  });
});
