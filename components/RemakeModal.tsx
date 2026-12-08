'use client';

import { useState } from 'react';
import { DentalCaseItem } from '@/types/inventory';

interface RemakeModalProps {
  targetCase: DentalCaseItem | null;
  onClose: () => void;
  onConfirm: (id: string, reason: string) => void;
}

const PRESET_REASONS = [
  '마진 불량',
  '교합 오류',
  '쉐이드(색상) 불일치',
  '보철물 파절',
  '인접면(컨택) 불량',
  '치과 인상/스캔 오류',
];

export default function RemakeModal({
  targetCase,
  onClose,
  onConfirm,
}: RemakeModalProps) {
  const [selectedReason, setSelectedReason] = useState<string>('마진 불량');
  const [customReason, setCustomReason] = useState<string>('');

  if (!targetCase) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalReason =
      selectedReason === '직접입력'
        ? customReason.trim() || '기타 사유'
        : selectedReason;
    onConfirm(targetCase.id, finalReason);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between border-b pb-3">
          <h3 className="text-lg font-bold text-gray-900">리메이크(불량) 등록</h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl leading-none"
          >
            ×
          </button>
        </div>

        {/* 대상 케이스 요약 */}
        <div className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-900">
          <p className="font-semibold">
            [{targetCase.clinic.name}] {targetCase.patientInit || '미상'} ·{' '}
            {targetCase.prosthesis}
          </p>
          <p className="mt-1 text-xs text-red-700">
            치식: {targetCase.toothNumber || '-'} / 수량: {targetCase.quantity}개
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              리메이크 사유 선택
            </label>
            <div className="grid grid-cols-2 gap-2">
              {PRESET_REASONS.map((reason) => (
                <button
                  type="button"
                  key={reason}
                  onClick={() => setSelectedReason(reason)}
                  className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                    selectedReason === reason
                      ? 'border-red-600 bg-red-600 text-white'
                      : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  {reason}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSelectedReason('직접입력')}
                className={`col-span-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                  selectedReason === '직접입력'
                    ? 'border-red-600 bg-red-600 text-white'
                    : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                + 기타 사유 직접 입력
              </button>
            </div>
          </div>

          {selectedReason === '직접입력' && (
            <input
              type="text"
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              placeholder="상세 리메이크 사유를 입력하세요"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-red-500 focus:outline-none"
              autoFocus
            />
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              취소
            </button>
            <button
              type="submit"
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
            >
              리메이크 확정 (재접수)
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
