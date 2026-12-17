import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedLab } from "@/lib/auth";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthenticatedLab();

  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await req.json();
  const { location, isRemake, remakeReason } = body;

  const updated = await prisma.dentalCase.updateMany({
    where: { id, labId: auth.labId },
    data: {
      ...(location !== undefined && { location }),
      ...(isRemake !== undefined && { isRemake }),
      ...(remakeReason !== undefined && { remakeReason }),
    },
  });

  if (updated.count === 0) {
    return NextResponse.json({ error: "케이스를 찾을 수 없습니다." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
