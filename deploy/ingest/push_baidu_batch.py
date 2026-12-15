# -*- coding: utf-8 -*-
"""把 courses-baidu-batch.json 推到线上后台（走 /api/admin/courses，自动镜像备用站）"""
import json, os, sys, time, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BASE = os.environ.get("PANHUB_BASE", "https://mctd.online/api")
TOKEN = os.environ.get("PANHUB_TOKEN", "5i-admin-2026")
SRC = os.path.join(ROOT, "deploy", "ingest", "courses-baidu-batch.json")

def call(path, payload=None):
    data = json.dumps(payload, ensure_ascii=False).encode('utf-8') if payload is not None else None
    req = urllib.request.Request(BASE + path, data=data, method='POST' if data else 'GET')
    req.add_header('x-admin-token', TOKEN)
    req.add_header('Content-Type', 'application/json; charset=utf-8')
    req.add_header('User-Agent', 'panhub-baidu-ingest/1.0')
    try:
        with urllib.request.urlopen(req, timeout=45) as r:
            return json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        return {"code": e.code, "message": e.read().decode()[:200]}

def main():
    payload = json.load(open(SRC, encoding='utf-8'))
    new = payload['new']; update = payload['update']
    print("待写入：新增 %d，更新 %d" % (len(new), len(update)))

    ok = fail = 0
    for it in new + update:
        res = call('/admin/courses', {'action': 'upsert', 'item': it})
        tag = '新' if it in new else '更'
        if res.get('code') == 0:
            ok += 1
            print("  %s %s" % (tag, it['title']))
        else:
            fail += 1
            print("  ✗ %s -> %s" % (it['title'], str(res)[:160]))
        time.sleep(0.12)
    print("\n完成：成功 %d，失败 %d" % (ok, fail))

if __name__ == '__main__':
    main()
