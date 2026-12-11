import { NextResponse } from "next/server";
import { siteOrigin } from "@/lib/http";
import { encodeMockCode, kakaoMode } from "@/lib/kakao";

/** 가상 카카오 인가: 실제 카카오처럼 code/state 를 붙여 콜백으로 리다이렉트 */
export async function GET(req: Request) {
  if (kakaoMode() !== "mock") return new NextResponse("Not found", { status: 404 });
  const url = new URL(req.url);
  const origin = siteOrigin(req);
  const state = url.searchParams.get("state") ?? "";
  const cb = new URL(`${origin}/auth/kakao/callback`);
  cb.searchParams.set("state", state);
  if (url.searchParams.get("cancel")) {
    cb.searchParams.set("error", "access_denied");
  } else {
    cb.searchParams.set(
      "code",
      encodeMockCode({
        kakaoId: url.searchParams.get("kakaoId") ?? "",
        name: url.searchParams.get("name") ?? "",
        phone: url.searchParams.get("phone") ?? "",
      }),
    );
  }
  return NextResponse.redirect(cb, 303);
}
