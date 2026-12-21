/**
 * 「我的资源库」单元测试
 *
 * 覆盖：内置索引完整性、关键词打分、置顶合并、清单导入解析、安全模式统计。
 */

import { describe, it, expect } from "vitest";
import {
  featuredMyResources,
  getMyResourceStats,
  mergeMyResourcesFirst,
  parseResourceText,
  scoreMyResource,
  searchMyResources,
} from "../../uniapp/utils/myResources";
import { MY_RESOURCES } from "../../uniapp/config/myResources.data";
import { isViolatingText } from "../../uniapp/utils/complianceFilter";

describe("内置资源索引", () => {
  it("链接唯一、均为有效 http 链接，且不含违规标题", () => {
    expect(MY_RESOURCES.length).toBeGreaterThan(0);
    const urls = MY_RESOURCES.map((i) => i.url);
    expect(new Set(urls).size).toBe(urls.length);
    for (const u of urls) expect(u).toMatch(/^https:\/\/pan\.quark\.cn\/s\//);
    // 合规整改：基线不得含侵权/擦边/付费资源标题
    for (const i of MY_RESOURCES) expect(isViolatingText(i.title)).toBe(false);
  });

  it("每条都有标题与分类标签", () => {
    for (const i of MY_RESOURCES) {
      expect(i.title.length).toBeGreaterThan(0);
      expect(Array.isArray(i.tags)).toBe(true);
      expect(i.tags.length).toBeGreaterThan(0);
    }
  });
});

describe("scoreMyResource", () => {
  it("整串命中标题得 130 分", () => {
    const item = MY_RESOURCES.find((i) => i.title.includes("Numberblocks 数字积木"));
    expect(item).toBeTruthy();
    expect(scoreMyResource(item!, "Numberblocks")).toBe(130);
  });

  it("完全不相关的词得 0 分", () => {
    expect(scoreMyResource(MY_RESOURCES[0], "zzzzqqqxxx")).toBe(0);
  });
});

describe("searchMyResources", () => {
  it("搜 numberblocks 能命中自有资源", () => {
    const hits = searchMyResources("numberblocks");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.some((h) => String(h.note).toLowerCase().includes("numberblocks"))).toBe(true);
    expect(hits[0].source).toBe("精选资源");
  });

  it("空关键词返回空数组", () => {
    expect(searchMyResources("")).toEqual([]);
    expect(searchMyResources("   ")).toEqual([]);
  });
});

describe("mergeMyResourcesFirst", () => {
  const merged = {
    quark: [{ url: "https://pan.quark.cn/s/remote1", note: "远端结果" }],
    baidu: [{ url: "https://pan.baidu.com/s/remote2", note: "远端结果2" }],
  };

  it("命中时把 mine 放到第一个且保留原有分组", () => {
    const out = mergeMyResourcesFirst(merged, "numberblocks");
    expect(Object.keys(out)[0]).toBe("mine");
    expect(out.quark).toEqual(merged.quark);
    expect(out.baidu).toEqual(merged.baidu);
    expect(out.mine.length).toBeGreaterThan(0);
  });

  it("不修改传入的原始对象", () => {
    const copy = JSON.parse(JSON.stringify(merged));
    mergeMyResourcesFirst(merged, "numberblocks");
    expect(merged).toEqual(copy);
    expect("mine" in merged).toBe(false);
  });

  it("无命中时仍返回所有原有分组", () => {
    const out = mergeMyResourcesFirst(merged, "zzzzqqqxxx");
    expect(out.quark).toEqual(merged.quark);
    expect(out.baidu).toEqual(merged.baidu);
    expect("mine" in out).toBe(false);
  });

  it("合规过滤：第三方分组里的违规标题被剔除，正常条目保留", () => {
    const withViolation = {
      quark: [
        { url: "https://pan.quark.cn/s/ok", note: "高中数学讲义" },
        { url: "https://pan.quark.cn/s/bad", note: "林正英电影58部合集 1080P" },
        { url: "https://pan.quark.cn/s/bad2", note: "周杰伦歌曲 FLAC 无损" },
      ],
    };
    const out = mergeMyResourcesFirst(withViolation, "zzzzqqqxxx");
    expect(out.quark.length).toBe(1);
    expect(out.quark[0].note).toBe("高中数学讲义");
  });
});

describe("parseResourceText", () => {
  it("解析「标题 + 链接」多行并按链接去重", () => {
    const text = [
      "资源A\thttps://pan.quark.cn/s/aaaaaaaaaaaa",
      "资源B https://pan.quark.cn/s/bbbbbbbbbbbb",
      "资源A重复\thttps://pan.quark.cn/s/aaaaaaaaaaaa",
      "这一行没有链接",
    ].join("\n");
    const items = parseResourceText(text);
    expect(items.length).toBe(2);
    expect(items[0].title).toBe("资源A");
    expect(items[0].platform).toBe("quark");
    expect(items[1].title).toBe("资源B");
  });

  it("正文与第一条资源连在同一行时取最后一个分句", () => {
    const text =
      "现在应该是资源搜的变少了，接口应该是没问题的，把视频解析写成这个样子啊，把目前的工具去掉 做成这个月样子。做一个 入口 ，这是我直接网盘的信息，全科启蒙英语数学逻辑\thttps://pan.quark.cn/s/cccccccccccc";
    const items = parseResourceText(text);
    expect(items[0].title).toBe("全科启蒙英语数学逻辑");
  });

  it("链接尾部中文标点不会混进 URL", () => {
    const items = parseResourceText("某资源\thttps://pan.quark.cn/s/dddddddddddd，");
    expect(items[0].url).toBe("https://pan.quark.cn/s/dddddddddddd");
  });
});

describe("合规过滤与统计", () => {
  it("统计自洽：内置条数动态读取，展示数不超过总数", () => {
    const s = getMyResourceStats();
    expect(s.builtin).toBe(MY_RESOURCES.length);
    expect(s.total).toBeGreaterThanOrEqual(s.builtin);
    expect(s.displayable).toBeLessThanOrEqual(s.total);
    expect(s.hidden).toBe(s.total - s.displayable);
  });

  it("合规过滤词库命中侵权/擦边/付费资源/IP", () => {
    expect(isViolatingText("林正英电影58部合集 1080P")).toBe(true);
    expect(isViolatingText("周杰伦生涯所有歌曲 FLAC")).toBe(true);
    expect(isViolatingText("韩国超模写真合集")).toBe(true);
    expect(isViolatingText("各大平台付费视频")).toBe(true);
    expect(isViolatingText("复仇者联盟5 复联五")).toBe(true);
    expect(isViolatingText("finalshell.rar")).toBe(true);
    expect(isViolatingText("高中数学必修一讲义")).toBe(false);
    expect(isViolatingText("英语启蒙儿歌合集")).toBe(false);
  });

  it("精选资源返回指定条数且都带链接、均为合规标题", () => {
    const list = featuredMyResources(3);
    expect(list.length).toBe(3);
    for (const i of list) {
      expect(i.url).toMatch(/^https?:\/\//);
      expect(isViolatingText(i.note)).toBe(false);
    }
  });
});
