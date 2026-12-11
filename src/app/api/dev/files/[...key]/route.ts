import { promises as fs } from "node:fs";
import { env, isProd } from "@/lib/env";
import { isValidKey, localFilePath } from "@/lib/storage";

/** 로컬 개발 전용 이미지 서빙 */
export async function GET(_req: Request, ctx: { params: Promise<{ key: string[] }> }) {
  if (isProd || env.storageDriver !== "local") return new Response("Not found", { status: 404 });
  const key = (await ctx.params).key.join("/");
  if (!isValidKey(key)) return new Response("Not found", { status: 404 });
  try {
    const meta = JSON.parse(await fs.readFile(localFilePath(key) + ".meta.json", "utf8")) as { contentType: string };
    const buf = await fs.readFile(localFilePath(key));
    return new Response(buf, { headers: { "Content-Type": meta.contentType, "Cache-Control": "public, max-age=3600" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
