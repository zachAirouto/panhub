# -*- coding: utf-8 -*-
"""重建 deploy/tvbox/data.json：
- 接口配置（config）、直播源（live）保持原样
- 软件下载（software）整体换成用户提供的夸克网盘分享链接
"""
import json, io, os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATA = os.path.join(ROOT, "deploy", "tvbox", "data.json")

RAW = """
宝盒TV.apk|616368db6bd3
好好看TV.apk|8d16465a49d5
千寻.apk|a20774ec3258
七星电视.apk|dfa9f69e0b7c
千寻TV.apk|a37eddea188f
七星影仓.apk|fcbeb7eb1031
千寻直播[支持语音换台].apk|2c8781199299
_source.json|e71c7f357763
纯粹直播.apk|281b76cc1ccd
DongYuTvWeb.apk|f17d38ce8050
电视家.apk|846dd875e005
电视直播.apk|1d0f47aa788d
FongMi影视.apk|aac80aa9a1eb
饭太硬.apk|126a19eb54a7
酷9直播.apk|e8a1cacfbac2
宽带直播.apk|a9cf9ed1220c
mytv-android.apk|a2a946399ed5
欧617.apk|797a81800abf
OK影视.apk|02c0593ed997
TVBox q215613905.apk|69301f6b62a2
TVBox takagen99.apk|4f6da4b45357
VsTV.apk|08df001de3d6
XMBOX.apk|1aec5ec19152
电视|2f29c3599bd4
521影视|473a68abc06b
本地包|de765fd3e9a0
Box壳助手|0d691b7f4934
蜂蜜版影视|8be2185bad88
OK版影视|30a08c28b881
521影视手机版0.4.7m.apk|1f460c589776
CatBox_v20240519_0744.apk|0a86fc24e8fb
idm下载工具16.1.apk|b3bb031882ff
俊于原版_20231105-0923.apk|be7c0ff30c35
OK影视电视版_2.4.5（支持安卓4）-X5内核.apk|f0301cba5fe0
手机版_MBox_20240416.apk|62f660598e96
竖屏版_EasyBox_1.3.9.8.apk|8e2fffef98ef
竖屏版_影迷_2.5.2.apk|b22e27ebbcd1
taka版64位_20240709-2109.apk|310091dbbe3c
taka版64位_20240709-2109（海信电视专.apk|d6840cce11f8
taka版_20240709-2109.apk|c5631b59fa15
taka版_20240709-2109（海信电视专用）.apk|375c2411b048
taka版支持多仓_Jade.apk|896c7025e1cb
影视仓_5.0.36.1.apk|725a52db47e5
影视仓_5.0.36.1（海信电视专用）.apk|bd6c6c17fe8e
影视仓手吉版_2.0.39（短视频）.apk|94af2dcd6336
影视仓手机版_2.0.39（游戏厅）.apk|2f99ed6e8624
""".strip()


def build_pan_items():
    items = []
    for line in RAW.splitlines():
        line = line.strip()
        if not line:
            continue
        name, sid = line.split("|")
        url = "https://pan.quark.cn/s/" + sid
        is_file = name.lower().endswith(".apk")
        is_json = name.lower().endswith(".json")

        display = name[:-4] if is_file else name

        if is_json:
            items.append({
                "name": name,
                "url": url,
                "type": "json",
                "status": "可用",
                "note": "接口源 JSON · 夸克网盘分享",
                "category": "config",
                "repo": "夸克网盘",
                "sourceUrl": url,
            })
        elif is_file:
            items.append({
                "name": display,
                "url": url,
                "type": "apk",
                "status": "可用",
                "note": "夸克网盘 · " + name,
                "category": "software",
                "repo": "夸克网盘",
                "sourceUrl": url,
            })
        else:
            items.append({
                "name": display,
                "url": url,
                "type": "合集",
                "status": "可用",
                "note": "夸克网盘 · 多个文件合集",
                "category": "software",
                "repo": "夸克网盘",
                "sourceUrl": url,
            })
    return items


def main():
    old = json.load(io.open(DATA, encoding="utf-8"))
    config = [x for x in old if x.get("category") == "config"]
    live = [x for x in old if x.get("category") == "live"]

    pan = build_pan_items()
    pan_config = [x for x in pan if x["category"] == "config"]
    pan_software = [x for x in pan if x["category"] == "software"]

    out = config + pan_config + live + pan_software

    io.open(DATA, "w", encoding="utf-8").write(
        json.dumps(out, ensure_ascii=False, indent=2) + "\n"
    )
    print("config: %d(+%d)  live: %d  software: %d  total: %d" % (
        len(config), len(pan_config), len(live), len(pan_software), len(out)))


if __name__ == "__main__":
    main()
