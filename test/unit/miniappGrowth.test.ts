import { describe, expect, it } from "vitest";
import { featuredCourses, needsCourseAd } from "../../uniapp/utils/featuredCourses";
import { categoryShare, decodeParam, searchShare, shareableTerm } from "../../uniapp/utils/miniappFlow";
import { FALLBACK_COURSES } from "../../uniapp/config/courses.data";

describe("首页精品", () => {
  it("推荐优先，排除下架和无法领取的资料，按日轮换", () => {
    const entries = ["技能", "技能", "学习", "办公", "其他"].map((category, i) => ({
      ...FALLBACK_COURSES[0]!, id: String(i), featured: i < 4, category, status: 1, hasNetdisk: true,
    }));
    entries.unshift({ ...entries[0]!, id: "hidden", status: 0 }, { ...entries[0]!, id: "none", hasNetdisk: false });
    const a = featuredCourses(entries, new Date(2026, 11, 14));
    expect(a).toHaveLength(3);
    expect(new Set(a.map((it) => it.category))).toEqual(new Set(["技能", "学习", "办公"]));
    expect(a.every((it) => it.hasNetdisk && it.status === 1)).toBe(true);
    expect(featuredCourses(entries, new Date(2026, 11, 14, 23))).toEqual(a);
    expect(featuredCourses(entries, new Date(2026, 11, 15))).not.toEqual(a);
    expect(featuredCourses([])).toEqual([]);
  });

  it("推荐全是广告时仍提供一份可直接领取的资料", () => {
    const pool = ["技能", "学习", "办公", "免费"].map((category, i) => ({
      ...FALLBACK_COURSES[0]!, id: String(i), category, status: 1, hasNetdisk: true,
      featured: i < 3, unlockType: i < 3 ? "ad" as const : "free" as const,
    }));
    const picks = featuredCourses(pool);
    expect(picks.map((it) => it.unlockType)).toEqual(["free", "ad", "ad"]);
    expect(new Set(picks.map((it) => it.id)).size).toBe(3);
    expect(featuredCourses(pool.slice(0, 3))).toHaveLength(3);
    expect(featuredCourses(pool.slice(3))).toEqual([pool[3]]);
  });

  it("兼容旧领取类型，无强制分享", () => {
    expect(needsCourseAd("free")).toBe(false);
    expect(needsCourseAd("vip")).toBe(false);
    expect(needsCourseAd("share")).toBe(true);
    expect(needsCourseAd("ad")).toBe(true);
  });
});

describe("分享落地", () => {
  it("保留搜索词和分类中的特殊字符", () => {
    const term = "C++ & C#";
    const search = searchShare(term);
    expect(search.path).toBe("/pages/index/index?" + search.query);
    expect(decodeParam(search.query.split("kw=")[1])).toBe(term);
    const category = categoryShare("学习 & 办公");
    expect(category.path).toBe("/pages/discover/index?" + category.query);
    expect(decodeParam(category.query.split("cat=")[1])).toBe("学习 & 办公");
  });

  it.each(["", "https://example.org", "提取码 abc", "电影", "a".repeat(33)])(
    "不把 %s 加进分享卡片", (term) => {
      expect(shareableTerm(term)).toBe("");
      expect(searchShare(term)).toEqual(searchShare(""));
    }
  );
});
