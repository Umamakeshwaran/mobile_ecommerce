import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { ApiError } from "./api";

export const uploadDir = () => path.resolve(/* turbopackIgnore: true */ process.env.UPLOAD_DIR || ".data/uploads");

const PRESETS = {
  product: { size: 1600, format: "webp" },
  frame: { size: 1000, format: "webp" },
  banner: { size: 2000, format: "webp" },
  logo: { size: 640, format: "png" },
  favicon: { size: 128, format: "png" },
} as const;
export type UploadPurpose = keyof typeof PRESETS | "model";
export const isPurpose = (v: unknown): v is UploadPurpose => v === "model" || (typeof v === "string" && v in PRESETS);

const MB = 1024 * 1024;

/** Validates, re-encodes and stores an upload. Re-encoding strips metadata and any script inside an SVG. */
export async function storeUpload(file: File, purpose: UploadPurpose): Promise<string> {
  const limit = purpose === "model" ? 25 : 10;
  if (file.size > limit * MB) throw new ApiError(413, `${file.name} is larger than ${limit} MB.`);
  const input = Buffer.from(await file.arrayBuffer());

  if (purpose === "model") {
    if (input.subarray(0, 4).toString("latin1") !== "glTF") throw new ApiError(400, `${file.name} is not a GLB 3D model.`);
    return put(`models/${randomUUID()}.glb`, input, "model/gltf-binary");
  }

  const { size, format } = PRESETS[purpose];
  let output: Buffer;
  try {
    const image = sharp(input, { limitInputPixels: 60_000_000 }).rotate();
    const resized = purpose === "favicon"
      ? image.resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      : image.resize(size, size, { fit: "inside", withoutEnlargement: true });
    output = await (format === "png" ? resized.png() : resized.webp({ quality: 84 })).toBuffer();
  } catch {
    throw new ApiError(400, `${file.name} could not be read as an image. Use JPG, PNG, WebP or SVG.`);
  }
  return put(`${purpose}/${randomUUID()}.${format}`, output, `image/${format}`);
}

async function put(key: string, body: Buffer, contentType: string): Promise<string> {
  if (process.env.STORAGE_DRIVER === "s3") {
    const { PutObjectCommand, S3Client } = await import("@aws-sdk/client-s3");
    const client = new S3Client({
      region: process.env.S3_REGION || "auto",
      endpoint: process.env.S3_ENDPOINT || undefined,
      forcePathStyle: Boolean(process.env.S3_ENDPOINT),
      credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID!, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY! },
    });
    await client.send(new PutObjectCommand({
      Bucket: process.env.S3_BUCKET, Key: key, Body: body, ContentType: contentType, CacheControl: "public, max-age=31536000, immutable",
    }));
    return `${process.env.S3_PUBLIC_URL!.replace(/\/$/, "")}/${key}`;
  }
  const target = path.join(/* turbopackIgnore: true */ uploadDir(), key);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, body);
  return `/media/${key}`;
}
