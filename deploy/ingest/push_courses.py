# -*- coding: utf-8 -*-
"""把 deploy/ingest/courses-new.json 逐条 upsert 到线上后台（会自动镜像到备用站）"""
import json, os, sys, time, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BASE = os.environ.get("PANHUB_BASE", "https://mctd.online/api")
TOKEN = os.environ.get("PANHUB_TOKEN", "5i-admin-2026")
SRC = os.path.join(ROOT, "deploy", "ingest", "courses-new.json")


def call(path, payload=None, method=None):
    url = BASE + path
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(url, data=data, method=method or ("POST" if data else "GET"))
    req.add_header("x-admin-token", TOKEN)
    req.add_header("Content-Type", "application/json")
    req.add_header("User-Agent", "panhub-ingest/1.0")
    try:
        with urllib.request.urlopen(req, timeout=40) as r:
            return json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        return {"code": e.code, "message": e.read().decode()[:200]}


def main():
    items = json.load(open(SRC, encoding="utf-8"))
    cur = call("/admin/courses")
    if cur.get("code") != 0:
        print("读取现有数据失败:", str(cur)[:300])
        sys.exit(1)
    existing = {x["id"] for x in cur["data"]["items"]}
    print("线上现有 %d 条，待写入 %d 条" % (len(existing), len(items)))

    ok = fail = 0
    for i, it in enumerate(items, 1):
        res = call("/admin/courses", {"action": "upsert", "item": it})
        if res.get("code") == 0:
            ok += 1
            tag = "更新" if it["id"] in existing else "新增"
            print("  %2d/%d %s %s" % (i, len(items), tag, it["title"]))
        else:
            fail += 1
            print("  %2d/%d 失败 %s -> %s" % (i, len(items), it["title"], str(res)[:160]))
        time.sleep(0.15)
    print("\n完成：成功 %d，失败 %d" % (ok, fail))


if __name__ == "__main__":
    main()
