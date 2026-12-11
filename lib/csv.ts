// lib/csv.ts

import { Rows } from "lucide-react";
import { BulkCaseInput } from "@/types/inventory";

export interface ParsedDentalCaseRow extends BulkCaseInput {
  rawPatient?: string; // 모달 미리보기에서 확인용
}

export interface ParsedMaterialRow {
  barcode: string;
  name: string;
  nameEn?: string;
  category: string;
  stock: number;
  safeStock: number;
  unitCostKRW: number;
  unitCostUSD: number;
}

export interface ParsedClinicRow {
  name: string;
}

/**
 * CSV 문자열을 파싱하여 자재 데이터 배열로 변환
 */
export function parseMaterialCsv(csvText: string): {
  validRows: ParsedMaterialRow[];
  errors: string[];
} {
  // BOM 제거 및 줄바꿈 정규화
  const cleanText = csvText.replace(/^\uFEFF/, "").trim();
  const lines = cleanText.split(/\r?\n/).filter((line) => line.trim() !== "");

  if (lines.length < 2) {
    return {
      validRows: [],
      errors: ["데이터가 없습니다. 헤더와 최소 1개 이상의 행이 필요합니다."],
    };
  }

  const validRows: ParsedMaterialRow[] = [];
  const errors: string[] = [];

  // 헤더 제외하고 2번째 줄부터 순회
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const rowNum = i + 1;

    const barcode = (cols[0] || "").trim().toUpperCase();
    const name = (cols[1] || "").trim();
    const nameEn = (cols[2] || "").trim();
    const category = (cols[3] || "기타").trim();
    const stock = Number((cols[4] || "0").replace(/,/g, "").trim());
    const safeStock = Number((cols[5] || "10").replace(/,/g, "").trim());
    const unitCostKRW = Number((cols[6] || "0").replace(/,/g, "").trim());
    const unitCostUSD = Number((cols[7] || "0").replace(/,/g, "").trim());

    if (!barcode || !name) {
      errors.push(`${rowNum}행: 바코드와 국문 자재명은 필수입니다.`);
      continue;
    }

    if (isNaN(stock) || isNaN(safeStock) || isNaN(unitCostKRW) || isNaN(unitCostUSD)) {
      errors.push(`${rowNum}행 (${barcode}): 수량 및 단가는 숫자만 입력 가능합니다.`);
      continue;
    }

    validRows.push({
      barcode,
      name,
      nameEn: nameEn || undefined,
      category,
      stock: Math.max(0, Math.floor(stock)),
      safeStock: Math.max(0, Math.floor(safeStock)),
      unitCostKRW: Math.max(0, Math.floor(unitCostKRW)),
      unitCostUSD: Math.max(0, unitCostUSD),
    });
  }

  return { validRows, errors };
}

/**
 * CSV 열 분리
 */
function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}

/**
 * 엑셀 호환 CSV 파일로 다운로드
 */
export function downloadCsvFile(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (val: string | number | null | undefined) => {
    const str = String(val ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvContent =
    "\uFEFF" +
    [headers.map(escapeCell).join(","), ...rows.map((row) => row.map(escapeCell).join(","))].join(
      "\r\n"
    );

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * 자재 일괄 등록용 샘플 CSV 양식 다운로드
 */
export function downloadSampleMaterialCsv() {
  const headers = [
    "바코드*",
    "국문자재명*",
    "영문자재명",
    "카테고리",
    "현재재고",
    "안전재고",
    "매입단가_KRW",
    "매입단가_USD",
  ];
  const sampleRows = [
    ["ZIR-A2-98", "지르코니아 블록 A2 (98mm)", "Zirconia Block A2", "보철", 15, 5, 45000, 35.5],
    ["IMP-TI-45", "티타늄 환봉 4.5mm", "Titanium Rod 4.5mm", "임플란트", 30, 10, 18000, 14.0],
    ["CER-GLZ-10", "세라믹 글레이즈 파우더", "Ceramic Glaze Powder", "세라믹", 8, 3, 62000, 48.0],
  ];

  downloadCsvFile("dental-stock-sample-template.csv", headers, sampleRows);
}

/**
 * CSV 문자열을 파싱하여 거래처 데이터 배열로 변환
 */
export function parseClinicCsv(csvText: string): {
  validRows: ParsedClinicRow[];
  errors: string[];
} {
  const cleanText = csvText.replace(/^\uFEFF/, "").trim();
  const lines = cleanText.split(/\r?\n/).filter((line) => line.trim() !== "");

  if (lines.length < 2) {
    return {
      validRows: [],
      errors: ["데이터가 없습니다. 헤더와 최소 1개 이상의 거래처가 필요합니다."],
    };
  }

  const validRows: ParsedClinicRow[] = [];
  const errors: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const rowNum = i + 1;
    const name = (cols[0] || "").trim();

    if (!name) {
      errors.push(`${rowNum}행: 거래처명(치과명)이 비어 있습니다.`);
      continue;
    }

    validRows.push({ name });
  }

  return { validRows, errors };
}

/**
 * 거래처(치과) 일괄 등록용 샘플 CSV 양식 다운로드
 */
export function downloadSampleClinicCsv() {
  const headers = ["거래처명_치과명(필수)"];
  const sampleRows = [
    ["서울탑치과의원"],
    ["연세바른치과"],
    ["강남미소치과병원"],
  ];

  downloadCsvFile("dental-stock-clinics-template.csv", headers, sampleRows);
}

// 기공 의뢰 CSV 문자열 파싱
// 헤더 순서: 순번, 접수, 완성, 환자, 품명, 치식, 수량, 기공단가, 합계, 비고(치과명)
export function parseDentalCaseCsv(csvText: string): {
  validRows: ParsedDentalCaseRow[];
  errors: string[];
} {
  const cleanText = csvText.replace(/&\uFEFF/, "").trim();
  const lines = cleanText.split(/\r?\n/).filter((line) => line.trim() !== "");

  if(lines.length < 2) {
    return {
      validRows: [],
      errors: ["데이터가 없습니다. 최소 1개 이상의 의뢰 내역이 필요합니다."],
    };
  }

  // 인덱스 자동 탐색
  const headers = splitCsvLine(lines[0]).map((h) => h.trim());
  const idxSeq = headers.findIndex((h) => h.includes("순번"));
  const idxDue = headers.findIndex((h) => h.includes("완성"));
  const idxPatient = headers.findIndex((h)=> h.includes("환자"));
  const idxProsthesis = headers.findIndex((h) => h.includes("품명"));
  const idxTooth = headers.findIndex((h) => h.includes("치식"));
  const idxQty = headers.findIndex((h)=> h.includes("수량"));
  const idxClinic = headers.findIndex((h) => h.includes("비고") || h.includes("치과"));

  const colSeq = idxSeq !== -1 ? idxSeq : 0;
  const colDue = idxDue !== -1 ? idxDue : 2;
  const colPatient = idxPatient !== -1 ? idxPatient : 3;
  const colProsthesis = idxProsthesis !== -1 ? idxProsthesis : 4;
  const colTooth = idxTooth !== -1 ? idxTooth : 5;
  const colQty = idxQty !== -1 ? idxQty : 6;
  const colClinic = idxClinic !== -1 ? idxClinic : 9;

  const validRows: ParsedDentalCaseRow[] = [];
  const errors: string[] = [];
  const todayStr = new Date().toISOString().slice(0, 10);

  for(let i=1;i<lines.length;i++){
    const cols = splitCsvLine(lines[i]);
    const rowNum = i +1;
    
    const caseNumber = (cols[colSeq] || "").trim();
    const rawDueDate = (cols[colDue] || "").trim();
    const rawPatient = (cols[colPatient] || "").trim();
    const prosthesis = (cols[colProsthesis] || "").trim();
    const toothNumber = (cols[colTooth] || "").trim();
    const rawQty = (cols[colQty] || "1").replace(/,/g, "").trim();
    const clinicName = (cols[colClinic] || "").trim();

    if(!prosthesis || !clinicName) {
      errors.push(`${rowNum}행: 품명(보철종류)과 비고(치과명)는 필수입니다.`);
      continue;
    }

    const quantity = Number(rawQty);
    if(isNaN(quantity) || quantity <= 0){
      errors.push(`${rowNum}행 (${prosthesis}): 수량은 최소 1 이상의 숫자여야 합니다.`);
      continue;
    }

    validRows.push({
      caseNumber: caseNumber || undefined,
      dueDate: rawDueDate ? normalizeDate(rawDueDate) : todayStr,
      rawPatient: rawPatient || undefined,
      patientInit: rawPatient ? getInitials(rawPatient) : undefined,
      prosthesis,
      toothNumber: toothNumber || undefined,
      quantity: Math.floor(quantity),
      clinicName,
    });
  }

  return { validRows, errors };
}

/*기공 의뢰 일괄 등록용 샘플 CSV 양식 다운로드 */
export function downloadSampleDentalCaseCsv() {
  const headers = [
    "순번", 
    "접수",
    "완성", 
    "환자",
    "품명",
    "치식", 
    "수량", 
    "기공단가",
    "합계", 
    "비고",
  ];

  const today = new Date().toISOString().slice(0, 10);
  const sampleRows = [
    [1, today, today, "홍길동", "FULL ZIR", "16, 17", 2, 0, 0, "서울미소치과"],
    [2, today, today, "김영희", "CA OSSTEM R", "36", 1, 0, 0, "연세바른치과"],
  ];

  downloadCsvFile("dental-cases-sample-template.csv", headers, sampleRows);
}
// 초성 변환
export function getInitials(name: string): string {
  if(!name) return '';
  const initials = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
  return name
    .trim()
    .split('')
    .map((char) => {
      const code = char.charCodeAt(0) - 44032;
      if(code >= 0 && code <= 11171) {
        return initials[Math.floor(code/588)];
      }
      return char;
    })
    .join('');
}

// 날짜 문자열 정규화
function normalizeDate(raw: string): string {
  const cleaned = raw.trim().replace(/[.\/]/g, '-');
  const parts = cleaned.split('-');
  if(parts.length === 3) {
    const [y, m, d] = parts;
    return `${y.padStart(4, '20')}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  return cleaned;
}

// 사용자 기공 의뢰 엑셀 파싱 함수
export function parseDentalCaseRows(rows: Record<string, any>[]): BulkCaseInput[] {
  return rows
    .filter((row) => row['품명'] && row['비고']) // 필수값(보철종류, 치과명) 없는 빈 행 제외
    .map((row) => {
      const rawPatient = String(row['환자'] ?? '').trim();
      const rawDueDate = String(row['완성'] ?? '').trim();

      return {
        caseNumber: row['순번'] ? String(row['순번']).trim() : undefined,
        dueDate: rawDueDate ? normalizeDate(rawDueDate) : new Date().toISOString().slice(0, 10),
        patientInit: rawPatient ? getInitials(rawPatient) : undefined, // 실명 대신 초성만 저장
        prosthesis: String(row['품명']).trim(),
        toothNumber: row['치식'] ? String(row['치식']).trim() : undefined, // 숫자형 치식도 문자열 강제 변환
        quantity: Number(row['수량']) || 1,
        clinicName: String(row['비고']).trim(), // 비고 열의 치과명 추출
      };
    });
}

