import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

export async function getAuthenticatedLab() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return null; // fallback
  }

  const cookieStore = await cookies();

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
    },
  });

  // Supabase Auth에서 현재 로그인된 구글 유저 확인
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user?.email) {
    return null; // 비로그인 상태
  }

  // 해당 구글 이메일에 연결된 기공소(Lab) 조회
  let lab = await prisma.lab.findUnique({
    where: { ownerEmail: user.email },
  });

  if (!lab) {
    lab = await prisma.lab.create({
      data: {
        ownerEmail: user.email,
        name: `${user.user_metadata?.full_name || user.email.split("@")[0]}`,
      },
    });
  }

  return { user, lab, labId: lab.id };
}
