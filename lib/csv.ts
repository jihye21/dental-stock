import { BulkCaseInput } from "@/types/inventory";

export interface ParsedDentalCaseRow extends BulkCaseInput {
  rawPatient?: string;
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

/**
 * 실전 기공 의뢰 CSV 문자열 파싱 (병합/생략된 완성일·치과명 자동 상속 지원)
 * 헤더 순서: 순번, 접수, 완성, 환자, 품명, 치식, 수량, 기공단가, 합계, 비고(치과명)
 */
export function parseDentalCaseCsv(
  csvText: string,
  defaultClinicName = "미지정 치과"
): {
  validRows: ParsedDentalCaseRow[];
  errors: string[];
} {
  const cleanText = csvText.replace(/^\uFEFF/, "").trim();
  const lines = cleanText.split(/\r?\n/);

  if (lines.length < 2) {
    return {
      validRows: [],
      errors: ["데이터가 없습니다. 최소 1개 이상의 의뢰 내역이 필요합니다."],
    };
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.trim());
  const idxSeq = headers.findIndex((h) => h.includes("순번"));
  const idxDue = headers.findIndex((h) => h.includes("완성"));
  const idxPatient = headers.findIndex((h) => h.includes("환자"));
  const idxProsthesis = headers.findIndex((h) => h.includes("품명"));
  const idxTooth = headers.findIndex((h) => h.includes("치식"));
  const idxQty = headers.findIndex((h) => h.includes("수량"));
  const idxClinic = headers.findIndex((h) => h.includes("비고") || h.includes("치과"));

  const colSeq = idxSeq !== -1 ? idxSeq : 0;
  const colDue = idxDue !== -1 ? idxDue : 2;
  const colPatient = idxPatient !== -1 ? idxPatient : 3;
  const colProsthesis = idxProsthesis !== -1 ? idxProsthesis : 4;
  const colTooth = idxTooth !== -1 ? idxTooth : 5;
  const colQty = idxQty !== -1 ? idxQty : 6;
  const colClinic = idxClinic !== -1 ? idxClinic : 9;

  interface RawRow {
    rowNum: number;
    caseNumber: string;
    rawDueDate: string;
    rawPatient: string;
    prosthesis: string;
    toothNumber: string;
    rawQty: string;
    clinicName: string;
  }

  const extractedRows: RawRow[] = [];
  let firstFoundClinic = "";

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    if (cols.every((c) => c.trim() === "")) continue;

    const prosthesis = (cols[colProsthesis] || "").trim();
    const rawPatient = (cols[colPatient] || "").trim();
    const clinicName = (cols[colClinic] || "").trim();

    if (clinicName && !firstFoundClinic) {
      firstFoundClinic = clinicName;
    }

    if (!prosthesis && !rawPatient) continue;

    extractedRows.push({
      rowNum: i + 1,
      caseNumber: (cols[colSeq] || "").trim(),
      rawDueDate: (cols[colDue] || "").trim(),
      rawPatient,
      prosthesis,
      toothNumber: (cols[colTooth] || "").trim(),
      rawQty: (cols[colQty] || "1").replace(/,/g, "").trim(),
      clinicName,
    });
  }

  const validRows: ParsedDentalCaseRow[] = [];
  const errors: string[] = [];
  const todayStr = new Date().toISOString().slice(0, 10);

  let lastDueDate = todayStr;
  let lastClinicName = firstFoundClinic || defaultClinicName;

  extractedRows.forEach((row, idx) => {
    if (!row.prosthesis) {
      errors.push(`${row.rowNum}행: 품명(보철종류)이 비어 있습니다.`);
      return;
    }

    const quantity = Number(row.rawQty);
    if (isNaN(quantity) || quantity <= 0) {
      errors.push(`${row.rowNum}행 (${row.prosthesis}): 수량은 최소 1 이상의 숫자여야 합니다.`);
      return;
    }

    if (row.rawDueDate) {
      lastDueDate = normalizeDate(row.rawDueDate);
    }
    if (row.clinicName) {
      lastClinicName = row.clinicName;
    }

    validRows.push({
      caseNumber: row.caseNumber || String(idx + 1),
      dueDate: lastDueDate,
      rawPatient: row.rawPatient || undefined,
      patientInit: row.rawPatient ? getInitials(row.rawPatient) : undefined,
      prosthesis: row.prosthesis,
      toothNumber: row.toothNumber || undefined,
      quantity: Math.floor(quantity),
      clinicName: lastClinicName,
    });
  });

  return { validRows, errors };
}
/**
 * 기공 의뢰 일괄 등록용 샘플 CSV 양식 다운로드
 */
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