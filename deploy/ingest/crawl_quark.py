# -*- coding: utf-8 -*-
"""抓取夸克分享链接的根目录（必要时下一层），产出 deploy/ingest/share-crawl.json"""
import json, os, re, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "deploy", "ingest", "share-crawl.json")

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")

LINKS = [
    ("8个网络创业赚钱项目【视频教程】(1)", "269b0044a04f"),
    ("99套小吃配方+创业落地指南", "76e3bc1b1fb3"),
    ("2024-08-03-小璇-0基础做小红书电商（小红书无货源）", "cef877260793"),
    ("2026闲鱼无货源超详细保姆级教程", "2dd60f62097a"),
    ("女装切片爆单实操教学，从零跑通爆单全流程", "bc58d4aeb985"),
    ("AI绘画虚拟模特图0到精通", "20f0882b7e24"),
    ("AI漫剧制作全流程，剧本分镜+AI生成+剪辑发布+模板化量产", "7011064ac8ce"),
    ("AI外贸宝典，帮大家能简单快速更容易理解去学好AI结合外贸的应用", "50c96f617350"),
    ("Codex私域商用超级站Ai开发变现课，7天带你从零基础到能自己动手做出能收钱、能运营、能沉淀客户的私域超级站", "31a71a2dea67"),
    ("餐饮店降维打击课（味觉、爆品、品牌、营销、赚钱）17节", "62adcd04bb5f"),
    ("抖店0-1实操落地全方案，从0开始实操运营，可复制可落地的方法论", "c898f1effdbb"),
    ("抖音图文带货16.0【4月新课】基础+精英课，新增原创实拍、视频混剪、选品实操，各细分赛道实操", "b67e9cfbb539"),
    ("男性私域项目每单29.9，零基础也能快速上手", "7f4405675696"),
    ("派妈流量变现私教课，小红书赛道IP 商业 店铺", "24979c7f6006"),
    ("全域多平台引流私域打法获客", "70e3551203d8"),
    ("视频号每天1小时，收入500+，Ai扩图卖毛笔小白也能月入过W", "ac62a660cb35"),
    ("外贸 交流话术+ 商务书写（56节视频）", "9e4652ff84d9"),
    ("闲鱼小众玩法，情感咨询赛道完整拆解", "891a095012e8"),
    ("【AI】短剧漫剧2026资料大全", "967a72e98fba"),
    ("091734_陈丫丫 - 小吃创业培训", "0d9ef5c1ba94"),
    ("100249_新手小白日引流200+创业粉,通过卖项目月入3W+", "7941e7191eed"),
    ("AI短视频带货与同城爆单指南，一人一公司轻创业模式", "f3e959391a7c"),
    ("【网赚项目】抖音引流创业粉推广AI工具，从0拆解完整流程", "f649381ce3f7"),
    ("732-陆明明·AI超级个体训练营2.0", "66e5ccbdf0b3"),
    ("WorkBuddy职场提效应用实战（全套50节完整版） 工具+方法+案例 高效工作 轻松进阶", "80d4fb29f9be"),
    ("各大平台付费视频", "eefa3680545e"),
    ("韩国超模合集170个写Zhen拍摄vlog", "cdbdd1784c0e"),
    ("经济学原理漫画全7册(2)", "cb723354e4ef"),
    ("小学到初中 1-9 年级的各科教辅资料包(1)", "83c20efc9928"),
    ("【电工基础自学入门 全套教程】", "7488fd720c55"),
    ("《男人终极王炸训练-彭祖强肾健体》(3)", "abb754ffe835"),
    ("林正英电影58部合集 1080P蓝光珍藏版 国粤音轨 内封简繁字幕", "2821795ae17e"),
    ("《高段位男士思维》", "c6dd9ec53cfa"),
    ("4049-待续-小红书超级个体进化论", "3c3a214f02e6"),
    ("无限可能：从脑力觉醒到终身学习([美]吉姆·奎克)", "0a9839b745cc"),
    ("即梦AI视频制作课", "b9aeba0a9ff5"),
    ("Codex跨境电商入门课，用AI提升跨境内容产出效率", "a7cd71f91ac1"),
]


def http_json(url, payload=None):
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(url, data=data, headers={
        "Content-Type": "application/json",
        "User-Agent": UA,
        "Referer": "https://pan.quark.cn/",
        "Origin": "https://pan.quark.cn",
    })
    with urllib.request.urlopen(req, timeout=25) as r:
        return json.loads(r.read().decode("utf-8"))


def list_dir(pwd_id, stoken, pdir_fid="0", size=60):
    q = urllib.parse.urlencode({
        "pr": "ucpro", "fr": "pc", "pwd_id": pwd_id, "stoken": stoken,
        "pdir_fid": pdir_fid, "force": 0, "_page": 1, "_size": size,
        "_fetch_banner": 1, "_fetch_share": 1, "_fetch_total": 1,
        "_sort": "file_type:asc,updated_at:desc",
    })
    d = http_json("https://drive-pc.quark.cn/1/clouddrive/share/sharepage/detail?" + q)
    return d.get("data") or {}


def crawl(item):
    name, pid = item
    rec = {"title": name, "pwdId": pid, "url": "https://pan.quark.cn/s/" + pid,
           "ok": False, "entries": [], "error": ""}
    for attempt in range(3):
        try:
            t = http_json(
                "https://drive-pc.quark.cn/1/clouddrive/share/sharepage/token?pr=ucpro&fr=pc",
                {"pwd_id": pid, "passcode": ""})
            stoken = ((t.get("data") or {}).get("stoken") or "")
            if not stoken:
                rec["error"] = "no stoken: " + json.dumps(t, ensure_ascii=False)[:160]
                time.sleep(1.2)
                continue

            root = list_dir(pid, stoken)
            entries = []
            for f in root.get("list") or []:
                entries.append({
                    "name": f.get("file_name"),
                    "dir": bool(f.get("dir")),
                    "size": f.get("size") or 0,
                    "count": f.get("include_items") or 0,
                })
            rec["total"] = root.get("metadata", {}).get("_total") if isinstance(root.get("metadata"), dict) else len(entries)

            # 只有一个文件夹时，下一层拿真实内容清单
            if len(entries) == 1 and entries[0]["dir"]:
                fid = None
                for f in root.get("list") or []:
                    fid = f.get("fid")
                sub = list_dir(pid, stoken, pdir_fid=fid or "0")
                sub_entries = []
                for f in sub.get("list") or []:
                    sub_entries.append({
                        "name": f.get("file_name"),
                        "dir": bool(f.get("dir")),
                        "size": f.get("size") or 0,
                        "count": f.get("include_items") or 0,
                    })
                # 若第二层还是单目录，就展开第三层
                if len(sub_entries) == 1 and sub_entries[0]["dir"]:
                    for f in sub.get("list") or []:
                        fid2 = f.get("fid")
                    sub2 = list_dir(pid, stoken, pdir_fid=fid2 or "0")
                    sub_entries = [{
                        "name": f.get("file_name"),
                        "dir": bool(f.get("dir")),
                        "size": f.get("size") or 0,
                        "count": f.get("include_items") or 0,
                    } for f in (sub2.get("list") or [])]
                rec["entries"] = entries + sub_entries
            else:
                rec["entries"] = entries

            rec["ok"] = True
            rec["error"] = ""
            break
        except Exception as ex:
            rec["error"] = "%s: %s" % (type(ex).__name__, ex)
            time.sleep(1.5)
    print(("OK  " if rec["ok"] else "FAIL") + " %-46s %d 条" % (rec["title"][:46], len(rec["entries"])))
    return rec


def main():
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(crawl, LINKS))
    json.dump(results, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    ok = sum(1 for r in results if r["ok"])
    print("\n完成 %d/%d，写入 %s" % (ok, len(results), OUT))


if __name__ == "__main__":
    main()
