import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedLab } from "@/lib/auth";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const isAuthEnabled = process.env.NEXT_PUBLIC_ENABLE_AUTH === "true";
    const auth = await getAuthenticatedLab();

    if (isAuthEnabled && !auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await req.json();
    const { location, isRemake, remakeReason } = body;
    const labId = auth?.labId || body?.labId || "demo-lab";

    const updated = await prisma.dentalCase.updateMany({
      where: { id, labId },
      data: {
        ...(location !== undefined && { location }),
        ...(isRemake !== undefined && { isRemake: Boolean(isRemake) }),
        ...(remakeReason !== undefined && { remakeReason }),
      },
    });

    if (updated.count === 0) {
      return NextResponse.json({ error: "케이스를 찾을 수 없습니다." }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Update case error:", error);
    return NextResponse.json(
      { error: "케이스 수정 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
