"use client";

import React, { useState, useRef, useEffect } from "react";
import { Globe, PackagePlus, ClipboardPlus, FileSpreadsheet, Settings, Download, Loader2, ClipboardCheck,
} from "lucide-react";
import { I18N, Language } from "@/types/inventory";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

interface HeaderProps {
  lang: Language;
  activeView: "cases" | "inventory";
  onToggleLang: () => void;
  onOpenRegisterModal: () => void;
  onOpenCaseRegisterModal: () => void;
  onOpenBulkModal: () => void;
  onOpenAuditModal: () => void;
  onExportTransactions: () => void; //입 출고 내역 CSV 다운로드
  isExportingTransactions?: boolean; //다운로드 중 로딩 상태
}

const handleGoogleLogin = async () => {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    alert("현재 데모 모드입니다.");
    return;
  }

  await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
    },
  });
};

// 로그아웃 버튼 클릭 시
const handleLogout = async () => {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return;

  await supabase.auth.signOut();
  window.location.reload();
};

export default function Header({
  lang,
  activeView,
  onToggleLang,
  onOpenRegisterModal,
  onOpenCaseRegisterModal,
  onOpenBulkModal,
  onOpenAuditModal,
  onExportTransactions,
  isExportingTransactions = false,
}: HeaderProps) {
  const t = I18N[lang];
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // 메뉴 외부 클릭 시 닫기
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);
  const isCaseView = activeView === "cases";

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-xs sm:px-6 sm:py-4">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2">
        {/* 로고 & 타이틀 */}
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="truncate">
            <h1 className="truncate text-base font-bold tracking-tight text-slate-900 sm:text-lg">
              {t.title}
            </h1>
            <p className="hidden truncate text-xs text-slate-500 sm:block">
              {t.subtitle}
            </p>
          </div>
        </div>

        {/* 우측 액션 버튼 */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          {isCaseView ? (
            <button
              type="button"
              onClick={onOpenCaseRegisterModal}
              className="flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white shadow-xs transition active:scale-95 hover:bg-slate-800 sm:h-10 sm:px-3.5 sm:text-sm"
            >
              <ClipboardPlus className="h-4 w-4 shrink-0 text-blue-400" />
              <span className="hidden sm:inline">
                {lang === "ko" ? "의뢰 등록" : "Add Case"}
              </span>
              <span className="sm:hidden">
                {lang === "ko" ? "의뢰" : "Case"}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenRegisterModal}
              className="flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white shadow-xs transition active:scale-95 hover:bg-slate-800 sm:h-10 sm:px-3.5 sm:text-sm"
            >
              <PackagePlus className="h-4 w-4 shrink-0 text-emerald-400" />
              <span className="hidden sm:inline">
                {lang === "ko" ? "바코드 등록" : "Add Barcode"}
              </span>
              <span className="sm:hidden">
                {lang === "ko" ? "등록" : "Add"}
              </span>
            </button>
          )}

          {/* 설정 드롭다운 메뉴 */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setIsMenuOpen((prev) => !prev)}
              aria-label={lang === "ko" ? "설정 및 도구" : "Settings & Tools"}
              className={`flex h-9 w-9 items-center justify-center rounded-lg border transition active:scale-95 sm:h-10 sm:w-10 ${isMenuOpen
                  ? "border-slate-300 bg-slate-100 text-slate-900"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Settings className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>

            {isMenuOpen && (
              <div className="absolute right-0 mt-2 w-56 origin-top-right rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg ring-1 ring-black/5">
                {/* 데이터 관리 섹션 */}
                <div className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-400">
                  {lang === "ko" ? "데이터 관리" : "Data Management"}
                </div>

                {/* 재고 실사 */}
                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    onOpenAuditModal();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-amber-50 hover:text-amber-800"
                >
                  <ClipboardCheck className="h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    {lang === "ko" ? "재고 실사 및 조정" : "Stock Audit"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    onOpenBulkModal();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-800"
                >
                  <FileSpreadsheet className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    {lang === "ko" ? "엑셀(CSV) 일괄 등록" : "Bulk Import (CSV)"}
                  </span>
                </button>

                {/* 전체 입·출고 내역 CSV 다운로드 */}
                <button
                  type="button"
                  disabled={isExportingTransactions}
                  onClick={() => {
                    setIsMenuOpen(false);
                    onExportTransactions();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-blue-50 hover:text-blue-800 disabled:opacity-50"
                >
                  {isExportingTransactions ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-blue-600" />
                  ) : (
                    <Download className="h-4 w-4 shrink-0 text-blue-600" />
                  )}
                  <span>
                    {lang === "ko"
                      ? "입·출고 내역 CSV 다운로드"
                      : "Export Scan Logs (CSV)"}
                  </span>
                </button>

                <div className="my-1 border-t border-slate-100" />

                {/* 환경 설정 섹션 */}
                <div className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-400">
                  {lang === "ko" ? "언어 및 통화" : "Language & Currency"}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    onToggleLang();
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  <span className="flex items-center gap-2.5">
                    <Globe className="h-4 w-4 shrink-0 text-blue-600" />
                    <span>{lang === "ko" ? "표시 언어/통화" : "Display Locale"}</span>
                  </span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600">
                    {lang === "ko" ? "KR ₩" : "EN $"}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
