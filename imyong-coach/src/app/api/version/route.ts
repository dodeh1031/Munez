import { connection } from "next/server";
import { foreignRequestReason } from "@/lib/gemini/server/util";
import { getVersionInfo } from "@/lib/server/updateCheck";

/** GET /api/version — 새 버전이 있는지 (ZIP으로 받은 경우만 GitHub와 비교) */
export async function GET(request: Request) {
  await connection();
  const foreign = foreignRequestReason(request);
  if (foreign) return Response.json({ error: foreign }, { status: 403, headers: { "Cache-Control": "no-store" } });
  const fresh = new URL(request.url).searchParams.get("fresh") === "1";
  return Response.json(await getVersionInfo({ fresh }), { headers: { "Cache-Control": "no-store" } });
}
