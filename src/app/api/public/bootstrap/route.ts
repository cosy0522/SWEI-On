import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { loadBootstrapData } from "@/lib/public-data";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const wantPreview = req.nextUrl.searchParams.get("preview") === "1";
    let previewMode = false;

    if (wantPreview) {
      const admin = await getAdminSession();
      if (!admin) {
        return NextResponse.json(
          { error: "미리보기는 관리자 로그인 후 이용할 수 있습니다." },
          { status: 401 }
        );
      }
      previewMode = true;
    }

    const payload = await loadBootstrapData(previewMode);
    return NextResponse.json(payload);
  } catch (err) {
    console.error("[GET /api/public/bootstrap]", err);
    return NextResponse.json({ error: "데이터를 불러오지 못했습니다." }, { status: 500 });
  }
}
