import * as XLSX from "xlsx"
import { BulkCaseInput } from "@/types/inventory";
import { flushAllTraces } from "next/dist/trace";
import { Familjen_Grotesk } from "next/font/google";

export interface ParsedDentalCaseRow extends BulkCaseInput {
  rawPatient?: string;
  memo?: string;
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

/*
  xlsx
*/
export function readSpreadsheetToGrid(
  buffer: ArrayBuffer,
  fileName: string,
  requiredHeaderKeywords: string[] = []
): { grid: string[][]; sheetName: string } {
  const lowerName = fileName.toLowerCase();
  let workbook: XLSX.WorkBook;

  if(lowerName.endsWith(".csv") || lowerName.endsWith(".txt")) {
    let text = "";
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    } catch {
      text = new TextDecoder("euc-kr").decode(buffer);
    }
    text = text.replace(/^\uFEFF/, "");
    workbook = XLSX.read(text, { type: "string", raw: true });
  } else {
    workbook = XLSX.read(buffer, { type: "array", raw: true });
  }

  if (!workbook.SheetNames.length) return { grid: [], sheetName: "" };

  let targetSheetName = workbook.SheetNames[0];
  if (requiredHeaderKeywords.length > 0) {
    for(const name of workbook.SheetNames) {
      const sheet = workbook.Sheets[name];
      const preview = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        defval: "",
        blankrows: false,
      });
      const topRowsText = preview
        .slice(0, 25)
        .flat()
        .map((c)=> String(c ?? "").replace(/\s+/g, ""))
        .join(" ");

      if (requiredHeaderKeywords.some((kw) => topRowsText.includes(kw))){
        targetSheetName = name;
        break;
      }
    }
  }

  const targetSheet = workbook.Sheets[targetSheetName];
  const rawGrid = XLSX.utils.sheet_to_json<unknown[]>(targetSheet, {
    header: 1, 
    defval: "",
    blankrows: false,
  });

  const grid = rawGrid.map((row) =>
    (Array.isArray(row) ? row: []).map((cell) =>
      cell === null || cell === undefined ? "" : String(cell).trim()
    )
  );

  return { grid, sheetName: targetSheetName };
}

/* 헤더 행 탐색 */
function findHeaderRowIndex(grid: string[][], keywords: string[]): number {
  const maxScan = Math.min(grid.length, 25);
  for (let r = 0; r < maxScan; r++) {
    const normalizedCells = grid[r].map((c) => c.replace(/\s+/g, "").toLowerCase());
    const matchCount = keywords.filter((kw) =>
      normalizedCells.some((cell) => cell.includes(kw.toLowerCase()))
    ).length;
    if(matchCount >= 1) {
      return r;
    }
  }
  return 0;
}

/* 파일명 시트명에서 거래처 이름 추론*/
export function inferClinicNameFromFile(fileName: string, sheetName?: string): string{
  const cleanSheet = (sheetName || "").trim();
  if(cleanSheet && !/^sheet\d*$/i.test(cleanSheet) && !/^\d+월$/.test(cleanSheet)) {
    const clinicMatch = cleanSheet.match(/([가-힣A-Za-z0-9]+치과(?:의원|병원)?)/);
    if(clinicMatch) return clinicMatch[1];
  }

  const baseName = fileName.replace(/\.[^.]+$/, "").trim();
  const fileClinicMatch = baseName.match(/([가-힣A-Za-z0-9]+치과(?:의원|병원)?)/);
  if (fileClinicMatch) return fileClinicMatch[1];

  return "";
}

/* 비고란 텍스트 구분: 거래처 or 메모 */
function isNoteOrRemakeText(text: string): boolean {
  const upper = text.toUpperCase();
  const memoKeywords = [
    "REMAKE", 
    "리메이크", 
    "재제작",
    "스캔", 
    "완성",
    "수정",
    "교합", 
    "마진", 
    "쉐이드", 
    "파절",
    "급",
    "보류", 
    "SCAN",
  ];
  if (memoKeywords.some((kw) => upper.includes(kw))) return true;
  if (text.includes(", ") || text.includes("?")) return true;
  return false;
}

/* 기공 의뢰 파싱 */
export function parseDentalCaseFile(
  buffer: ArrayBuffer,
  fileName: string,
  overrideClinicName?: string
): {
  validRows: ParsedDentalCaseRow[];
  errors: string[];
  detectedClinicName: string;
} {
  const { grid, sheetName } = readSpreadsheetToGrid(buffer, fileName, ["품명", "환자", "완성"]);
  const inferredClinic = 
    (overrideClinicName || "").trim() ||
    inferClinicNameFromFile(fileName, sheetName) ||
    "미지정 치과";

  if (grid.length < 2) {
    return {
      validRows: [],
      errors: ["데이터가 없습니다. 최소 1개 이상의 의뢰 내역이 필요합니다."],
      detectedClinicName: inferredClinic,
    };
  }

  const headerIdx = findHeaderRowIndex(grid, ["품명", "보철", "환자"]);
  const headers = grid[headerIdx].map((h) => h.replace(/\s+/g, ""));

  const idxSeq = headers.findIndex((h) => h.includes("순번") || h === "no" || h === "번호");
  const idxDue = headers.findIndex((h) => h.includes("완성") || h.includes("출고") || h.includes("납기"));
  const idxPatient = headers.findIndex((h) => h.includes("환자") || h.includes("성명"));
  const idxProsthesis = headers.findIndex((h) => h.includes("품명") || h.includes("보철") || h.includes("항목"));
  const idxTooth = headers.findIndex((h) => h.includes("치식") || h.includes("치아"));
  const idxQty = headers.findIndex((h) => h.includes("수량"));
  const idxClinicCol = headers.findIndex((h) => h.includes("치과") || h.includes("거래처"));
  const idxNoteCol = headers.findIndex((h) => h.includes("비고") || h.includes("메모"));

  const colSeq = idxSeq !== -1 ? idxSeq : 0;
  const colDue = idxDue !== -1 ? idxDue : 2;
  const colPatient = idxPatient !== -1 ? idxPatient : 3;
  const colProsthesis = idxProsthesis !== -1 ? idxProsthesis : 4;
  const colTooth = idxTooth !== -1 ? idxTooth : 5;
  const colQty = idxQty !== -1 ? idxQty : 6;
  const colNote = idxNoteCol !== -1 ? idxNoteCol : idxClinicCol !== -1 ? idxClinicCol : 9;

  interface RawRow {
    rowNum: number;
    caseNumber: string;
    rawDueDate: string;
    rawPatient: string;
    prosthesis: string;
    toothNumber: string;
    rawQty: string;
    explicitClinic: string;
    rawNote: string;
  }

  const extractedRows: RawRow[] = [];
  let firstFoundClinic = "";
  const summaryKeywords = ["합계", "소계", "총계", "이월", "누계", "total"];

  for (let i = headerIdx + 1; i < grid.length; i++){
    const cols = grid[i];
    if (cols.every((c) => c === "")) continue;

    const seqVal = (cols[colSeq] || "").trim();
    const prosthesis = (cols[colProsthesis] || "").trim();
    const rawPatient = (cols[colPatient] || "").trim();
    const explicitClinic = idxClinicCol !== -1 ? (cols[idxClinicCol] || "").trim() : "";
    const rawNote = (cols[colNote] || "").trim();

    const rowJoined = `${seqVal} ${prosthesis} ${rawPatient}`.replace(/\s+/g, "").toLowerCase();
    if(summaryKeywords.some((kw) => rowJoined.includes(kw))) {
      continue;
    }
    
    const candidateClinic = 
      explicitClinic || (rawNote && !isNoteOrRemakeText(rawNote) ? rawNote : "");

    if (candidateClinic && !firstFoundClinic) {
      firstFoundClinic = candidateClinic;
    }

    if (!prosthesis && !rawPatient) continue;

    extractedRows.push({
      rowNum: i + 1,
      caseNumber: seqVal,
      rawDueDate: (cols[colDue] || "").trim(),
      rawPatient,
      prosthesis,
      toothNumber: (cols[colTooth] || "").trim(),
      rawQty: (cols[colQty] || "1").replace(/,/g, "").trim(),
      explicitClinic: candidateClinic,
      rawNote,
    });
  }

  if(extractedRows.length === 0) {
    return {
      validRows: [],
      errors: ["인식된 기공 의뢰 데이터가 없습니다. '품명' 또는 '환자' 열을 확인해 주세요."],
      detectedClinicName: inferredClinic,
    };
  }

  const validRows: ParsedDentalCaseRow[] = [];
  const errors: string[] = [];
  const todayStr = new Date().toISOString().slice(0, 10);

  let lastDueDate = todayStr;
  let lastClinicName = 
    (overrideClinicName || "").trim() || firstFoundClinic || inferredClinic;

  extractedRows.forEach((row, idx) => {
    if(!row.prosthesis){
      errors.push(`${row.rowNum}행: 품명(보철종류)이 비어있습니다.`);
      return;
    }

    const quantity = row.rawQty === "" ? 1 : Number(row.rawQty);
    if (isNaN(quantity) || quantity <= 0) {
      errors.push(`${row.rowNum}행 (${row.prosthesis}: 수량은 최소 1 이상의 숫자여야 합니다.`);
      return;
    }

    if (row.rawDueDate) {
      lastDueDate = normalizeDate(row.rawDueDate);
    }
    if (!overrideClinicName && row.explicitClinic) {
      lastClinicName = row.explicitClinic;
    }

    // 비고란에서 REMAKE 여부 판별
    const noteUpper = row.rawNote.toUpperCase();
    const isRemake = 
      noteUpper.includes("REMAKE") ||
      row.rawNote.includes("리메이크") || 
      row.rawNote.includes("재제작");

    validRows.push({
      caseNumber: row.caseNumber || String(idx + 1),
      dueDate: lastDueDate,
      rawPatient: row.rawPatient || undefined,
      patientInit: row.rawPatient ? getInitials(row.rawPatient) : undefined,
      prosthesis: row.prosthesis,
      toothNumber: row.toothNumber || undefined,
      quantity: Math.floor(quantity),
      clinicName: lastClinicName,
      isRemake,
      remakeReason: isRemake ? row.rawNote : undefined,
      memo: row.rawNote || undefined,
    });
  });

  return { validRows, errors, detectedClinicName: lastClinicName };
}

/**
 * 파일을 파싱하여 자재 데이터 배열로 변환
 */
export function parseMaterialFile(
  buffer: ArrayBuffer,
  fileName: string
): {
  validRows: ParsedMaterialRow[];
  errors: string[];
} {
  const { grid } = readSpreadsheetToGrid(buffer, fileName, ["바코드", "자재"]);
  if (grid.length < 2) {
    return {
      validRows: [],
      errors: ["데이터가 없습니다. 헤더와 최소 1개 이상의 행이 필요합니다."],
    };
  }

  const headerIdx = findHeaderRowIndex(grid, ["바코드", "국문자재명", "자재명"]);
  const headers = grid[headerIdx].map((h) => h.replace(/\s+/g, ""));
  
  const idxBarcode = headers.findIndex((h) => h.includes("바코드"));
  const idxName = headers.findIndex((h) => h.includes("국문") || h.includes("자재명"));
  const idxNameEn = headers.findIndex((h) => h.includes("영문"));
  const idxCat = headers.findIndex((h) => h.includes("카테고리") || h.includes("분류"));
  const idxStock = headers.findIndex((h) => h.includes("현재재고") || h === "재고");
  const idxSafe = headers.findIndex((h) => h.includes("안전재고"));
  const idxKrw = headers.findIndex((h) => h.includes("KRW") || h.includes("원화") || h.includes("매입단가"));
  const idxUsd = headers.findIndex((h) => h.includes("USD") || h.includes("달러"));

  const colBarcode = idxBarcode !== -1 ? idxBarcode : 0;
  const colName = idxName !== -1 ? idxName : 1;
  const colNameEn = idxNameEn !== -1 ? idxNameEn : 2;
  const colCat = idxCat !== -1 ? idxCat : 3;
  const colStock = idxStock !== -1 ? idxStock : 4;
  const colSafe = idxSafe !== -1 ? idxSafe : 5;
  const colKrw = idxKrw !== -1 ? idxKrw : 6;
  const colUsd = idxUsd !== -1 ? idxUsd : 7;

  const validRows: ParsedMaterialRow[] = [];
  const errors: string[] = [];

  for (let i = headerIdx + 1; i < grid.length; i++) {
    const cols = grid[i];
    if (cols.every((c) => c === "")) continue;
    const rowNum = i + 1;

    const barcode = (cols[colBarcode] || "").trim().toUpperCase();
    const name = (cols[colName] || "").trim();
    const nameEn = (cols[colNameEn] || "").trim();
    const category = (cols[colCat] || "기타").trim();
    const stock = Number((cols[colStock] || "0").replace(/,/g, "").trim());
    const safeStock = Number((cols[colSafe] || "10").replace(/,/g, "").trim());
    const unitCostKRW = Number((cols[colKrw] || "0").replace(/,/g, "").trim());
    const unitCostUSD = Number((cols[colUsd] || "0").replace(/,/g, "").trim());

    if (!barcode || !name) continue;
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

/* 거래처 파싱 */
export function parseClinicFile(
  buffer: ArrayBuffer, 
  fileName: string
): { validRows: ParsedClinicRow[]; errors: string[] } {
  const { grid } = readSpreadsheetToGrid(buffer, fileName, ["거래처", "치과"]);
  if (grid.length < 2) {
    return {
      validRows: [],
      errors: ["데이터가 없습니다. 헤더와 최소 1개 이상의 거래처가 필요합니다."],
    };
  }

  const headerIdx = findHeaderRowIndex(grid, ["거래처", "치과"]);
  const headers = grid[headerIdx].map((h) => h.replace(/\s+/g, ""));
  const idxName = headers.findIndex((h) => h.includes("거래처") || h.includes("치과"));
  const colName = idxName !== -1 ? idxName : 0;

  const validRows: ParsedClinicRow[] = [];
  const errors: string[] = [];

  for ( let i = headerIdx + 1; i < grid.length; i++) {
    const cols = grid[1];
    if (cols.every((c) => c === "")) continue;
    const name = (cols[colName] || "").trim();
    if(!name) continue;
    validRows.push({ name });
  }
  return { validRows, errors };
}

/* 엑셀 호환 csv 파일로 다운로드 */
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

/* 자재 일괄 등록용 csv 양식 */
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

/* 거래처 일괄 등록용 csv */
export function downloadSampleClinicCsv() {
  const headers = ["거래처명_치과명(필수)"];
  const sampleRows = [
    ["서울탑치과의원"],
    ["연세바른치과"],
    ["강남미소치과병원"],
  ];

  downloadCsvFile("dental-stock-clinics-template.csv", headers, sampleRows);
}

/* 기공 의뢰 일괄 등록용 샘플 */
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
  const sampleRows = [
    ["", 25, 1, "홍길동 A4", "FULL ZIR", "16, 17", 2, "", "", "서울미소치과"],
    ["", 25, 2, "김영희 A3", "CA OSSTEM R", "36", 1, "", "", ""],
    ["", "", "", "김영희A3", "IMP FULL ZIR", "16, 15, 14", 3, "", "", ""],
  ];

  downloadCsvFile("dental-cases-sample-template.csv", headers, sampleRows);
}

/**
 * 한글 실명을 초성으로 변환, VITA 치아 쉐이드 코드(A1~D4, BL1~BL4, OM1~OM3)
 * 공백 유무와 무관하게 분리:
 * - "홍길동 A4" -> "ㅎㄱㄷ (A4)"
 * - "김영희A3" -> "ㄱㅇㅎ (A3)"
 * - "양삼산 A3.5" -> "ㅇㅅㅅ (A3.5)"
 */
export function getInitials(rawInput: string): string {
  if (!rawInput) return "";

  const trimmed = rawInput.trim();

  // 쉐이드 코드 매칭
  const shadeRegex = /(?:(?<=[가-힣\s(\[])|^)(?:[ABCD][1-4](?:\.5)?|BL[1-4]|OM[1-3])(?=$|[\s)\],])/gi;
  const matchedShades = trimmed.match(shadeRegex);
  const shades = matchedShades
    ? Array.from(new Set(matchedShades.map((s) => s.toUpperCase())))
    : [];

  // 환자명 추출
  const nameOnly = trimmed
    .replace(shadeRegex, "")
    .replace(/[()[\]]/g, "")
    .trim();

  const initials = [
    "ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ",
    "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ",
  ];

  const convertedName = nameOnly
    .split("")
    .map((char) => {
      const code = char.charCodeAt(0) - 44032;
      if (code >= 0 && code <= 11171) {
        return initials[Math.floor(code / 588)];
      }
      return char;
    })
    .join("")
    .replace(/\s+/g, " ")
    .trim();

  if (shades.length > 0) {
    return convertedName
      ? `${convertedName} (${shades.join(", ")})`
      : `(${shades.join(", ")})`;
  }

  return convertedName;
}

/**
 * 날짜 문자열 정규화 (YYYY-MM-DD)
 */
function normalizeDate(raw: string): string {
  const cleaned = raw.trim().replace(/[.\/]/g, "-");
  const now = new Date();
  const currentYear = String(now.getFullYear());
  const currentMonth = String(now.getMonth() + 1).padStart(2, "0");

  // 엑셀 날짜 시리얼 숫자 대응
  if (/^\d{5}$/.test(cleaned)) {
    const serial = Number(cleaned);
    if (serial > 30000 && serial < 70000) {
      const utcDays = Math.floor(serial - 25569);
      const date = new Date(utcDays * 86400 * 1000);
      const y = date.getUTCFullYear();
      const m = String(date.getUTCMonth() + 1).padStart(2, "0");
      const d = String(date.getUTCDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
  }

  // 일
  if (/^\d{1,2}$/.test(cleaned)) {
    const day = cleaned.padStart(2, "0");
    return `${currentYear}-${currentMonth}-${day}`;
  }

  const parts = cleaned.split("-").filter(Boolean);

  // 월-일
  if (parts.length === 2) {
    const [m, d] = parts;
    return `${currentYear}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }

  // 연-월-일 
  if (parts.length === 3) {
    const [y, m, d] = parts;
    const fullYear = y.length === 2 ? `20${y}` : y.padStart(4, "20");
    return `${fullYear}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }

  return cleaned;
}

/**
 * 사용자 기공 의뢰 엑셀(xlsx/json) 파싱 함수 (병합/생략된 완성일·치과명 자동 상속 지원)
 */
export function parseDentalCaseRows(
  rows: Record<string, unknown>[],
  defaultClinicName = "미지정 치과"
): BulkCaseInput[] {
  const validSourceRows = rows.filter((row) => row["품명"] && String(row["품명"]).trim() !== "");
  const firstClinicRow = validSourceRows.find(
    (row) => row["비고"] && String(row["비고"]).trim() !== ""
  );

  const todayStr = new Date().toISOString().slice(0, 10);
  let lastDueDate = todayStr;
  let lastClinicName = firstClinicRow
    ? String(firstClinicRow["비고"]).trim()
    : defaultClinicName;

  return validSourceRows.map((row, idx) => {
    const rawPatient = String(row["환자"] ?? "").trim();
    const rawDueDate = String(row["완성"] ?? "").trim();
    const rawClinic = String(row["비고"] ?? "").trim();

    if (rawDueDate) {
      lastDueDate = normalizeDate(rawDueDate);
    }
    if (rawClinic) {
      lastClinicName = rawClinic;
    }

    return {
      caseNumber: row["순번"] && String(row["순번"]).trim() !== ""
        ? String(row["순번"]).trim()
        : String(idx + 1),
      dueDate: lastDueDate,
      patientInit: rawPatient ? getInitials(rawPatient) : undefined,
      prosthesis: String(row["품명"]).trim(),
      toothNumber: row["치식"] ? String(row["치식"]).trim() : undefined,
      quantity: Number(row["수량"]) || 1,
      clinicName: lastClinicName,
    };
  });
}