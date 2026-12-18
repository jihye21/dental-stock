"use client";

import React, { useState, useEffect } from "react";
import { X, ClipboardPlus, ShieldCheck, Loader2 } from "lucide-react";
import { BulkCaseInput, Language } from "@/types/inventory";
import { getTodayStr } from "@/hooks/useCaseData";

interface CaseRegisterModalProps {
  isOpen: boolean;
  lang: Language;
  labId: string;
  clinicNames: string[];
  isDemoMode?: boolean;
  onDemoCaseAdd?: (item: BulkCaseInput) => void;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

// 한글 실명
const CHOSEONG = [
  "ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ",
  "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ",
];

function convertPatientToInitial(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  const shadeMatch = trimmed.match(/([A-Da-d][1-4](?:\.5)?|[Bb][Ll][1-4])\s*$/);
  const shade = shadeMatch ? shadeMatch[1].toUpperCase() : "";
  const namePart = shadeMatch
    ? trimmed.slice(0, shadeMatch.index).trim()
    : trimmed;

  const initials = Array.from(namePart)
    .map((ch) => {
      const code = ch.charCodeAt(0);
      if (code >= 0xac00 && code <= 0xd7a3) {
        const idx = Math.floor((code - 0xac00) / 588);
        return CHOSEONG[idx] || ch;
      }
      return ch;
    })
    .join("");

  if (initials && shade) return `${initials} (${shade})`;
  return initials || shade;
}

const PROSTHESIS_PRESETS = [
  "FULL ZIR",
  "SCRP ZIR",
  "CA OSSTEM R",
  "IMP FULL ZIR",
  "PFM",
  "INLAY / ONLAY",
  "TEMP",
];

export default function CaseRegisterModal({
  isOpen,
  lang,
  labId,
  clinicNames,
  isDemoMode = false,
  onDemoCaseAdd,
  onClose,
  onSuccess,
}: CaseRegisterModalProps) {
  const [dueDate, setDueDate] = useState("");
  const [clinicName, setClinicName] = useState("");
  const [rawPatient, setRawPatient] = useState("");
  const [prosthesis, setProsthesis] = useState("FULL ZIR");
  const [toothNumber, setToothNumber] = useState("");
  const [quantity, setQuantity] = useState<number>(1);
  const [caseNumber, setCaseNumber] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDueDate(getTodayStr());
      setClinicName("");
      setRawPatient("");
      setProsthesis("FULL ZIR");
      setToothNumber("");
      setQuantity(1);
      setCaseNumber("");
      setErrorMsg(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const convertedPatientInit = convertPatientToInitial(rawPatient);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    if (!dueDate) {
      setErrorMsg("완성(출고) 예정일을 선택해 주세요.");
      return;
    }
    if (!clinicName.trim()) {
      setErrorMsg("거래처를 입력해 주세요.");
      return;
    }
    if (!prosthesis.trim()) {
      setErrorMsg("보철 종류(품명)를 입력해 주세요.");
      return;
    }

    const payload: BulkCaseInput = {
      caseNumber: caseNumber.trim() || undefined,
      dueDate,
      patientInit: convertedPatientInit || undefined,
      prosthesis: prosthesis.trim(),
      toothNumber: toothNumber.trim() || undefined,
      quantity: Math.max(1, Number(quantity) || 1),
      clinicName: clinicName.trim(),
    };

    setIsSaving(true);
    setErrorMsg(null);

    try {
      if (isDemoMode && onDemoCaseAdd) {
        onDemoCaseAdd(payload);
        onSuccess(
          lang === "ko"
            ? `${payload.clinicName} · ${payload.prosthesis} 의뢰가 등록되었습니다.`
            : "Dental case registered."
        );
        onClose();
        return;
      }

      const res = await fetch("/api/cases/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          labId,
          items: [payload],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "기공 의뢰 등록에 실패했습니다.");
      }

      onSuccess(
        lang === "ko"
          ? `${payload.clinicName} · ${payload.prosthesis} 의뢰가 등록되었습니다.`
          : "Dental case registered."
      );
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || "서버 오류가 발생했습니다.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* 모달 헤더 */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <ClipboardPlus className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {lang === "ko"
                  ? "신규 기공 의뢰서 개별 등록"
                  : "Register New Dental Case"}
              </h3>
              <p className="text-xs text-slate-500">
                {lang === "ko"
                  ? "기공 의뢰 내역을 입력하여 관제 보드에 등록합니다."
                  : "Add new prosthesis case to control board."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {errorMsg && (
          <div className="mx-6 mt-4 rounded-lg bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-600">
            {errorMsg}
          </div>
        )}

        {/* 입력 폼 */}
        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {/* 1행: 완성(출고)일 + 순번 */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                완성(출고) 예정일 *
              </label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                의뢰 순번 (선택)
              </label>
              <input
                type="text"
                placeholder="예: 106"
                value={caseNumber}
                onChange={(e) => setCaseNumber(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          {/* 2행: 거래처(치과명) */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              거래처 *
            </label>
            <input
              type="text"
              required
              list="clinic-name-options"
              placeholder="치과명을 선택하거나 새로 입력하세요"
              value={clinicName}
              onChange={(e) => setClinicName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
            <datalist id="clinic-name-options">
              {clinicNames.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
            <p className="mt-1 text-[11px] text-slate-400">
              • 미등록 치과명을 입력하면 거래처에 자동으로 신규 생성·연결됩니다.
            </p>
          </div>

          {/* 3행: 환자 식별 */}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">
                환자명 / 쉐이드
              </label>
              {convertedPatientInit && (
                <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-700">
                  <ShieldCheck className="h-3 w-3" />
                  저장값: {convertedPatientInit}
                </span>
              )}
            </div>
            <input
              type="text"
              placeholder="예: 홍길동 A3 "
              value={rawPatient}
              onChange={(e) => setRawPatient(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>

          {/* 4행: 보철 종류 (품명) */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              보철 종류 (품명) *
            </label>
            <input
              type="text"
              required
              placeholder="예: FULL ZIR, CA OSSTEM R"
              value={prosthesis}
              onChange={(e) => setProsthesis(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PROSTHESIS_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setProsthesis(preset)}
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold transition ${
                    prosthesis === preset
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* 5행: 치식 + 수량 */}
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                치식 (Tooth No.)
              </label>
              <input
                type="text"
                placeholder="예: 36 또는 16, 17"
                value={toothNumber}
                onChange={(e) => setToothNumber(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                수량
              </label>
              <input
                type="number"
                min={1}
                required
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          {/* 하단 버튼 */}
          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {lang === "ko" ? "취소" : "Cancel"}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-5 py-2 text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
            >
              {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              {lang === "ko" ? "의뢰 등록 완료" : "Save Case"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
