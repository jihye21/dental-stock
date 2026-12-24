// app/api/cases/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedLab } from "@/lib/auth";

export async function GET(req: Request) {
  try {
    const isAuthEnabled = process.env.NEXT_PUBLIC_ENABLE_AUTH === "true";
    const auth = await getAuthenticatedLab();

    if (isAuthEnabled && !auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const queryLabId = searchParams.get("labId");

    const whereClause = isAuthEnabled
      ? { labId: auth!.labId }
      : queryLabId
        ? { labId: queryLabId }
        : {};

    const rawCases = await prisma.dentalCase.findMany({
      where: whereClause,
      include: {
        clinic: {
          select: { id: true, name: true },
        },
      },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
    });

    const cases = rawCases.map((c) => ({
      ...c,
      clinicName: c.clinic?.name ?? "미지정 치과",
    }));

    return NextResponse.json({ cases });
  } catch (error) {
    console.error("Fetch cases error:", error);
    return NextResponse.json(
      { error: "기공 의뢰 목록을 불러오는 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
