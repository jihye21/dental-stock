import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  const cookieStore = await cookies();
  const orgId = cookieStore.get('dental_org_id')?.value;

  if (!orgId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json();
  const { location, isRemake, remakeReason } = body;

  const updated = await prisma.dentalCase.updateMany({
    where: { id: params.id, orgId },
    data: {
      ...(location !== undefined && { location }),
      ...(isRemake !== undefined && { isRemake }),
      ...(remakeReason !== undefined && { remakeReason }),
    },
  });

  if (updated.count === 0) {
    return NextResponse.json({ error: '케이스를 찾을 수 없습니다.' }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
