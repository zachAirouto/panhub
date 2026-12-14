import { createHash } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { coursesFile } from "./adminCourses";

/**
 * 后台图片上传的存储层
 *
 * - 文件落在 data/uploads/（和 courses.json 同目录，容器里是挂载卷，重启不丢）
 * - 用内容 sha1 前 16 位当文件名：同一张图重复上传不会产生副本，且可以长期强缓存
 * - 只认图片，用文件头 magic number 判断真实类型，不信客户端给的 mime 和后缀
 */

/** 单张图上限 5MB，够 3:4 竖版封面用 */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const IMAGE_EXT = ["jpg", "png", "webp", "gif", "avif", "bmp"] as const;
type ImageExt = (typeof IMAGE_EXT)[number];

const EXT_MIME: Record<ImageExt, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
  bmp: "image/bmp",
};

export function uploadsDir(): string {
  const custom = String(process.env.PANHUB_UPLOADS_DIR || "").trim();
  if (custom) return custom;
  return join(dirname(coursesFile()), "uploads");
}

/** 按文件头判真实类型，认不出就返回 null（拒绝） */
export function sniffImageExt(buf: Buffer): ImageExt | null {
  if (!buf || buf.length < 16) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "png";
  }
  // GIF: GIF8
  if (buf.toString("ascii", 0, 4) === "GIF8") return "gif";
  // WEBP: RIFF....WEBP
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
    return "webp";
  }
  // AVIF / HEIF: ftyp 后在 4 字节内出现 avif / heic
  if (buf.toString("ascii", 4, 8) === "ftyp") {
    const brand = buf.toString("ascii", 8, 12);
    if (brand === "avif" || brand === "avis") return "avif";
  }
  // BMP: BM
  if (buf[0] === 0x42 && buf[1] === 0x4d) return "bmp";

  return null;
}

export function mimeOfExt(ext: string): string {
  return EXT_MIME[ext as ImageExt] || "application/octet-stream";
}

export interface SavedUpload {
  /** 文件名，如 8f3a1c....jpg */
  name: string;
  /** 可直接存进 coverUrl 的相对路径，如 /uploads/8f3a1c....jpg */
  path: string;
  /** 长度（字节） */
  size: number;
  /** 扩展名（不带点） */
  ext: ImageExt;
}

/**
 * 保存一张图。返回 null 表示不是合法图片。
 * 已存在的同名文件直接复用，不重复写盘。
 */
export async function saveUpload(buf: Buffer): Promise<SavedUpload | null> {
  if (!buf || buf.length === 0) return null;
  if (buf.length > MAX_UPLOAD_BYTES) return null;

  const ext = sniffImageExt(buf);
  if (!ext) return null;

  const hash = createHash("sha1").update(buf).digest("hex").slice(0, 16);
  const name = `${hash}.${ext}`;
  const dir = uploadsDir();
  await mkdir(dir, { recursive: true });

  const full = join(dir, name);
  let exists = true;
  try {
    await stat(full);
  } catch {
    exists = false;
  }
  if (!exists) await writeFile(full, buf);

  return { name, path: `/uploads/${name}`, size: buf.length, ext };
}

/** 文件名白名单：内容哈希 + 已知扩展名，杜绝 ../ 之类的路径穿越 */
export function isSafeUploadName(name: string): boolean {
  return /^[a-f0-9]{8,40}\.(jpg|png|webp|gif|avif|bmp)$/.test(String(name || ""));
}

/** 读取上传目录里的文件，不存在返回 null */
export async function readUpload(name: string): Promise<Buffer | null> {
  if (!isSafeUploadName(name)) return null;
  try {
    const buf = await readFile(join(uploadsDir(), name));
    return buf.length ? buf : null;
  } catch {
    return null;
  }
}

/** 从文件名取 mime */
export function mimeOfUpload(name: string): string {
  const ext = String(name || "").split(".").pop()?.toLowerCase() || "";
  return mimeOfExt(ext);
}
