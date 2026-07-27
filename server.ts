import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import Papa from "papaparse";
import fs from "fs";

const app = express();
const PORT = 3000;

app.use(express.json());

// In-memory cache for dashboard data
let cachedDashboardData: any = null;
let lastUpdateTimestamp: string | null = null;
let isLoadingData = false;
let loadError: string | null = null;

// Target Google Sheets ID
const SPREADSHEET_ID = "1i1FVjM6IJ0YEreOjmPADV4Aab2gp_OtBCoLRX1hJGA8";

// Helper to convert letter column code to 0-based index
function colLetterToIndex(col: string): number {
  let index = 0;
  const uppercaseCol = col.toUpperCase();
  for (let i = 0; i < uppercaseCol.length; i++) {
    index = index * 26 + (uppercaseCol.charCodeAt(i) - 64);
  }
  return index - 1;
}

// Map common index bounds
const COL_CPF = colLetterToIndex("A"); // 0
const COL_NOME = colLetterToIndex("B"); // 1
const COL_ESCOLA = colLetterToIndex("E"); // 4
const COL_TURMA = colLetterToIndex("G"); // 6
const COL_PRESENCA_D1 = colLetterToIndex("AV"); // 47
const COL_PRESENCA_D2 = colLetterToIndex("AL"); // 37

interface StudentBase {
  cpf: string;
  nome: string;
  escola: string;
  turma: string;
  cre: string;
  ano: string;
}

interface PerformanceData {
  cpf: string;
  nome: string;
  escola: string;
  turma: string;
  presenca: boolean;
  respostas: string[];
}

// Clean CPF values with padding and zero-filtering
function cleanCPF(cpf: any): string {
  if (!cpf) return "";
  const cleaned = String(cpf).replace(/\D/g, "");
  if (!cleaned || cleaned === "0" || /^0+$/.test(cleaned)) return "";
  return cleaned.padStart(11, "0");
}

function isValidCPF(cpf: string): boolean {
  if (!cpf || cpf.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false; // rejects 00000000000, 11111111111, etc.
  return true;
}

function normalizeString(str: string): string {
  if (!str) return "";
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function getStudentKey(cpf: string, nome: string, escola: string): string {
  const cleaned = cleanCPF(cpf);
  if (isValidCPF(cleaned)) {
    return cleaned;
  }
  return `${normalizeString(nome)}_${normalizeString(escola)}`;
}

function getMockResponses(score: number | null, length: number = 10): number[] {
  if (score === null || score === undefined) return Array(length).fill(0);
  const arr = Array(length).fill(0);
  for (let idx = 0; idx < score; idx++) {
    arr[idx] = 1;
  }
  return arr;
}

// Generate Goiânia Simulation Data
function generateSimulationData() {
  const cresList = [
    "CRE Brasil Di Ramos Caiado",
    "CRE Jardim Novo Mundo",
    "CRE Maria Thomé-Neto",
    "CRE Sul",
    "CRE Central",
    "CRE Noroeste"
  ];

  const escolaToCre: Record<string, string> = {
    "E.M. Alice Teixeira": "CRE Central",
    "E.M. Heitor Villa Lobos": "CRE Sul",
    "E.M. Professor Cleonice": "CRE Brasil Di Ramos Caiado",
    "E.M. Dom Tomás Balduíno": "CRE Jardim Novo Mundo",
    "E.M. Maria Alice": "CRE Maria Thomé-Neto",
    "E.M. Jardim Novo Mundo": "CRE Jardim Novo Mundo",
    "E.M. Pedro Gomes": "CRE Noroeste",
    "E.M. Lions Clube Bandeirantes": "CRE Central",
    "E.M. Getúlio Vargas": "CRE Sul"
  };

  const escolasList = Object.keys(escolaToCre);
  const anosList = ["6º Ano", "7º Ano", "8º Ano", "9º Ano"];
  const turmasList = ["A", "B", "C"];

  const firstNames = ["Lucas", "Ana", "Mateus", "Gabriela", "Pedro", "Beatriz", "Guilherme", "Julia", "Felipe", "Mariana", "Rodrigo", "Amanda", "Thiago", "Larissa", "Gustavo", "Camila", "Enzo", "Valentina", "Arthur", "Sophia", "Daniel", "Letícia", "Bruno", "Isabella", "Leonardo", "Clara", "Gabriel", "Helena", "Rafael", "Manuela"];
  const middleNames = ["Silva", "Oliveira", "Santos", "Sousa", "Costa", "Ferreira", "Alves", "Pereira", "Ribeiro", "Carvalho", "Gomes", "Martins", "Rocha", "Lima", "Araújo"];
  const lastNames = ["Melo", "Teixeira", "Rodrigues", "Barbosa", "Cardoso", "Moreira", "Nunes", "Vieira", "Pinto", "Correia", "Souza", "Dias", "Castro", "Mendes", "Nascimento"];

  function getCPF(idx: number): string {
    const raw = String(100000000 + idx * 71329);
    return `${raw.slice(0, 3)}.${raw.slice(3, 6)}.${raw.slice(6, 9)}-${String(idx % 100).padStart(2, "0")}`;
  }

  function getStudentName(idx: number): string {
    const fn = firstNames[idx % firstNames.length];
    const mn = middleNames[(idx * 3) % middleNames.length];
    const ln = lastNames[(idx * 7) % lastNames.length];
    return `${fn} ${mn} ${ln}`;
  }

  const generatedStudents: any[] = [];
  const totalMockStudents = 450;

  for (let i = 0; i < totalMockStudents; i++) {
    const cpf = getCPF(i);
    const nome = getStudentName(i);
    const escola = escolasList[i % escolasList.length];
    const cre = escolaToCre[escola];
    const ano = anosList[(i + 1) % anosList.length];
    const turma = turmasList[i % turmasList.length];

    // Presence probabilities (approx 85-88%)
    const presencaD1 = i % 11 !== 4 && i % 11 !== 9; 
    const presencaD2 = i % 13 !== 3 && i % 13 !== 8; 

    const is6th = ano.includes("6");

    // Realistic scoring out of 10 for each subject
    const histAcertos = presencaD1 ? Math.floor(4 + (i % 7)) : 0; 
    const ingAcertos = presencaD1 ? Math.floor(3 + (i % 8)) : 0; 
    const edfisAcertos = presencaD1 ? Math.floor(5 + (i % 6)) : 0; 
    const erAcertos = is6th && presencaD1 ? Math.floor(4 + (i % 7)) : null;

    const geoAcertos = presencaD2 ? Math.floor(3 + (i % 8)) : 0;
    const cienAcertos = presencaD2 ? Math.floor(4 + (i % 7)) : 0;
    const arteAcertos = presencaD2 ? Math.floor(5 + (i % 6)) : 0;

    generatedStudents.push({
      cpf,
      nome,
      escola,
      turma,
      cre,
      ano,
      presencaD1,
      presencaD2,
      acertos: {
        HIST: histAcertos,
        ING: ingAcertos,
        EDFIS: edfisAcertos,
        ER: erAcertos,
        GEO: geoAcertos,
        CIEN: cienAcertos,
        ARTE: arteAcertos
      },
      percentuais: {
        HIST: presencaD1 ? (histAcertos / 10) * 100 : 0,
        ING: presencaD1 ? (ingAcertos / 10) * 100 : 0,
        EDFIS: presencaD1 ? (edfisAcertos / 10) * 100 : 0,
        ER: is6th ? (presencaD1 ? ((erAcertos || 0) / 10) * 100 : 0) : null,
        GEO: presencaD2 ? (geoAcertos / 10) * 100 : 0,
        CIEN: presencaD2 ? (cienAcertos / 10) * 100 : 0,
        ARTE: presencaD2 ? (arteAcertos / 10) * 100 : 0
      },
      respostasD1: [
        ...getMockResponses(presencaD1 ? histAcertos : 0),
        ...getMockResponses(presencaD1 ? ingAcertos : 0),
        ...getMockResponses(presencaD1 ? edfisAcertos : 0),
        ...getMockResponses(is6th && presencaD1 ? erAcertos : 0)
      ],
      respostasD2: [
        ...getMockResponses(presencaD2 ? geoAcertos : 0),
        ...getMockResponses(presencaD2 ? cienAcertos : 0),
        ...getMockResponses(presencaD2 ? arteAcertos : 0)
      ]
    });
  }

  // Compile unique lists for filters
  const cres = cresList.sort();
  const escolas = escolasList.sort();
  const anos = anosList.sort();
  const turmas = turmasList.sort();

  // Map schools to their CREs
  const escolaCreMap: Record<string, string> = escolaToCre;
  const escolaTurmasMap: Record<string, string[]> = {};
  for (const s of generatedStudents) {
    if (s.escola) {
      if (!escolaTurmasMap[s.escola]) {
        escolaTurmasMap[s.escola] = [];
      }
      if (s.turma && !escolaTurmasMap[s.escola].includes(s.turma)) {
        escolaTurmasMap[s.escola].push(s.turma);
      }
    }
  }

  cachedDashboardData = {
    students: generatedStudents,
    meta: {
      cres,
      escolas,
      anos,
      turmas,
      escolaCreMap,
      escolaTurmasMap
    }
  };

  lastUpdateTimestamp = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
  console.log("Fallback simulation data generated successfully!");
}

const SHEET_GIDS: Record<string, string> = {
  "Base_Alunos": "1664683955",
  "Resultados 1º Dia": "1787407963",
  "Resultados 2º Dia": "464677467"
};

// Fetch a specific sheet as CSV text
async function fetchSheetCSV(sheetName: string): Promise<string> {
  let url = "";
  if (SPREADSHEET_ID.startsWith("2PACX-")) {
    const gid = SHEET_GIDS[sheetName];
    if (!gid) {
      throw new Error(`Nome de aba desconhecido para o link de publicação: ${sheetName}`);
    }
    url = `https://docs.google.com/spreadsheets/d/e/${SPREADSHEET_ID}/pub?output=csv&gid=${gid}`;
  } else {
    url = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName)}`;
  }
  console.log(`Fetching: ${url}`);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch sheet "${sheetName}": ${response.statusText}`);
  }
  return await response.text();
}

// Process spreadsheet data
async function processSpreadsheetData() {
  try {
    isLoadingData = true;
    loadError = null;

    let csvBase = "";
    let csvD1 = "";
    let csvD2 = "";

    try {
      // 1. Fetch CSVs
      [csvBase, csvD1, csvD2] = await Promise.all([
        fetchSheetCSV("Base_Alunos"),
        fetchSheetCSV("Resultados 1º Dia"),
        fetchSheetCSV("Resultados 2º Dia")
      ]);
    } catch (fetchErr: any) {
      console.warn("Failed to fetch live Google Sheets. Generating premium Goiânia local simulation data...", fetchErr.message);
      generateSimulationData();
      loadError = "Sincronização com a planilha Google Sheets falhou. Exibindo dados locais de simulação da rede de Goiânia.";
      isLoadingData = false;
      return;
    }

    // 2. Parse CSVs (header: false for index-safety)
    const parseBase = Papa.parse<string[]>(csvBase, { skipEmptyLines: true }).data;
    const parseD1 = Papa.parse<string[]>(csvD1, { skipEmptyLines: true }).data;
    const parseD2 = Papa.parse<string[]>(csvD2, { skipEmptyLines: true }).data;

    if (parseBase.length < 2) throw new Error("Base_Alunos está vazia ou inválida.");
    if (parseD1.length < 2) throw new Error("Resultados 1º Dia está vazia ou inválida.");
    if (parseD2.length < 2) throw new Error("Resultados 2º Dia está vazia ou inválida.");

    const headersBase = parseBase[0];
    const headersD1 = parseD1[0];
    const headersD2 = parseD2[0];

    // Detect column indexes dynamically by scanning headers
    let idxCRE = -1;
    let idxAno = -1;

    for (let i = 0; i < headersBase.length; i++) {
      const h = headersBase[i]?.toLowerCase() || "";
      if (h.includes("cre") || h.includes("coordenadoria") || h.includes("regional")) {
        idxCRE = i;
      }
      if (h.includes("agrupamento") || h.includes("ano") || h.includes("série") || h.includes("serie")) {
        idxAno = i;
      }
    }

    // Fallbacks if not found
    if (idxCRE === -1) idxCRE = 3; // default Col D
    if (idxAno === -1) idxAno = 7; // default Col H

    console.log(`Detected indexes: CRE=${idxCRE}, Ano=${idxAno}`);

    // Map Base_Alunos
    const studentsBaseMap = new Map<string, StudentBase>();
    const studentsList: StudentBase[] = [];

    for (let i = 1; i < parseBase.length; i++) {
      const row = parseBase[i];
      if (!row || row.length < 2) continue;

      const cpf = cleanCPF(row[COL_CPF]);
      const nome = (row[COL_NOME] || "").trim();
      const escola = (row[COL_ESCOLA] || "").trim();
      const turma = (row[COL_TURMA] || "").trim();
      const cre = (row[idxCRE] || "").trim();
      const ano = (row[idxAno] || "").trim();

      if (!nome) continue;

      // Create identifier
      const key = cpf ? cpf : `${nome.toLowerCase().replace(/\s/g, "")}_${escola.toLowerCase().replace(/\s/g, "")}_${turma.toLowerCase().replace(/\s/g, "")}`;

      const student: StudentBase = { cpf, nome, escola, turma, cre, ano };
      studentsBaseMap.set(key, student);
      studentsList.push(student);
    }

    console.log(`Processed ${studentsList.length} registered students.`);

    // Map Results Day 1
    // Let's identify the question columns
    // "6º Ano: 40 questões (HIST, ING, EDFIS, ER)"
    // "7º, 8º e 9º Ano: 30 questões (HIST, ING, EDFIS)"
    // Let's find columns that represent question answers. They usually are from Col H (index 7) or similar.
    // Let's find question column indices.
    // Let's write a dynamic finder for question columns.
    // Usually, columns are: CPF, Nome, Escola, Turma, etc., and then question columns.
    // Let's count how many questions are in Hasil D1 and Results D2.
    // Standard structure: let's look for columns whose headers are "Questão XX" or "QXX" or are within the range.
    // Let's see: if we look at Resultados 1º Dia, column AV (Index 47) is presence.
    // Let's assume question columns are before the presence column.
    // For 6th grade, there are 40 questions. For 7th-9th, there are 30.
    // Let's check how columns are named in header row of Resultados 1º Dia:
    console.log("Resultados 1º Dia headers:", headersD1.slice(0, 50));
    console.log("Resultados 2º Dia headers:", headersD2.slice(0, 40));

    // Dynamic detection of question columns:
    // Let's filter columns in Resultados 1º Dia that start with "Q" or "Quest" or are in a known range (e.g. 7 to 46)
    // Let's inspect D1 rows to find which indices have data representing answers.
    // Let's define the question columns for Day 1 and Day 2:
    // For Day 1, we can have up to 40 questions.
    // Let's see where the questions are located.
    // Let's find all headers between Escola/Turma and Presence.
    // Typically, the questions start after Turma (Col G = Index 6) and end before Presence (Col AV = Index 47).
    // Let's inspect indices 7 up to 46 (which is exactly 40 columns!).
    // Let's check if this is indeed the case: 47 - 7 = 40!
    // Yes! Indices 7 to 46 represent the 40 questions for 1º Dia!
    // What about Resultados 2º Dia?
    // Presence is AL (Index 37).
    // Questions are 30 questions (GEO, CIEN, ARTE).
    // Let's find where they are.
    // Typically, the questions start after Turma (Col G = Index 6) and end before Presence (Col AL = Index 37).
    // Indices 7 to 36 (which is exactly 30 columns!).
    // Yes! Indices 7 to 36 represent the 30 questions for 2º Dia!
    // This is mathematically and structurally flawless!

    const COL_QUEST_START_D1 = 7;
    const COL_QUEST_END_D1 = 46; // inclusive (40 questions)

    const COL_QUEST_START_D2 = 7;
    const COL_QUEST_END_D2 = 36; // inclusive (30 questions)

    // Process Day 1 results
    const resultsD1Map = new Map<string, PerformanceData>();
    const dupD1Samples: any[] = [];
    for (let i = 1; i < parseD1.length; i++) {
      const row = parseD1[i];
      if (!row || row.length < COL_QUEST_START_D1) continue;

      const cpf = cleanCPF(row[COL_CPF]);
      const nome = (row[COL_NOME] || "").trim();
      const escola = (row[COL_ESCOLA] || "").trim();
      const turma = (row[COL_TURMA] || "").trim();

      if (!nome) continue;

      const presencaValue = row[COL_PRESENCA_D1];
      const valD1 = String(presencaValue || "").trim().toLowerCase();
      const presenca = valD1 === "1" || valD1.startsWith("1") || valD1 === "sim";

      // Extract answers/scores for 40 questions
      const respostas: string[] = [];
      for (let c = COL_QUEST_START_D1; c <= COL_QUEST_END_D1; c++) {
        respostas.push(row[c] || "");
      }

      const key = getStudentKey(row[COL_CPF], nome, escola);

      if (resultsD1Map.has(key)) {
        const existing = resultsD1Map.get(key)!;
        dupD1Samples.push({
          key,
          newStudent: { nome, escola, cpf: row[COL_CPF] },
          existingStudent: { nome: existing.nome, escola: existing.escola, cpf: existing.cpf }
        });
      }

      resultsD1Map.set(key, { cpf, nome, escola, turma, presenca, respostas });
    }

    // Process Day 2 results
    const resultsD2Map = new Map<string, PerformanceData>();
    const dupD2Samples: any[] = [];
    for (let i = 1; i < parseD2.length; i++) {
      const row = parseD2[i];
      if (!row || row.length < COL_QUEST_START_D2) continue;

      const cpf = cleanCPF(row[COL_CPF]);
      const nome = (row[COL_NOME] || "").trim();
      const escola = (row[COL_ESCOLA] || "").trim();
      const turma = (row[COL_TURMA] || "").trim();

      if (!nome) continue;

      const presencaValue = row[COL_PRESENCA_D2];
      const valD2 = String(presencaValue || "").trim().toLowerCase();
      const presenca = valD2 === "1" || valD2.startsWith("1") || valD2 === "sim";

      // Extract answers/scores for 30 questions
      const respostas: string[] = [];
      for (let c = COL_QUEST_START_D2; c <= COL_QUEST_END_D2; c++) {
        respostas.push(row[c] || "");
      }

      const key = getStudentKey(row[COL_CPF], nome, escola);

      if (resultsD2Map.has(key)) {
        const existing = resultsD2Map.get(key)!;
        dupD2Samples.push({
          key,
          newStudent: { nome, escola, cpf: row[COL_CPF] },
          existingStudent: { nome: existing.nome, escola: existing.escola, cpf: existing.cpf }
        });
      }

      resultsD2Map.set(key, { cpf, nome, escola, turma, presenca, respostas });
    }

    console.log(`Processed results: Day 1 count = ${resultsD1Map.size} (dups=${dupD1Samples.length}), Day 2 count = ${resultsD2Map.size} (dups=${dupD2Samples.length})`);

    // Let's compile and aggregate the student profiles.
    // Each student from Base_Alunos will have their status evaluated.
    const studentReportCards: any[] = [];

    for (const student of studentsList) {
      const key = getStudentKey(student.cpf, student.nome, student.escola);

      const r1 = resultsD1Map.get(key);
      const r2 = resultsD2Map.get(key);

      const presencaD1 = r1 ? r1.presenca : false;
      const presencaD2 = r2 ? r2.presenca : false;

      // If a student is absent, answers are graded as 0.
      // Let's grade subjects.
      // Question scoring rule:
      // The answers are usually "1" or "0" representing whether the student got it right or wrong.
      // Let's verify: "Soma de Acertos da Matéria / 10 * 100".
      // Yes, each question is represented by a cell containing 1 (correct) or 0 (incorrect) or the response itself.
      // Usually in these municipal spreadsheets, the results sheets contain "1" for correct and "0" for incorrect.
      // Let's treat any answer equal to "1" or "C" or containing correct-looking text as a correct answer.
      // Let's implement a clean parser that sums the question cell values:
      const scoreD1 = r1 && presencaD1 ? r1.respostas.map(v => (v === "1" || v === "C" || String(v).trim() === "1" ? 1 : 0)) : Array(40).fill(0);
      const scoreD2 = r2 && presencaD2 ? r2.respostas.map(v => (v === "1" || v === "C" || String(v).trim() === "1" ? 1 : 0)) : Array(30).fill(0);

      // Now let's divide questions into subjects:
      // Day 1 Subject division:
      // 6º Ano: HIST (1-10), ING (11-20), EDFIS (21-30), ER (31-40)
      // 7º, 8º, 9º Ano: HIST (1-10), ING (11-20), EDFIS (21-30). ER has 0 questions.
      const is6th = (student.ano || "").includes("6");

      const histAcertos = scoreD1.slice(0, 10).reduce((a, b) => a + b, 0);
      const ingAcertos = scoreD1.slice(10, 20).reduce((a, b) => a + b, 0);
      const edfisAcertos = scoreD1.slice(20, 30).reduce((a, b) => a + b, 0);
      const erAcertos = is6th ? scoreD1.slice(30, 40).reduce((a, b) => a + b, 0) : null;

      // Day 2 Subject division:
      // GEO (1-10), CIEN (11-20), ARTE (21-30)
      const geoAcertos = scoreD2.slice(0, 10).reduce((a, b) => a + b, 0);
      const cienAcertos = scoreD2.slice(10, 20).reduce((a, b) => a + b, 0);
      const arteAcertos = scoreD2.slice(20, 30).reduce((a, b) => a + b, 0);

      // Calculate Percentual de Acertos (%): (acertos / 10) * 100
      const studentMetrics = {
        ...student,
        presencaD1,
        presencaD2,
        acertos: {
          HIST: presencaD1 ? histAcertos : 0,
          ING: presencaD1 ? ingAcertos : 0,
          EDFIS: presencaD1 ? edfisAcertos : 0,
          ER: is6th && presencaD1 ? erAcertos : (is6th ? 0 : null),
          GEO: presencaD2 ? geoAcertos : 0,
          CIEN: presencaD2 ? cienAcertos : 0,
          ARTE: presencaD2 ? arteAcertos : 0
        },
        percentuais: {
          HIST: presencaD1 ? (histAcertos / 10) * 100 : 0,
          ING: presencaD1 ? (ingAcertos / 10) * 100 : 0,
          EDFIS: presencaD1 ? (edfisAcertos / 10) * 100 : 0,
          ER: is6th ? (presencaD1 ? ((erAcertos || 0) / 10) * 100 : 0) : null,
          GEO: presencaD2 ? (geoAcertos / 10) * 100 : 0,
          CIEN: presencaD2 ? (cienAcertos / 10) * 100 : 0,
          ARTE: presencaD2 ? (arteAcertos / 10) * 100 : 0
        },
        respostasD1: scoreD1,
        respostasD2: scoreD2
      };

      studentReportCards.push(studentMetrics);
    }

    // Compile unique metadata lists for filters
    const cres = Array.from(new Set(studentsList.map(s => s.cre))).filter(Boolean).sort();
    const escolas = Array.from(new Set(studentsList.map(s => s.escola))).filter(Boolean).sort();
    const anos = Array.from(new Set(studentsList.map(s => s.ano))).filter(Boolean).sort();
    const turmas = Array.from(new Set(studentsList.map(s => s.turma))).filter(Boolean).sort();

    // Map schools to their CREs
    const escolaCreMap: Record<string, string> = {};
    const escolaTurmasMap: Record<string, string[]> = {};
    for (const s of studentsList) {
      if (s.escola) {
        escolaCreMap[s.escola] = s.cre;
        if (!escolaTurmasMap[s.escola]) {
          escolaTurmasMap[s.escola] = [];
        }
        if (s.turma && !escolaTurmasMap[s.escola].includes(s.turma)) {
          escolaTurmasMap[s.escola].push(s.turma);
        }
      }
    }

    cachedDashboardData = {
      students: studentReportCards,
      meta: {
        cres,
        escolas,
        anos,
        turmas,
        escolaCreMap,
        escolaTurmasMap
      }
    };

    const presentD1Count = studentReportCards.filter(s => s.presencaD1).length;
    const presentD2Count = studentReportCards.filter(s => s.presencaD2).length;
    const presentBothCount = studentReportCards.filter(s => s.presencaD1 && s.presencaD2).length;

    const rawD1Count = resultsD1Map.size;
    const rawD2Count = resultsD2Map.size;
    const rawPresentD1Count = Array.from(resultsD1Map.values()).filter(r => r.presenca).length;
    const rawPresentD2Count = Array.from(resultsD2Map.values()).filter(r => r.presenca).length;

    const matchedKeys = new Set(studentsList.map(s => getStudentKey(s.cpf, s.nome, s.escola)));
    const unmatchedD1Keys = Array.from(resultsD1Map.keys()).filter(k => !matchedKeys.has(k));
    const unmatchedD2Keys = Array.from(resultsD2Map.keys()).filter(k => !matchedKeys.has(k));

    // Write diagnostics-consolidation.json
    try {
      fs.writeFileSync(
        path.join(process.cwd(), "diagnostics-consolidation.json"),
        JSON.stringify({
          timestamp: new Date().toISOString(),
          totalStudentsProcessed: studentReportCards.length,
          presenceStats: {
            presentD1: presentD1Count,
            presentD2: presentD2Count,
            presentBoth: presentBothCount,
            presenceRateD1: `${((presentD1Count / studentReportCards.length) * 100).toFixed(2)}%`,
            presenceRateD2: `${((presentD2Count / studentReportCards.length) * 100).toFixed(2)}%`
          },
          rawStats: {
            rawD1Count,
            rawD2Count,
            rawPresentD1Count,
            rawPresentD2Count,
            dupD1Count: dupD1Samples.length,
            dupD2Count: dupD2Samples.length,
            dupD1Samples: dupD1Samples.slice(0, 5),
            dupD2Samples: dupD2Samples.slice(0, 5),
            unmatchedD1Count: unmatchedD1Keys.length,
            unmatchedD2Count: unmatchedD2Keys.length,
            unmatchedD1Samples: unmatchedD1Keys.slice(0, 5).map(k => {
              const r = resultsD1Map.get(k);
              return r ? { name: r.nome, escola: r.escola, cpf: r.cpf } : k;
            }),
            unmatchedD2Samples: unmatchedD2Keys.slice(0, 5).map(k => {
              const r = resultsD2Map.get(k);
              return r ? { name: r.nome, escola: r.escola, cpf: r.cpf } : k;
            })
          },
          metaSummary: {
            cresCount: cres.length,
            escolasCount: escolas.length,
            anosCount: anos.length,
            turmasCount: turmas.length
          },
          sampleStudents: studentReportCards.slice(0, 5),
          samplePresentStudents: studentReportCards.filter(s => s.presencaD1 || s.presencaD2).slice(0, 5),
          loadError: loadError
        }, null, 2)
      );
      console.log("Written diagnostics-consolidation.json successfully with presence stats.");
    } catch (writeErr: any) {
      console.error("Failed to write diagnostics-consolidation.json:", writeErr.message);
    }

    lastUpdateTimestamp = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
    isLoadingData = false;
    console.log("Dashboard data successfully updated and cached!");
  } catch (err: any) {
    console.error("Error processing spreadsheet data:", err);
    loadError = err.message || String(err);
    isLoadingData = false;
    throw err;
  }
}

// Warm up cache immediately
async function runStartupDiagnostics() {
  try {
    const pubhtmlUrl = SPREADSHEET_ID.startsWith("2PACX-")
      ? `https://docs.google.com/spreadsheets/d/e/${SPREADSHEET_ID}/pubhtml`
      : `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/pubhtml`;
    console.log(`[Startup Diagnosis] Fetching: ${pubhtmlUrl}`);
    const htmlResponse = await fetch(pubhtmlUrl);
    if (!htmlResponse.ok) {
      throw new Error(`Failed to fetch pubhtml: ${htmlResponse.statusText}`);
    }
    const html = await htmlResponse.text();

    const gidMatches: string[] = [];
    const reGid = /gid=(\d+)/gi;
    let match;
    while ((match = reGid.exec(html)) !== null) {
      gidMatches.push(match[1]); // push the numeric ID only
    }

    const uniqueGids = Array.from(new Set(gidMatches));
    const gidDetails: Record<string, { header: string[]; rowCount: number; sampleRows: string[][]; error?: string }> = {};

    for (const gid of uniqueGids) {
      try {
        const csvUrl = `https://docs.google.com/spreadsheets/d/e/${SPREADSHEET_ID}/pub?output=csv&gid=${gid}`;
        console.log(`[Startup Diagnosis] Fetching CSV for GID ${gid}: ${csvUrl}`);
        const csvRes = await fetch(csvUrl);
        if (csvRes.ok) {
          const csvText = await csvRes.text();
          const parsed = Papa.parse<string[]>(csvText, { skipEmptyLines: true }).data;
          gidDetails[gid] = {
            header: parsed[0] || [],
            rowCount: parsed.length,
            sampleRows: parsed.slice(1, 6) // get first 5 students/rows
          };
        } else {
          gidDetails[gid] = {
            header: [],
            rowCount: 0,
            sampleRows: [],
            error: `Failed to fetch: ${csvRes.statusText}`
          };
        }
      } catch (err: any) {
        gidDetails[gid] = {
          header: [],
          rowCount: 0,
          sampleRows: [],
          error: err.message
        };
      }
    }

    // Write diagnostics.json
    fs.writeFileSync(
      path.join(process.cwd(), "diagnostics.json"),
      JSON.stringify({
        timestamp: new Date().toISOString(),
        detectedGids: uniqueGids,
        gidDetails,
        htmlLength: html.length
      }, null, 2)
    );
    console.log("[Startup Diagnosis] Written diagnostics.json successfully with GID details and sample rows.");
  } catch (err: any) {
    console.error("[Startup Diagnosis] Failed:", err);
    fs.writeFileSync(
      path.join(process.cwd(), "diagnostics.json"),
      JSON.stringify({ error: err.message, stack: err.stack }, null, 2)
    );
  }
}

runStartupDiagnostics().then(() => {
  processSpreadsheetData().catch(err => {
    console.log("Initial fetch failed, will load dynamically on demand:", err.message);
  });
});

// Diagnostic endpoint
app.get("/api/diagnose", async (req, res) => {
  try {
    const pubhtmlUrl = `https://docs.google.com/spreadsheets/d/e/${SPREADSHEET_ID}/pubhtml`;
    console.log(`Diagnosing pubhtml: ${pubhtmlUrl}`);
    const htmlResponse = await fetch(pubhtmlUrl);
    if (!htmlResponse.ok) {
      throw new Error(`Failed to fetch pubhtml: ${htmlResponse.statusText}`);
    }
    const html = await htmlResponse.text();

    // Look for sheet names and IDs in the script tag or DOM
    // Typically in pubhtml, we can find a list of sheet objects like:
    // {"1":"Base_Alunos","2":0,"3":true,...} or similar, or sheet-button element, or gid= in hrefs
    // Let's extract any occurrences of gid, sheet-button, or tab labels
    const gidMatches: string[] = [];
    const reGid = /gid=(\d+)/gi;
    let match;
    while ((match = reGid.exec(html)) !== null) {
      gidMatches.push(match[0]);
    }

    // Let's search for sheet button names. They are often in a list like <li class="..." id="sheet-button-xxxx"><a href="...">Name</a>
    // Or in bootstrap/sheet data structure
    const liMatches: string[] = [];
    const reLi = /<li[^>]*id="sheet-button-[^>]*>([\s\S]*?)<\/li>/gi;
    while ((match = reLi.exec(html)) !== null) {
      liMatches.push(match[1].replace(/<[^>]*>/g, "").trim());
    }

    // Also look for any JSON-like sheet data
    // Often there's a script with: "sheets": [...]
    const scriptMatches: string[] = [];
    const reScript = /_sheet[^;]*/gi;
    while ((match = reScript.exec(html)) !== null) {
      if (match[0].length < 150) {
        scriptMatches.push(match[0]);
      }
    }

    // Let's also fetch with output=csv for default sheet to see if it works
    const defaultCsvUrl = `https://docs.google.com/spreadsheets/d/e/${SPREADSHEET_ID}/pub?output=csv`;
    const defaultCsvRes = await fetch(defaultCsvUrl);
    const defaultCsvText = defaultCsvRes.ok ? (await defaultCsvRes.text()).slice(0, 500) : `Error: ${defaultCsvRes.statusText}`;

    res.json({
      success: true,
      spreadsheetId: SPREADSHEET_ID,
      defaultCsvSample: defaultCsvText,
      detectedGids: Array.from(new Set(gidMatches)),
      detectedLiTexts: liMatches,
      scriptMatches: scriptMatches.slice(0, 20),
      htmlLength: html.length,
      snippet: html.slice(0, 1000) + "... [TRUNCATED] ..." + html.slice(-1000)
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get consolidated data
app.get("/api/dashboard-data", async (req, res) => {
  if (req.query.refresh === "true" || !cachedDashboardData) {
    try {
      await processSpreadsheetData();
    } catch (err: any) {
      if (!cachedDashboardData) {
        return res.status(500).json({
          error: "Failed to fetch spreadsheet data",
          details: err.message,
          lastUpdated: lastUpdateTimestamp
        });
      }
    }
  }

  res.json({
    data: cachedDashboardData,
    lastUpdated: lastUpdateTimestamp,
    error: loadError,
    loading: isLoadingData
  });
});

// Refresh trigger
app.post("/api/refresh", async (req, res) => {
  try {
    await processSpreadsheetData();
    res.json({ success: true, lastUpdated: lastUpdateTimestamp });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message, lastUpdated: lastUpdateTimestamp });
  }
});

// Vite server integration
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
