/**
 * 小程序合规过滤层
 *
 * 背景：平台通知「存在侵犯他人合法权益的行为」（《微信小程序平台运营规范》5.23）。
 * 高风险主要是：盗版影视/音乐、成人擦边写真、付费资源倒卖、破解工具、他人商标 IP。
 *
 * 设计原则：
 *  - 一处定义、三处调用：内置基线、远程同步入库、搜索结果展示。
 *  - 宁可误杀，不可放过：命中即不展示，避免复审再次被判违规。
 *  - 只做「不展示」，不删除网站原始数据（网站侧不受影响）。
 */

/** 明确侵权/违规关键词：命中即视为不可展示 */
const VIOLATION_PATTERN =
  /写真|擦边|洗头|超模|房中术|房中|坏男孩|强肾|固肾|壮腰|延时|持久|彭祖|男士个人|男士训练|男人终极|高段位男士|蠢沫沫|坂坂白|封疆疆|可甜资源|情感咨询|私域|切片爆单|诉讼|金瓶梅|林正英|权利的游戏|权力的游戏|瑞克和莫蒂|指环王|冰雪奇缘|哈利波特|米奇妙妙屋|芝麻街|布鲁伊|佩格和小猫|Dave and Ava|迪士尼|西游记 Journey|各大平台付费视频|付费购买|付费视频|25年付费|周杰伦|五月天|刀郎|网易云|FLAC|Hi-Res|无损音乐|车载U盘|歌曲|歌单|音乐|专辑|音质|finalshell|一键转卖|破解|盗版|未删减|磁力|种子|torrent|bt下载|在线看片|成人|1080P|4K|蓝光|纪录片|短剧|漫剧|video_\d{8}|__UNI__/i;

/** 他人商标 / 知名 IP（版权与商标投诉高发） */
const THIRD_PARTY_IP =
  /漫威|复仇者|复联|disney|pixar|marvel|dc漫画|netflix|hbo|迪士尼|环球影业|华纳|索尼影业|任天堂|王者荣耀|和平精英|原神|奥特曼|皮卡丘|海绵宝宝|芝麻街|米奇妙妙屋|布鲁伊|佩格|哈利波特|冰雪奇缘|指环王|权利的游戏|权力的游戏|瑞克和莫蒂|林正英|西游记|小猪佩奇|汪汪队|海底小纵队|超级飞侠/i;

/** 软件安装包/视频封装文件（审核视为垃圾/疑似侵权）；PDF 学习资料不在其列 */
const JUNK_FILE = /\.apk|\.xapk|\.zip|\.rar|\.mp4$/i;

/**
 * 判断一条资源标题/备注是否违规，不可在小程序展示。
 * 传 note/title 均可；同时匹配标签之外的纯文本。
 */
export function isViolatingText(text: unknown): boolean {
  const value = String(text ?? "").trim();
  if (!value) return false;
  if (VIOLATION_PATTERN.test(value)) return true;
  if (THIRD_PARTY_IP.test(value)) return true;
  if (JUNK_FILE.test(value)) return true;
  return false;
}

/** 过滤违规资源数组（保留入口类型，供各处复用） */
export function filterViolations<T extends { note?: string; title?: string }>(items: T[]): T[] {
  if (!Array.isArray(items)) return [];
  return items.filter((item) => {
    if (!item) return false;
    return !isViolatingText(item.note) && !isViolatingText(item.title);
  });
}
