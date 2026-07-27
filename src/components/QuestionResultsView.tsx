import { useState, useMemo, useEffect } from "react";
import { Student, MetaData } from "../types";
import { SUBJECT_NAMES, SUBJECT_COLORS } from "../utils";
import SearchableMultiSelect from "./SearchableMultiSelect";
import { HelpCircle, Users, CheckCircle, BarChart3, Filter, Award, Check } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from "recharts";
import { motion } from "motion/react";

interface QuestionResultsViewProps {
  students: Student[];
  meta: MetaData;
}

const SUBJECTS = [
  { id: "HIST", name: "História" },
  { id: "ING", name: "Inglês" },
  { id: "EDFIS", name: "Educação Física" },
  { id: "ER", name: "Ensino Religioso" },
  { id: "GEO", name: "Geografia" },
  { id: "CIEN", name: "Ciências" },
  { id: "ARTE", name: "Arte" }
];

export default function QuestionResultsView({ students, meta }: QuestionResultsViewProps) {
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

  // Cleanup effect: deselect items that are no longer available
  useEffect(() => {
    setSelectedEscolas(prev => prev.filter(e => availableEscolas.includes(e)));
  }, [availableEscolas]);

  useEffect(() => {
    setSelectedAnos(prev => prev.filter(a => availableAnos.includes(a)));
  }, [availableAnos]);

  useEffect(() => {
    setSelectedTurmas(prev => prev.filter(t => availableTurmas.includes(t)));
  }, [availableTurmas]);

  // Filter students array based on selections
  const filteredStudents = useMemo(() => {
    return students.filter(s => {
      if (selectedCres.length > 0 && !selectedCres.includes(s.cre)) return false;
      if (selectedEscolas.length > 0 && !selectedEscolas.includes(s.escola)) return false;
      if (selectedAnos.length > 0 && !selectedAnos.includes(s.ano)) return false;
      if (selectedTurmas.length > 0 && !selectedTurmas.includes(s.turma)) return false;
      return true;
    });
  }, [students, selectedCres, selectedEscolas, selectedAnos, selectedTurmas]);

  // Filter students who were present on the day of the selected subject
  const presentStudents = useMemo(() => {
    const isDay1 = ["HIST", "ING", "EDFIS", "ER"].includes(selectedSubject);
    return filteredStudents.filter(s => {
      if (selectedSubject === "ER") {
        const yearDigits = (s.ano || "").replace(/\D/g, "");
        if (yearDigits !== "6") return false;
      }
      return isDay1 ? s.presencaD1 : s.presencaD2;
    });
  }, [filteredStudents, selectedSubject]);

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

  // Compute question success metrics
  const questionStats = useMemo(() => {
    const { day, startIdx, prefix } = questionConfig;
    const list = [];
    
    // Total number of students who completed the test
    const totalPresent = presentStudents.length;

    for (let q = 1; q <= 10; q++) {
      const absoluteQ = startIdx + q;
      const qLabel = `${prefix}_${String(absoluteQ).padStart(2, "0")}`;
      const idxInResponses = startIdx + q - 1;

      let correctCount = 0;
      for (const s of presentStudents) {
        // Safe check for answers array
        const respArray = day === 1 ? s.respostasD1 : s.respostasD2;
        if (respArray && respArray[idxInResponses] === 1) {
          correctCount++;
        }
      }

      // Max possible correct answers is the total number of present students who took the test
      const maxPossible = totalPresent;

      // Success Rate percentage
      const pct = maxPossible > 0 ? (correctCount / maxPossible) * 100 : 0;

      list.push({
        question: qLabel,
        correctCount,
        maxPossible,
        pct: Number(pct.toFixed(1))
      });
    }

    return list;
  }, [presentStudents, questionConfig]);

  // Total summary correct percentage
  const averageSuccessRate = useMemo(() => {
    if (questionStats.length === 0) return 0;
    const sum = questionStats.reduce((acc, q) => acc + q.pct, 0);
    return Number((sum / questionStats.length).toFixed(1));
  }, [questionStats]);

  const subjectColor = SUBJECT_COLORS[selectedSubject] || "#6366f1";

  return (
    <div className="flex flex-col gap-6 animate-fade-in" id="question-results-view-root">
      
      {/* Intro Header */}
      <div className="flex flex-col gap-1.5">
        <h2 className="text-xl font-black tracking-tight text-slate-800 flex items-center gap-2">
          <BarChart3 className="w-6 h-6 text-slate-700" />
          Resultados por Questão
        </h2>
        <p className="text-sm text-slate-500 font-medium">
          Visualize o detalhamento de acertos, máximo potencial de acertos e percentual de rendimento para cada questão da avaliação.
        </p>
      </div>

      {/* Cascading Filter Panel */}
      <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-4">
        <div className="flex items-center gap-2 text-slate-700 font-bold text-sm border-b border-slate-100 pb-3">
          <Filter className="w-4 h-4 text-slate-400" />
          <span>Filtros Dinâmicos de Seleção</span>
          <span className="text-xs text-slate-400 font-normal ml-auto">(Deixe em branco para incluir todos)</span>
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

      {/* Componente Curricular Selection Block */}
      <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-4">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          Componente Curricular (Selecione apenas um por vez)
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

      {/* Key Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        {/* Metric 1: Total Escopo */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-slate-50 text-slate-700 flex items-center justify-center font-bold">
            <Users className="w-6 h-6 text-slate-500" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block">Total no Escopo</span>
            <span className="text-xl font-black text-slate-800">{filteredStudents.length}</span>
            <span className="text-[10px] text-slate-400 font-bold block">Estudantes Cadastrados</span>
          </div>
        </div>

        {/* Metric 2: Participação Real */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-slate-50 text-emerald-600 flex items-center justify-center font-bold"
               style={{ backgroundColor: `${subjectColor}10`, color: subjectColor }}>
            <CheckCircle className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block">Fizeram a Prova</span>
            <span className="text-xl font-black text-slate-800">{presentStudents.length}</span>
            <span className="text-[10px] text-slate-400 font-bold block">
              Taxa de Participação: {filteredStudents.length > 0 ? ((presentStudents.length / filteredStudents.length) * 100).toFixed(1) : "0.0"}%
            </span>
          </div>
        </div>

        {/* Metric 3: Rendimento Geral */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-slate-50 text-indigo-600 flex items-center justify-center font-bold"
               style={{ backgroundColor: `${subjectColor}10`, color: subjectColor }}>
            <Award className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block">Rendimento Geral</span>
            <span className="text-xl font-black text-slate-800" style={{ color: subjectColor }}>
              {averageSuccessRate}%
            </span>
            <span className="text-[10px] text-slate-400 font-bold block">Média Geral do Componente</span>
          </div>
        </div>
      </div>

      {/* Main Results Data Presentation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="results-charts-tables-layout">
        
        {/* Table Column - 7 Columns Width on Large Screens */}
        <div className="lg:col-span-7 bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-800">
              Tabela de Rendimento de {SUBJECT_NAMES[selectedSubject]}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5 font-semibold">
              Detalhamento numérico de acertos absolutos e percentuais por questão.
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-100">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-slate-500 font-extrabold uppercase text-[10px] tracking-wider">
                  <th className="px-5 py-4 font-bold">Questão</th>
                  <th className="px-4 py-4 font-bold text-center">Acertos</th>
                  <th className="px-4 py-4 font-bold text-center">Máximo Possível</th>
                  <th className="px-5 py-4 font-bold">Rendimento (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {presentStudents.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-12 text-center text-slate-400 font-bold">
                      Nenhum estudante avaliado com base nos filtros selecionados.
                    </td>
                  </tr>
                ) : (
                  questionStats.map((item) => (
                    <tr key={item.question} className="hover:bg-slate-50/50 transition-colors">
                      {/* Questão Label */}
                      <td className="px-5 py-3.5 font-bold text-slate-900 font-mono">
                        {item.question}
                      </td>
                      {/* Acertos */}
                      <td className="px-4 py-3.5 text-center font-extrabold text-slate-800">
                        {item.correctCount}
                      </td>
                      {/* Maximo Possivel */}
                      <td className="px-4 py-3.5 text-center text-slate-500 font-bold">
                        {item.maxPossible}
                      </td>
                      {/* Rendimento (%) with custom progress bar */}
                      <td className="px-5 py-3.5 min-w-[150px]">
                        <div className="flex items-center gap-3">
                          <span className="font-extrabold text-slate-900 w-12 text-right">
                            {item.pct}%
                          </span>
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${item.pct}%` }}
                              transition={{ duration: 0.5, ease: "easeOut" }}
                              className="h-full rounded-full"
                              style={{ backgroundColor: subjectColor }}
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Chart Column - 5 Columns Width on Large Screens */}
        <div className="lg:col-span-5 bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-4 min-w-0">
          <div>
            <h3 className="text-base font-bold text-slate-800">
              Rendimento Visual por Questão
            </h3>
            <p className="text-xs text-slate-400 mt-0.5 font-semibold">
              Comparativo gráfico da taxa de acertos em {SUBJECT_NAMES[selectedSubject]}.
            </p>
          </div>

          <div className="h-[380px] w-full mt-2" id="question-results-chart-container">
            {presentStudents.length === 0 ? (
              <div className="h-full w-full flex items-center justify-center text-slate-400 font-bold text-sm border-2 border-dashed border-slate-100 rounded-2xl">
                Sem dados de gráfico para exibir
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={questionStats}
                  margin={{ top: 10, right: 10, left: -25, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f1f5f9" />
                  <XAxis 
                    dataKey="question" 
                    stroke="#94a3b8" 
                    fontSize={11} 
                    fontWeight={700}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis 
                    stroke="#94a3b8" 
                    fontSize={11} 
                    fontWeight={700}
                    domain={[0, 100]}
                    tickCount={6}
                    tickFormatter={(val) => `${val}%`}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(148, 163, 184, 0.05)" }}
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        return (
                          <div className="bg-slate-900 border border-slate-800 text-white p-3 rounded-xl shadow-xl flex flex-col gap-1 text-xs">
                            <span className="font-bold font-mono text-slate-300">{data.question}</span>
                            <span className="font-bold text-sm text-white">Rendimento: {data.pct}%</span>
                            <div className="h-[1px] bg-slate-800 my-1" />
                            <span className="text-slate-400 font-medium">Acertos: <strong className="text-slate-200">{data.correctCount}</strong> de {data.maxPossible}</span>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar 
                    dataKey="pct" 
                    radius={[6, 6, 0, 0]}
                    maxBarSize={30}
                  >
                    {questionStats.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={subjectColor} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

      </div>

    </div>
  );
}
