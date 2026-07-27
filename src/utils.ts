import { Student } from "./types";

export interface GroupedMetrics {
  totalPrevisto: number;
  avaliadosD1: number;
  avaliadosD2: number;
  participacaoD1: number;
  participacaoD2: number;
  acertos: {
    HIST: number;
    ING: number;
    EDFIS: number;
    ER: number | null;
    GEO: number;
    CIEN: number;
    ARTE: number;
  };
}

export function calculateMetrics(students: Student[]): GroupedMetrics {
  const totalPrevisto = students.length;
  
  if (totalPrevisto === 0) {
    return {
      totalPrevisto: 0,
      avaliadosD1: 0,
      avaliadosD2: 0,
      participacaoD1: 0,
      participacaoD2: 0,
      acertos: {
        HIST: 0,
        ING: 0,
        EDFIS: 0,
        ER: 0,
        GEO: 0,
        CIEN: 0,
        ARTE: 0
      }
    };
  }

  const avaliadosD1 = students.filter(s => s.presencaD1).length;
  const avaliadosD2 = students.filter(s => s.presencaD2).length;

  const participacaoD1 = (avaliadosD1 / totalPrevisto) * 100;
  const participacaoD2 = (avaliadosD2 / totalPrevisto) * 100;

  // For subjects, sum correct answers divided by (total expected students * 10) * 100
  // Note: the prompt says "Caso o aluno falte... as questões valem 0".
  // This means the denominator is always (total students * 10) for the correct % calculation,
  // or equivalently, the average of all students' percentages where absent students have 0%.
  // Let's implement this exactly.
  
  let histSum = 0;
  let ingSum = 0;
  let edfisSum = 0;
  let erSum = 0;
  let erCount = 0;
  let erCountPresent = 0;
  let geoSum = 0;
  let cienSum = 0;
  let arteSum = 0;

  for (const s of students) {
    histSum += s.acertos.HIST;
    ingSum += s.acertos.ING;
    edfisSum += s.acertos.EDFIS;
    
    if (s.acertos.ER !== null) {
      erCount++;
      erSum += s.acertos.ER;
      if (s.presencaD1) {
        erCountPresent++;
      }
    }

    geoSum += s.acertos.GEO;
    cienSum += s.acertos.CIEN;
    arteSum += s.acertos.ARTE;
  }

  return {
    totalPrevisto,
    avaliadosD1,
    avaliadosD2,
    participacaoD1,
    participacaoD2,
    acertos: {
      HIST: avaliadosD1 > 0 ? (histSum / (avaliadosD1 * 10)) * 100 : 0,
      ING: avaliadosD1 > 0 ? (ingSum / (avaliadosD1 * 10)) * 100 : 0,
      EDFIS: avaliadosD1 > 0 ? (edfisSum / (avaliadosD1 * 10)) * 100 : 0,
      ER: erCount > 0 ? (erCountPresent > 0 ? (erSum / (erCountPresent * 10)) * 100 : 0) : null,
      GEO: avaliadosD2 > 0 ? (geoSum / (avaliadosD2 * 10)) * 100 : 0,
      CIEN: avaliadosD2 > 0 ? (cienSum / (avaliadosD2 * 10)) * 100 : 0,
      ARTE: avaliadosD2 > 0 ? (arteSum / (avaliadosD2 * 10)) * 100 : 0
    }
  };
}

// Convert subject code to human name
export const SUBJECT_NAMES: Record<string, string> = {
  HIST: "História",
  ING: "Inglês",
  EDFIS: "Educação Física",
  ER: "Ensino Religioso",
  GEO: "Geografia",
  CIEN: "Ciências",
  ARTE: "Arte"
};

// Colors associated with each subject
export const SUBJECT_COLORS: Record<string, string> = {
  HIST: "#f59e0b",  // Amber
  ING: "#3b82f6",   // Blue
  EDFIS: "#10b981", // Emerald
  ER: "#8b5cf6",    // Purple
  GEO: "#eab308",   // Yellow
  CIEN: "#06b6d4",  // Cyan
  ARTE: "#ec4899"   // Pink
};
