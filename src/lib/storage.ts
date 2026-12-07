import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

const ALLOWED_IMAGE_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/svg+xml",
]);

const ALLOWED_DOC_MIME = new Set([
  "application/pdf",
  "application/zip",
  "application/x-hwp",
  "application/vnd.hancom.hwp",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain",
  "text/csv",
]);

const MAX_BYTES = 5 * 1024 * 1024; // 5MB

export async function saveUploadedFile(
  file: File,
  kind: "image" | "attachment" = "image"
): Promise<{ url: string; fileName: string; size: number }> {
  if (file.size > MAX_BYTES) {
    throw new Error("파일 크기는 5MB 이하만 업로드할 수 있습니다.");
  }

  const allowed =
    kind === "image"
      ? ALLOWED_IMAGE_MIME
      : new Set([...ALLOWED_IMAGE_MIME, ...ALLOWED_DOC_MIME]);

  const ext = path.extname(file.name || "").toLowerCase().replace(/[^.a-z0-9]/g, "");
  const safeExt = ext || (file.type === "image/png" ? ".png" : file.type === "image/webp" ? ".webp" : ".jpg");

  if (file.type && !allowed.has(file.type) && !/\.(png|jpe?g|webp|gif|pdf|hwp|hwpx|docx|xlsx|pptx|zip|csv|txt)$/i.test(safeExt)) {
    throw new Error(`허용되지 않는 파일 형식입니다 (${file.type || safeExt}).`);
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // On Vercel serverless, public/ is read-only; return data URI directly for seamless preview/CMS use
  if (process.env.VERCEL === "1") {
    const mime = file.type || (safeExt === ".png" ? "image/png" : "application/octet-stream");
    const base64 = buffer.toString("base64");
    return {
      url: `data:${mime};base64,${base64}`,
      fileName: file.name || `upload${safeExt}`,
      size: file.size,
    };
  }

  const ym = new Date().toISOString().slice(0, 7).replace("-", "");
  const dir = path.join(process.cwd(), "public", "uploads", ym);
  await fs.mkdir(dir, { recursive: true });

  const id = crypto.randomUUID().slice(0, 12);
  const storedName = `${id}${safeExt}`;
  const fullPath = path.join(dir, storedName);
  await fs.writeFile(fullPath, buffer);

  return {
    url: `/uploads/${ym}/${storedName}`,
    fileName: file.name || storedName,
    size: file.size,
  };
}
