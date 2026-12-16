/**
 * 小云搜索（yunso）插件解析单测
 * 用线上真实返回的 HTML 结构片段验证选择器（sr-link 在父级 u 上）
 */
import { describe, it, expect } from "vitest";
import { parseYunsoHtml } from "../../server/core/plugins/yunso";

const HTML = `
<div class="layui-card sr-card" id="card-1">
  <div class="sr-title">
    <u class="sr-link"><a url="https://pan.quark.cn/s/48ebd6bba678" pa="">🎁 付费课大礼包</a></u>
  </div>
  <div><i class="layui-icon-time sr-time"></i> 2026-12-15 03:47:07</div>
  <img class="sr-type" src="/assets/xyso/20500.webp">
</div>
<div class="layui-card sr-card" id="card-2">
  <div class="sr-title">
    <u class="sr-link"><a url="https://pan.baidu.com/s/abc123" pa="a1b2">Python 教程</a></u>
  </div>
  <div><i class="layui-icon-time sr-time"></i> 2026-12-14 10:00:00</div>
</div>
<div class="layui-card sr-card" id="card-3">
  <div class="sr-title"><u class="sr-link"><a url="https://pan.quark.cn/s/48ebd6bba678">重复链接</a></u></div>
</div>
`;

describe("yunso 插件解析", () => {
  const items = parseYunsoHtml(HTML);

  it("解析出 2 条（重复的链接被去重）", () => {
    expect(items).toHaveLength(2);
  });

  it("正确识别夸克网盘与标题", () => {
    expect(items[0].title).toBe("🎁 付费课大礼包");
    expect(items[0].links[0].type).toBe("quark");
    expect(items[0].links[0].url).toBe("https://pan.quark.cn/s/48ebd6bba678");
  });

  it("正确读取提取码", () => {
    expect(items[1].links[0].type).toBe("baidu");
    expect(items[1].links[0].password).toBe("a1b2");
  });

  it("解析发布时间", () => {
    expect(items[0].datetime).toBe("2026-12-15 03:47:07");
  });

  it("空片段返回空数组", () => {
    expect(parseYunsoHtml("")).toEqual([]);
  });
});
