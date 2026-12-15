# -*- coding: utf-8 -*-
"""把本批百度链接同步进「我的资源」清单，让小程序搜索时优先命中（置顶为"精选资源"分组）。

清单结构：{ version, updatedAt, items:[{title,url,platform,tags}] }
按 URL 去重：已有链接不重复添加，新链接追加。
"""
import json, os, re, time

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BATCH_JSON = os.path.join(ROOT, 'deploy', 'ingest', 'courses-baidu-batch.json')
MYRES = os.path.join(ROOT, 'data', 'my-resources.json')

def main():
    batch = json.load(open(BATCH_JSON, encoding='utf-8'))
    entries = batch['new'] + batch['update']
    data = json.load(open(MYRES, encoding='utf-8'))
    items = data.get('items', [])

    def norm_url(u):
        return re.sub(r'\?pwd=.*$', '', u or '').strip()

    seen = {norm_url(x.get('url','')) for x in items}
    added = 0
    for e in entries:
        u = e['netdiskUrl']
        if norm_url(u) in seen:
            continue
        items.append({
            "title": e['title'],
            "url": u,
            "platform": "baidu",
            "tags": [e['category']] + (e.get('tags') or [])[:2],
        })
        seen.add(norm_url(u))
        added += 1

    data['items'] = items
    data['version'] = int(data.get('version', 0)) + 1
    data['updatedAt'] = int(time.time() * 1000)
    json.dump(data, open(MYRES, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)

    print("新增 %d 条到我的资源清单，总计 %d 条，version=%d" % (added, len(items), data['version']))

if __name__ == '__main__':
    main()
