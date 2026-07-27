import { useState, useMemo, useEffect } from "react";
import { Student, MetaData } from "../types";
import { SUBJECT_NAMES, SUBJECT_COLORS } from "../utils";
import SearchableMultiSelect from "./SearchableMultiSelect";
import { HelpCircle, Users, CheckCircle, Table, Filter, Award, Check, FileText, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import skillsDataRaw from "../skills_data.json";

interface QuestionSkillsViewProps {
  students: Student[];
  meta: MetaData;
}

interface YearStat {
  totalStudents: number;
  presentStudents: number;
  questions: Array<{
    question: string;
    correctCount: number;
    maxPossible: number;
    pct: number;
    skill: string;
  }>;
  averageRendimento: number;
}

const skillsData = skillsDataRaw as Record<string, Record<string, string>>;

const SUBJECTS = [
  { id: "HIST", name: "História" },
  { id: "ING", name: "Inglês" },
  { id: "EDFIS", name: "Educação Física" },
  { id: "ER", name: "Ensino Religioso" },
  { id: "GEO", name: "Geografia" },
  { id: "CIEN", name: "Ciências" },
  { id: "ARTE", name: "Arte" }
];

export default function QuestionSkillsView({ students, meta }: QuestionSkillsViewProps) {
  // Filter States
  const [selectedCres, setSelectedCres] = useState<string[]>([]);
  const [selectedEscolas, setSelectedEscolas] = useState<string[]>([]);
  const [selectedAnos, setSelectedAnos] = useState<string[]>([]);
  const [selectedTurmas, setSelectedTurmas] = useState<string[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<string>("HIST");

  // Cascading logic:
  // 1. Schools are filtered by selected CREs
  const availableEscolas = useMemo(() => {
    if (selectedCres.length === 0) return meta.escolas;
    return meta.escolas.filter(escola => selectedCres.includes(meta.escolaCreMap[escola]));
  }, [meta.escolas, meta.escolaCreMap, selectedCres]);

  // 2. Years (Agrupamentos) are filtered by selected schools
  const availableAnos = useMemo(() => {
    if (selectedEscolas.length === 0) {
      if (selectedCres.length === 0) return meta.anos;
      const allowedSchools = meta.escolas.filter(escola => selectedCres.includes(meta.escolaCreMap[escola]));
      const schoolSet = new Set(allowedSchools);
      const anosSet = new Set<string>();
      for (const s of students) {
        if (s.escola && schoolSet.has(s.escola) && s.ano) {
          anosSet.add(s.ano);
        }
      }
      return meta.anos.filter(ano => anosSet.has(ano));
    }
    
    const schoolSet = new Set(selectedEscolas);
    const anosSet = new Set<string>();
    for (const s of students) {
      if (s.escola && schoolSet.has(s.escola) && s.ano) {
        anosSet.add(s.ano);
      }
    }
    return meta.anos.filter(ano => anosSet.has(ano));
  }, [meta.anos, meta.escolas, meta.escolaCreMap, selectedCres, selectedEscolas, students]);

  // 3. Classes (Turmas) are filtered by selected schools and years
  const availableTurmas = useMemo(() => {
    const hasCres = selectedCres.length > 0;
    const hasEscolas = selectedEscolas.length > 0;
    const hasAnos = selectedAnos.length > 0;
    
    if (!hasCres && !hasEscolas && !hasAnos) return meta.turmas;
    
    const turmasSet = new Set<string>();
    for (const s of students) {
      if (s.escola && s.ano && s.turma) {
        const creMatch = !hasCres || selectedCres.includes(s.cre);
        const schoolMatch = !hasEscolas || selectedEscolas.includes(s.escola);
        const anoMatch = !hasAnos || selectedAnos.includes(s.ano);
        if (creMatch && schoolMatch && anoMatch) {
          turmasSet.add(s.turma);
        }
      }
    }
    return meta.turmas.filter(turma => turmasSet.has(turma));
  }, [meta.turmas, selectedCres, selectedEscolas, selectedAnos, students]);

  // Cleanup effects for cascading selections
  useEffect(() => {
    setSelectedEscolas(prev => prev.filter(e => availableEscolas.includes(e)));
  }, [availableEscolas]);

  useEffect(() => {
    setSelectedAnos(prev => prev.filter(a => availableAnos.includes(a)));
  }, [availableAnos]);

  useEffect(() => {
    setSelectedTurmas(prev => prev.filter(t => availableTurmas.includes(t)));
  }, [availableTurmas]);

  // Filter students based on current selections
  const filteredStudents = useMemo(() => {
    return students.filter(s => {
      if (selectedCres.length > 0 && !selectedCres.includes(s.cre)) return false;
      if (selectedEscolas.length > 0 && !selectedEscolas.includes(s.escola)) return false;
      if (selectedAnos.length > 0 && !selectedAnos.includes(s.ano)) return false;
      if (selectedTurmas.length > 0 && !selectedTurmas.includes(s.turma)) return false;
      return true;
    });
  }, [students, selectedCres, selectedEscolas, selectedAnos, selectedTurmas]);

  // List of active years based on selectedYears (or all available if none selected)
  const activeYears = useMemo(() => {
    const yearsToInclude = selectedAnos.length > 0 ? selectedAnos : availableAnos;
    // Only include years that actually have students in the filtered scope
    return yearsToInclude.filter(ano => filteredStudents.some(s => s.ano === ano));
  }, [selectedAnos, availableAnos, filteredStudents]);

  // Question ranges and naming config
  const questionConfig = useMemo(() => {
    switch (selectedSubject) {
      case "HIST":
        return { day: 1, startIdx: 0, prefix: "HIST" };
      case "ING":
        return { day: 1, startIdx: 10, prefix: "ING" };
      case "EDFIS":
        return { day: 1, startIdx: 20, prefix: "EDFIS" };
      case "ER":
        return { day: 1, startIdx: 30, prefix: "ER" };
      case "GEO":
        return { day: 2, startIdx: 0, prefix: "GEO" };
      case "CIEN":
        return { day: 2, startIdx: 10, prefix: "CIEN" };
      case "ARTE":
        return { day: 2, startIdx: 20, prefix: "ARTE" };
      default:
        return { day: 1, startIdx: 0, prefix: "HIST" };
    }
  }, [selectedSubject]);

  // Build the metrics dataset grouped by Year/Agrupamento
  const yearlyQuestionStats = useMemo(() => {
    const { day, startIdx, prefix } = questionConfig;
    const resultsByYear: Record<string, YearStat> = {};

    for (const year of activeYears) {
      // Ensino Religioso (ER) only exists for 6º Ano. For other years, skip ER
      const yearDigits = year.replace(/\D/g, "");
      if (selectedSubject === "ER" && yearDigits !== "6") {
        continue;
      }

      const studentsInYear = filteredStudents.filter(s => s.ano === year);
      const isDay1 = ["HIST", "ING", "EDFIS", "ER"].includes(selectedSubject);
      const presentInYear = studentsInYear.filter(s => isDay1 ? s.presencaD1 : s.presencaD2);

      const totalStudents = studentsInYear.length;
      const presentStudents = presentInYear.length;
      const questionsList = [];

      for (let q = 1; q <= 10; q++) {
        const absoluteQ = startIdx + q;
        const qLabel = `${prefix}_${String(absoluteQ).padStart(2, "0")}`;
        const idxInResponses = startIdx + q - 1;

        let correctCount = 0;
        for (const s of presentInYear) {
          const respArray = day === 1 ? s.respostasD1 : s.respostasD2;
          if (respArray && respArray[idxInResponses] === 1) {
            correctCount++;
          }
        }

        const maxPossible = presentStudents;
        const pct = maxPossible > 0 ? (correctCount / maxPossible) * 100 : 0;

        // Retrieve skill text from skillsData using a highly robust digit-matching approach
        const yearDigits = year.replace(/\D/g, "");
        const yearKey = Object.keys(skillsData).find(
          k => {
            const kDigits = k.replace(/\D/g, "");
            if (yearDigits && kDigits && yearDigits === kDigits) return true;
            return k.toLowerCase().trim() === year.toLowerCase().trim();
          }
        ) || year;
        const skillText = skillsData[yearKey]?.[qLabel] || "Habilidade não cadastrada.";

        questionsList.push({
          question: qLabel,
          correctCount,
          maxPossible,
          pct: Number(pct.toFixed(1)),
          skill: skillText
        });
      }

      const sumPct = questionsList.reduce((acc, curr) => acc + curr.pct, 0);
      const averageRendimento = questionsList.length > 0 ? Number((sumPct / questionsList.length).toFixed(1)) : 0;

      resultsByYear[year] = {
        totalStudents,
        presentStudents,
        questions: questionsList,
        averageRendimento
      };
    }

    return resultsByYear;
  }, [activeYears, filteredStudents, selectedSubject, questionConfig]);

  const subjectColor = SUBJECT_COLORS[selectedSubject] || "#6366f1";

  return (
    <div className="flex flex-col gap-6 animate-fade-in" id="question-skills-view-root">
      
      {/* Intro Header */}
      <div className="flex flex-col gap-1.5">
        <h2 className="text-xl font-black tracking-tight text-slate-800 flex items-center gap-2">
          <Table className="w-6 h-6 text-slate-700" />
          Acertos por questão/habilidade
        </h2>
        <p className="text-sm text-slate-500 font-medium">
          Monitore o desempenho de cada agrupamento associando as taxas de acerto diretamente aos descritores de habilidades oficiais.
        </p>
      </div>

      {/* Cascading Filter Panel */}
      <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-4">
        <div className="flex items-center gap-2 text-slate-700 font-bold text-sm border-b border-slate-100 pb-3">
          <Filter className="w-4 h-4 text-slate-400" />
          <span>Filtros de Seleção Hierárquicos</span>
          <span className="text-xs text-slate-400 font-normal ml-auto">(Filtros cumulativos inteligentes)</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SearchableMultiSelect
            label="Coordenadoria Regional (CRE)"
            placeholder="Todas as CREs"
            options={meta.cres}
            value={selectedCres}
            onChange={setSelectedCres}
          />
          <SearchableMultiSelect
            label="Unidade Escolar"
            placeholder="Todas as Escolas"
            options={availableEscolas}
            value={selectedEscolas}
            onChange={setSelectedEscolas}
            disabled={availableEscolas.length === 0}
          />
          <SearchableMultiSelect
            label="Agrupamento / Ano Final"
            placeholder="Todos os Anos"
            options={availableAnos}
            value={selectedAnos}
            onChange={setSelectedAnos}
            disabled={availableAnos.length === 0}
          />
          <SearchableMultiSelect
            label="Turma"
            placeholder="Todas as Turmas"
            options={availableTurmas}
            value={selectedTurmas}
            onChange={setSelectedTurmas}
            disabled={availableTurmas.length === 0}
          />
        </div>
      </div>

      {/* Componente Curricular Single Selection Slider */}
      <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-4">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          Componente Curricular (Escolha um por vez)
        </span>
        
        <div className="flex flex-wrap gap-2">
          {SUBJECTS.map((sub) => {
            const isSelected = selectedSubject === sub.id;
            const subColor = SUBJECT_COLORS[sub.id] || "#6366f1";
            
            return (
              <button
                key={sub.id}
                onClick={() => setSelectedSubject(sub.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all relative border focus:outline-none
                  ${isSelected
                    ? "text-white border-transparent"
                    : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-800"
                  }`}
                style={{
                  backgroundColor: isSelected ? subColor : undefined,
                  boxShadow: isSelected ? `0 4px 14px -4px ${subColor}80` : undefined
                }}
              >
                {isSelected && <Check className="w-4 h-4 text-white animate-scale-in" />}
                <span>{sub.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Yearly Tables Display */}
      <div className="flex flex-col gap-8">
        {Object.keys(yearlyQuestionStats).length === 0 ? (
          <div className="bg-white p-12 rounded-3xl border border-dashed border-slate-200 text-center flex flex-col items-center justify-center gap-3">
            <Users className="w-12 h-12 text-slate-300" />
            <h4 className="text-base font-bold text-slate-700">Nenhum dado encontrado</h4>
            <p className="text-sm text-slate-400 max-w-md">
              Não existem estudantes matriculados ou presentes para o componente e agrupamentos selecionados neste escopo.
            </p>
          </div>
        ) : (
          (Object.entries(yearlyQuestionStats) as Array<[string, YearStat]>).map(([yearName, data]) => (
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              key={yearName}
              className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-5"
            >
              {/* Year Heading + Quick Mini Cards */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                <div>
                  <span className="text-xs font-black text-indigo-600 uppercase tracking-wider block">
                    Resultados por Agrupamento
                  </span>
                  <h3 className="text-lg font-black text-slate-800">
                    {yearName} — {SUBJECT_NAMES[selectedSubject]}
                  </h3>
                </div>

                {/* Micro Metric Pill Box */}
                <div className="flex flex-wrap gap-2 sm:self-center">
                  <div className="bg-slate-50 px-3.5 py-1.5 rounded-xl border border-slate-100 flex items-center gap-2">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    <span className="text-xs font-semibold text-slate-600">
                      Total: <strong className="text-slate-800">{data.totalStudents}</strong>
                    </span>
                  </div>
                  <div className="bg-slate-50 px-3.5 py-1.5 rounded-xl border border-slate-100 flex items-center gap-2">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                    <span className="text-xs font-semibold text-slate-600">
                      Fizeram: <strong className="text-slate-800">{data.presentStudents}</strong>
                    </span>
                  </div>
                  <div className="bg-slate-50 px-3.5 py-1.5 rounded-xl border border-slate-100 flex items-center gap-2"
                       style={{ borderColor: `${subjectColor}20` }}>
                    <Award className="w-3.5 h-3.5" style={{ color: subjectColor }} />
                    <span className="text-xs font-semibold text-slate-600">
                      Média: <strong style={{ color: subjectColor }}>{data.averageRendimento}%</strong>
                    </span>
                  </div>
                </div>
              </div>

              {/* Table Container */}
              <div className="overflow-x-auto rounded-2xl border border-slate-100">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100 text-slate-500 font-extrabold uppercase text-[10px] tracking-wider">
                      <th className="px-5 py-4 font-bold w-1/12 min-w-[100px]">Questão</th>
                      <th className="px-4 py-4 font-bold text-center w-1/12 min-w-[80px]">Acertos</th>
                      <th className="px-4 py-4 font-bold text-center w-1/12 min-w-[100px]">Máximo Possível</th>
                      <th className="px-5 py-4 font-bold w-3/12 min-w-[180px]">Percentual de Acertos</th>
                      <th className="px-5 py-4 font-bold w-6/12 min-w-[320px]">Habilidade / Descritor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {data.presentStudents === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-5 py-10 text-center text-slate-400 font-bold">
                          Nenhum estudante desta faixa realizou a avaliação.
                        </td>
                      </tr>
                    ) : (
                      data.questions.map((q) => (
                        <tr key={q.question} className="hover:bg-slate-50/40 transition-colors">
                          {/* Questão Label */}
                          <td className="px-5 py-3.5 font-bold text-slate-900 font-mono">
                            {q.question}
                          </td>
                          {/* Acertos */}
                          <td className="px-4 py-3.5 text-center font-extrabold text-slate-800">
                            {q.correctCount}
                          </td>
                          {/* Maximo Possivel */}
                          <td className="px-4 py-3.5 text-center text-slate-500 font-bold">
                            {q.maxPossible}
                          </td>
                          {/* Rendimento (%) with progress bar */}
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <span className="font-extrabold text-slate-900 w-12 text-right">
                                {q.pct}%
                              </span>
                              <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                                <motion.div
                                  initial={{ width: 0 }}
                                  animate={{ width: `${q.pct}%` }}
                                  transition={{ duration: 0.4, ease: "easeOut" }}
                                  className="h-full rounded-full"
                                  style={{ backgroundColor: subjectColor }}
                                />
                              </div>
                            </div>
                          </td>
                          {/* Habilidade */}
                          <td className="px-5 py-3.5 text-xs text-slate-600 leading-relaxed font-semibold max-w-prose">
                            {q.skill}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </motion.div>
          ))
        )}
      </div>

    </div>
  );
}
