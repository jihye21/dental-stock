import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { BulkCaseInput } from "@/types/inventory";
import { getAuthenticatedLab } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    //비로그인 추후 삭제
    const isAuthEnabled = process.env.NEXT_PUBLIC_ENABLE_AUTH === "true";

    // 로그인한 기공소 labId 확인
    const auth = await getAuthenticatedLab();
    if (isAuthEnabled && !auth) {
      return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
    }

    const body = await req.json();
    const items: BulkCaseInput[] = body?.items;

    const labId = auth?.labId || (body?.labId ? String(body.labId).trim() : "demo-lab");

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "등록할 데이터가 없습니다." }, { status: 400 });
    }

    const createdCount = await prisma.$transaction(async (tx) => {
      // 비로그인 추후 삭제
      if (!auth) {
        await tx.lab.upsert({
          where: { id: labId },
          update: {},
          create: {
            id: labId,
            name: "기본 기공소",
          },
          select: { id: true },
        });
      }

      // 엑셀에 포함된 고유 치과명 목록 추출 및 중복 방지 등록/조회 (upsert)
      const uniqueClinicNames = Array.from(
        new Set(
          items
          .map((i) => (i.clinicName || "미지정 치과").trim())
          .filter(Boolean)
        )
      );

      const clinicMap = new Map<string, string>();

      for (const name of uniqueClinicNames) {
        const clinic = await tx.clinic.upsert({
          where: {
            labId_name: {
              labId,
              name,
            },
          },
          update: {},
          create: {
            labId,
            name,
          },
        });
        clinicMap.set(name, clinic.id);
      }

      // 케이스 일괄 생성
      const result = await tx.dentalCase.createMany({
        data: items.map((item, idx) => {
          const safeClinicName = (item.clinicName || "미지정 치과").trim();
          return {
            caseNumber: item.caseNumber ? String(item.caseNumber).trim() : String(idx +1),
            dueDate: item.dueDate,
            patientInit: item.patientInit ? String(item.patientInit).trim() : null,
            prosthesis: String(item.prosthesis).trim(),
            toothNumber: item.toothNumber ? String(item.toothNumber).trim() : null,
            quantity: Math.max(1, Math.floor(Number(item.quantity) || 1)),
            location: "접수",
            clinicId: clinicMap.get(safeClinicName)!,
            labId,
            isRemake: Boolean(item.isRemake),
            remakeReason: item.remakeReason ? String(item.remakeReason).trim(): null,
          };
        }),
      });

      return result.count;
    });

    return NextResponse.json({ ok: true, count: createdCount });
  } catch (error) {
    console.error("Bulk case upload error:", error);
    return NextResponse.json({ error: "등록 중 오류가 발생했습니다." }, { status: 500 });
  }
}

export async function GET() {
  const auth = await getAuthenticatedLab();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const cases = await prisma.dentalCase.findMany({
    where: { labId: auth.labId },
    include: { clinic: { select: { id: true, name: true } } },
    orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ cases });
}
