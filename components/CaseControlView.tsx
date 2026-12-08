'use client';

import { useState, useMemo } from 'react';
import { CaseLocation, DentalCaseItem } from '@/types/inventory';
import RemakeModal from './RemakeModal';

interface CaseControlViewProps {
  cases: DentalCaseItem[];
  loading: boolean;
  analytics: {
    today: string;
    todayCases: DentalCaseItem[];
    todayCompletedCount: number;
    totalCount: number;
    remakeCount: number;
    defectRate: number;
    prosthesisStats: { name: string; count: number }[];
    remakeReasonStats: { reason: string; count: number }[];
    clinicNames: string[];
  };
  onUpdateLocation: (id: string, newLocation: CaseLocation) => void;
  onMarkRemake: (id: string, reason: string) => void;
  onOpenBulkModal: () => void;
}

const LOCATIONS: CaseLocation[] = [
  '접수',
  'CAD',
  '밀링',
  '포세린',
  '검수',
  '출고완료',
];

const LOCATION_BADGE_STYLE: Record<CaseLocation, string> = {
  접수: 'bg-gray-100 text-gray-700 border-gray-300',
  CAD: 'bg-purple-100 text-purple-800 border-purple-300',
  밀링: 'bg-blue-100 text-blue-800 border-blue-300',
  포세린: 'bg-amber-100 text-amber-800 border-amber-300',
  검수: 'bg-indigo-100 text-indigo-800 border-indigo-300',
  출고완료: 'bg-emerald-100 text-emerald-800 border-emerald-300',
};

export default function CaseControlView({
  cases,
  loading,
  analytics,
  onUpdateLocation,
  onMarkRemake,
  onOpenBulkModal,
}: CaseControlViewProps) {
  const [viewFilter, setViewFilter] = useState<'TODAY' | 'ALL' | 'REMAKE'>('TODAY');
  const [selectedClinic, setSelectedClinic] = useState<string>('ALL');
  const [remakeTarget, setRemakeTarget] = useState<DentalCaseItem | null>(null);

  // 탭(오늘 출고 / 전체 / 리메이크) + 거래처 필터링
  const filteredCases = useMemo(() => {
    return cases.filter((item) => {
      if (viewFilter === 'TODAY' && item.dueDate !== analytics.today) return false;
      if (viewFilter === 'REMAKE' && !item.isRemake) return false;
      if (selectedClinic !== 'ALL' && item.clinic.name !== selectedClinic) return false;
      return true;
    });
  }, [cases, viewFilter, selectedClinic, analytics.today]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-gray-500">
        기공 의뢰 데이터를 불러오는 중입니다...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. 상단 3대 핵심 KPI 요약 카드 */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* KPI 1: 오늘 출고할 리스트 진행률 */}
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-blue-600">
              오늘 출고 예정 ({analytics.today})
            </span>
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700">
              {analytics.todayCases.length > 0
                ? `${Math.round(
                    (analytics.todayCompletedCount / analytics.todayCases.length) * 100
                  )}% 완료`
                : '0%'}
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-gray-900">
              {analytics.todayCompletedCount}
            </span>
            <span className="text-sm text-gray-500">
              / {analytics.todayCases.length} 건 출고완료
            </span>
          </div>
        </div>

        {/* KPI 2: 전체 불량률 */}
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-red-600">
              전체 불량률 (리메이크)
            </span>
            <span className="text-xs text-gray-400">
              총 {analytics.totalCount}건 중 {analytics.remakeCount}건
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-red-600">
              {analytics.defectRate}%
            </span>
            {analytics.remakeReasonStats[0] && (
              <span className="truncate text-xs text-gray-500">
                주요원인: {analytics.remakeReasonStats[0].reason}
              </span>
            )}
          </div>
        </div>

        {/* KPI 3: 최다 제작 보철 종류 */}
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <span className="text-xs font-semibold text-emerald-600">
            보철 종류별 최다 품목
          </span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="truncate text-xl font-extrabold text-gray-900">
              {analytics.prosthesisStats[0]?.name || '데이터 없음'}
            </span>
            <span className="text-sm font-bold text-emerald-700">
              {analytics.prosthesisStats[0]?.count || 0} 개
            </span>
          </div>
        </div>
      </div>

      {/* 메인 작업 보드: 오늘 출고할 리스트 & 케이스 위치 제어 */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {/* 보기 필터 탭 */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setViewFilter('TODAY')}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
                viewFilter === 'TODAY'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              오늘 출고할 리스트 ({analytics.todayCases.length})
            </button>
            <button
              onClick={() => setViewFilter('ALL')}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
                viewFilter === 'ALL'
                  ? 'bg-gray-900 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              전체 의뢰 ({analytics.totalCount})
            </button>
            <button
              onClick={() => setViewFilter('REMAKE')}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
                viewFilter === 'REMAKE'
                  ? 'bg-red-600 text-white'
                  : 'bg-red-50 text-red-600 hover:bg-red-100'
              }`}
            >
              리메이크 내역 ({analytics.remakeCount})
            </button>
          </div>

          {/* 우측 컨트롤: 거래처 필터 + 엑셀 일괄등록 버튼 */}
          <div className="flex items-center gap-2">
            <select
              value={selectedClinic}
              onChange={(e) => setSelectedClinic(e.target.value)}
              className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="ALL">전체 거래처 ({analytics.clinicNames.length})</option>
              {analytics.clinicNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>

            <button
              onClick={onOpenBulkModal}
              className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              + 의뢰 엑셀 등록
            </button>
          </div>
        </div>

        {/* 케이스 테이블 */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b bg-gray-50 text-xs font-semibold text-gray-500">
                <th className="px-3 py-3">완성(출고)일</th>
                <th className="px-3 py-3">거래처</th>
                <th className="px-3 py-3">식별(초성/순번)</th>
                <th className="px-3 py-3">보철 종류</th>
                <th className="px-3 py-3">치식 / 수량</th>
                <th className="px-3 py-3">케이스 위치 (공정)</th>
                <th className="px-3 py-3 text-right">불량/리메이크</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredCases.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-gray-400">
                    해당 조건의 기공 케이스가 없습니다.
                  </td>
                </tr>
              ) : (
                filteredCases.map((item) => (
                  <tr
                    key={item.id}
                    className={`transition hover:bg-gray-50 ${
                      item.isRemake ? 'bg-red-50/40' : ''
                    }`}
                  >
                    <td className="whitespace-nowrap px-3 py-3 font-medium text-gray-700">
                      {item.dueDate}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 font-semibold text-gray-900">
                      {item.clinic.name}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-gray-600">
                      <span className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs font-bold text-gray-800">
                        {item.patientInit || '-'}
                      </span>
                      {item.caseNumber && (
                        <span className="ml-1.5 text-xs text-gray-400">
                          #{item.caseNumber}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 font-medium text-blue-900">
                      {item.prosthesis}
                      {item.isRemake && (
                        <span className="ml-2 inline-block rounded bg-red-100 px-1.5 py-0.5 text-[11px] font-bold text-red-700">
                          리메이크: {item.remakeReason}
                        </span>
                      )}
                    </td>
<td className="whitespace-nowrap px-3 py-3 text-gray-600">
                      {item.toothNumber ? `#${item.toothNumber}` : '-'} ·{' '}
                      <span className="font-semibold text-gray-900">
                        {item.quantity}개
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <select
                        value={item.location}
                        onChange={(e) =>
                          onUpdateLocation(item.id, e.target.value as CaseLocation)
                        }
                        className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-bold focus:outline-none ${
                          LOCATION_BADGE_STYLE[item.location]
                        }`}
                      >
                        {LOCATIONS.map((loc) => (
                          <option key={loc} value={loc} className="bg-white text-gray-900">
                            {loc}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right">
                      <button
                        onClick={() => setRemakeTarget(item)}
                        className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50"
                      >
                        {item.isRemake ? '사유수정' : '리메이크'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 하단 집계 섹션: 보철 종류별 수량 & 리메이크 사유 분포 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 보철 종류별 수량 리스트 */}
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-base font-bold text-gray-900">
            보철 종류별 제작 수량
          </h3>
          {analytics.prosthesisStats.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-400">
              집계된 보철 데이터가 없습니다.
            </p>
          ) : (
            <div className="space-y-3">
              {analytics.prosthesisStats.map((stat) => {
                const maxCount = analytics.prosthesisStats[0]?.count || 1;
                const widthPercent = Math.round((stat.count / maxCount) * 100);
                return (
                  <div key={stat.name}>
                    <div className="mb-1 flex justify-between text-xs font-semibold">
                      <span className="text-gray-800">{stat.name}</span>
                      <span className="text-blue-700">{stat.count}개</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-100">
                      <div
                        className="h-full rounded-full bg-blue-600 transition-all"
                        style={{ width: `${widthPercent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 리메이크 사유별 분포 */}
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-base font-bold text-gray-900">
            리메이크(불량) 사유 현황
          </h3>
          {analytics.remakeReasonStats.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-400">
              등록된 리메이크 건이 없습니다.
            </p>
          ) : (
            <div className="space-y-2.5">
              {analytics.remakeReasonStats.map((item) => (
                <div
                  key={item.reason}
                  className="flex items-center justify-between rounded-xl bg-red-50/60 px-3.5 py-2.5 text-sm"
                >
                  <span className="font-medium text-gray-800">{item.reason}</span>
                  <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-700">
                    {item.count}건
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 리메이크 등록 모달 */}
      <RemakeModal
        targetCase={remakeTarget}
        onClose={() => setRemakeTarget(null)}
        onConfirm={onMarkRemake}
      />
    </div>
  );
}