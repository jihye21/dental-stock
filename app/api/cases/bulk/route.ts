import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { BulkCaseInput } from '@/types/inventory';
import { CLIENT_STATIC_FILES_RUNTIME_MAIN_APP } from 'next/dist/shared/lib/constants';
import { Result } from 'pg';
import { getAuthenticatedOrg } from '@/lib/auth';

export async function POST(req: Request) {
    try {
        // 로그인한 기공소 orgId 확인
        const org = await getAuthenticatedOrg();
        if (!org) {
        return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
        }
        const orgId = org.id;

        if(!orgId) {
            return NextResponse.json({ error: '기공소 인증이 필요합니다.'}, {status: 401 });
        }

        const { items }: { items: BulkCaseInput[] } = await req.json();
        if(!Array.isArray(items) || items.length === 0) {
            return NextResponse.json({ error: '등록할 데이터가 없습니다.'}, { status: 400});
        }

        const createdCount = await prisma.$transaction(async (tx) => {
            // 엑셀에 포함된 고유 치과명 목록 추출 및 자동 등록/조회
            const uniqueClinicNames = Array.from(new Set(items.map((i) => i.clinicName)));
            const clinicMap = new Map<string, string>();

            for (const name of uniqueClinicNames) {
                let clinic = await tx.clinic.findFirst({
                where: { name, orgId },
                });

                if (!clinic) {
                clinic = await tx.clinic.create({
                    data: { name, orgId },
                });
                }
                clinicMap.set(name, clinic.id);
            }

            // 케이스 일괄 생성
            const result = await tx.dentalCase.createMany({
                data: items.map((item) => ({
                caseNumber: item.caseNumber,
                dueDate: item.dueDate,
                patientInit: item.patientInit,
                prosthesis: item.prosthesis,
                toothNumber: item.toothNumber,
                quantity: item.quantity,
                location: '접수',
                clinicId: clinicMap.get(item.clinicName)!,
                orgId,
                })),
            });

            return result.count;
        });
        
        return NextResponse.json({ ok: true, count: createdCount });
    } catch (error) {
    console.error('Bulk case upload error:', error);
    return NextResponse.json({ error: '일괄 등록 중 오류가 발생했습니다.' }, { status: 500 });
  }
}

export async function GET() {
  const cookieStore = await cookies();
  const orgId = cookieStore.get('dental_org_id')?.value;

  if (!orgId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const cases = await prisma.dentalCase.findMany({
    where: { orgId },
    include: { clinic: { select: { id: true, name: true } } },
    orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
  });

  return NextResponse.json({ cases });
}
