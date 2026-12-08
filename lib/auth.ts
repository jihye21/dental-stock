import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';

export async function getAuthenticatedOrg() {
    const cookieStore = await cookies();

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                getAll() {
                    return cookieStore.getAll();
                },
            },
        }
    );

    // supabase Auth에서 현재 로그인 된 구글 유저 확인
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || ! user?.email) {
        return null; //비로그인 상태
    }

    // 해당 구글 이메일에 연결된 기공소 조회
    let org = await prisma.organization.findUnique({
        where: { ownerEmail: user.email },
    });

    if(!org) {
        org = await prisma.organization.create({
            data: {
                ownerEmail: user.email,
                name: `${user.user_metadata?.full_name || user.email.split('@')[0]}`,
            },
        });
    }

    return org;
}
