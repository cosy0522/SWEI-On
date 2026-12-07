import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { saveUploadedFile } from "@/lib/storage";

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(["SUPER_ADMIN", "APPROVER", "EDITOR"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const kind = formData.get("kind") === "attachment" ? "attachment" : "image";

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "업로드할 파일을 선택해 주세요." }, { status: 400 });
    }

    const saved = await saveUploadedFile(file, kind);
    return NextResponse.json({ ok: true, ...saved }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "파일 업로드에 실패했습니다.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
