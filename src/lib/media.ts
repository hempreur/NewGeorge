import "server-only";
import sharp from "sharp";
import { db, schema } from "@/db";

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPTED = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"]);

/**
 * Valide, nettoie (métadonnées EXIF supprimées), redimensionne et compresse
 * une image en WebP avant de la stocker. Les SVG sont refusés (risque XSS).
 */
export async function saveUpload(file: File, opts: { alt?: string; maxWidth?: number } = {}): Promise<string> {
  if (!(file instanceof File) || file.size === 0) throw new Error("Aucun fichier reçu.");
  if (file.size > MAX_BYTES) throw new Error("Image trop lourde (10 Mo maximum).");
  if (!ACCEPTED.has(file.type)) throw new Error("Format non accepté. Utilisez JPEG, PNG, WebP ou AVIF.");
  const input = Buffer.from(await file.arrayBuffer());
  let meta;
  try {
    meta = await sharp(input).metadata();
  } catch {
    throw new Error("Le fichier n'est pas une image valide.");
  }
  if (!meta.format || !["jpeg", "png", "webp", "avif", "gif", "heif"].includes(meta.format))
    throw new Error("Le fichier n'est pas une image valide.");
  const out = await sharp(input, { limitInputPixels: 50_000_000 })
    .rotate()
    .resize({ width: opts.maxWidth ?? 2000, withoutEnlargement: true })
    .webp({ quality: 80, alphaQuality: 90 })
    .toBuffer({ resolveWithObject: true });
  const [row] = await db
    .insert(schema.media)
    .values({
      mime: "image/webp",
      data: out.data,
      width: out.info.width,
      height: out.info.height,
      sizeBytes: out.data.length,
      alt: (opts.alt ?? "").slice(0, 200),
    })
    .returning({ id: schema.media.id });
  return row!.id;
}

export function mediaUrl(id: string | null | undefined): string | null {
  return id ? `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/media/${id}` : null;
}

export async function fileFromForm(form: FormData, name: string): Promise<File | null> {
  const f = form.get(name);
  return f instanceof File && f.size > 0 ? f : null;
}
