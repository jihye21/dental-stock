// hooks/useCaseData.ts
'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { CaseLocation, DentalCaseItem, BulkCaseInput } from '@/types/inventory';

// 오늘 날짜 YYYY-MM-DD 반환
export function getTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// 데모용 초기 데이터
function createDemoCases(today: string): DentalCaseItem[] {
  return [
    {
      id: 'demo-1',
      caseNumber: '101',
      dueDate: today,
      patientInit: 'ㄱㅁㅅ',
      prosthesis: 'FULL ZIR',
      toothNumber: '16, 17',
      quantity: 2,
      location: '밀링',
      isRemake: false,
      remakeReason: null,
      clinicId: 'c-1',
      clinic: { id: 'c-1', name: '서울미소치과' },
    },
    {
      id: 'demo-2',
      caseNumber: '102',
      dueDate: today,
      patientInit: 'ㅇㅈㅎ',
      prosthesis: 'CA OSSTEM R',
      toothNumber: '36',
      quantity: 1,
      location: '검수',
      isRemake: false,
      remakeReason: null,
      clinicId: 'c-2',
      clinic: { id: 'c-2', name: '연세바른치과' },
    },
    {
      id: 'demo-3',
      caseNumber: '103',
      dueDate: today,
      patientInit: 'ㅂㅅㅇ',
      prosthesis: 'FULL ZIR',
      toothNumber: '24',
      quantity: 1,
      location: '출고완료',
      isRemake: false,
      remakeReason: null,
      clinicId: 'c-1',
      clinic: { id: 'c-1', name: '서울미소치과' },
    },
    {
      id: 'demo-4',
      caseNumber: '104',
      dueDate: today,
      patientInit: 'ㅊㅎㅈ',
      prosthesis: 'PFM',
      toothNumber: '11, 21',
      quantity: 2,
      location: '포세린',
      isRemake: true,
      remakeReason: '쉐이드 불일치',
      clinicId: 'c-3',
      clinic: { id: 'c-3', name: '목동퍼스트치과' },
    },
    {
      id: 'demo-5',
      caseNumber: '105',
      dueDate: '2026-12-10',
      patientInit: 'ㅈㄷㅎ',
      prosthesis: 'SCRP ZIR',
      toothNumber: '46, 47',
      quantity: 2,
      location: 'CAD',
      isRemake: false,
      remakeReason: null,
      clinicId: 'c-2',
      clinic: { id: 'c-2', name: '연세바른치과' },
    },
  ];
}

export function useCaseData(isLoggedIn: boolean) {
  const [cases, setCases] = useState<DentalCaseItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  // 상태
  const [today, setToday] = useState<string>('');

  // 초기 데이터 로드
  const fetchCases = useCallback(async () => {
    setLoading(true);
    const currentToday = getTodayStr();
    setToday(currentToday);

    if (!isLoggedIn) {
      setCases(createDemoCases(currentToday));
      setLoading(false);
      return;
    }

    try {
      const res = await fetch('/api/cases');
      if (res.ok) {
        const data = await res.json();
        setCases(data.cases || []);
      }
    } catch (err) {
      console.error('Failed to fetch cases:', err);
    } finally {
      setLoading(false);
    }
  }, [isLoggedIn]);

  useEffect(() => {
    fetchCases();
  }, [fetchCases]);

  // 케이스 위치 변경
  const updateLocation = async (id: string, newLocation: CaseLocation) => {
    setCases((prev) =>
      prev.map((c) => (c.id === id ? { ...c, location: newLocation } : c))
    );

    if (!isLoggedIn) return;

    await fetch(`/api/cases/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ location: newLocation }),
    });
  };

  // 리메이크 등록 및 사유 기록
  const markAsRemake = async (id: string, reason: string) => {
    setCases((prev) =>
      prev.map((c) =>
        c.id === id
          ? { ...c, isRemake: true, remakeReason: reason, location: '접수' }
          : c
      )
    );

    if (!isLoggedIn) return;

    await fetch(`/api/cases/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        isRemake: true,
        remakeReason: reason,
        location: '접수',
      }),
    });
  };

  // 데모 모드용 엑셀 일괄 등록 시뮬레이션
  const addBulkCases = async (items: BulkCaseInput[]) => {
    if (!isLoggedIn) {
      const newDemoItems: DentalCaseItem[] = items.map((item, idx) => ({
        id: `demo-upload-${Date.now()}-${idx}`,
        caseNumber: item.caseNumber,
        dueDate: item.dueDate,
        patientInit: item.patientInit,
        prosthesis: item.prosthesis,
        toothNumber: item.toothNumber,
        quantity: item.quantity,
        location: '접수',
        isRemake: false,
        remakeReason: null,
        clinicId: `clinic-${item.clinicName}`,
        clinic: { id: `clinic-${item.clinicName}`, name: item.clinicName },
      }));
      setCases((prev) => [...newDemoItems, ...prev]);
      return;
    }

    const res = await fetch('/api/cases/bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    });
    if (res.ok) {
      await fetchCases();
    }
  };

  // 핵심 관제 지표 계산
  const analytics = useMemo(() => {
    const todayCases = today ? cases.filter((c) => c.dueDate === today) : [];
    const todayCompletedCount = todayCases.filter(
      (c) => c.location === '출고완료'
    ).length;

    const totalCount = cases.length;
    const remakeCases = cases.filter((c) => c.isRemake);
    const defectRate =
      totalCount > 0 ? Number(((remakeCases.length / totalCount) * 100).toFixed(1)) : 0;

    // 보철 종류별 수량 집계
    const prosthesisMap = new Map<string, number>();
    cases.forEach((c) => {
      prosthesisMap.set(
        c.prosthesis,
        (prosthesisMap.get(c.prosthesis) || 0) + c.quantity
      );
    });
    const prosthesisStats = Array.from(prosthesisMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    // 리메이크 사유별 집계
    const reasonMap = new Map<string, number>();
    remakeCases.forEach((c) => {
      const reason = c.remakeReason || '사유 미입력';
      reasonMap.set(reason, (reasonMap.get(reason) || 0) + 1);
    });
    const remakeReasonStats = Array.from(reasonMap.entries())
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count);

    // 고유 거래처 목록
    const clinicNames = Array.from(new Set(cases.map((c) => c.clinic.name))).sort();

    return {
      today,
      todayCases,
      todayCompletedCount,
      totalCount,
      remakeCount: remakeCases.length,
      defectRate,
      prosthesisStats,
      remakeReasonStats,
      clinicNames,
    };
  }, [cases, today]);

  return {
    cases,
    loading,
    analytics,
    updateLocation,
    markAsRemake,
    addBulkCases,
    refreshCases: fetchCases,
  };
}
