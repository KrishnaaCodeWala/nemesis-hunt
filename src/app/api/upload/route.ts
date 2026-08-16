import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { getSupabase } from "@/lib/supabase";
import { getOrCreatePlayerId } from "@/lib/player";

/**
 * Uploads a nemesis photo to Supabase Storage and returns its public URL.
 *
 * Sets used to carry their six photos as data URLs inlined in the row, which
 * meant multiple megabytes of base64 per Set in Postgres — fine for one, fatal
 * for a dozen. Now the row stores URLs and the bytes live in the bucket.
 *
 * Uploads use the secret key (RLS bypassed), so this is the only way in; the
 * bucket itself is public-read so <img src> works without a signed URL.
 */

const MAX_BYTES = 2 * 1024 * 1024; // the client downscales first; this is a backstop
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

export async function POST(req: NextRequest) {
  const sb = getSupabase();
  if (!sb) {
    // No backend configured (local dev on a fresh clone) — the caller falls
    // back to a data URL, which still works for a local-only Set.
    return NextResponse.json({ error: "storage not configured" }, { status: 503 });
  }

  const { id: playerId } = await getOrCreatePlayerId();

  // formData() throws outright on a bodyless or non-multipart request, which
  // surfaced as a 500 rather than a 400 when probed directly.
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "expected multipart form data" }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "no file" }, { status: 400 });
  }
  if (!ALLOWED.includes(file.type)) {
    return NextResponse.json({ error: `unsupported type ${file.type}` }, { status: 415 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "file too large" }, { status: 413 });
  }

  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  // Namespaced by player so one person's uploads are easy to find or purge
  const objectPath = `${playerId}/${randomUUID()}.${ext}`;

  const { error } = await sb.storage
    .from("nemesis-photos")
    .upload(objectPath, await file.arrayBuffer(), {
      contentType: file.type,
      cacheControl: "31536000",
      upsert: false,
    });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const { data } = sb.storage.from("nemesis-photos").getPublicUrl(objectPath);
  return NextResponse.json({ url: data.publicUrl });
}
