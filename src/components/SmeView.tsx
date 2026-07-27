import { useState, useMemo } from "react";
import { Student, MetaData } from "../types";
import { calculateMetrics, SUBJECT_NAMES, SUBJECT_COLORS } from "../utils";
import SearchableSelect from "./SearchableSelect";
import { Users, CheckCircle2, Award, Calendar, BarChart3, Sparkles, TrendingUp } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, Cell, LabelList, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";
import { motion } from "motion/react";

const CRE_COLORS: Record<string, string> = {
  "JARBAS": "#6366f1",       // Indigo
  "MARIA THOMÉ": "#06b6d4",  // Cyan
  "CENTRAL": "#f59e0b",      // Amber
  "LAFAYETTE": "#ec4899",    // Pink
  "MERCES": "#10b981",       // Emerald
  "BRETAS": "#8b5cf6",       // Violet
  "COLINA": "#f43f5e",       // Rose
};

function getCreColor(creName: string, index: number): string {
  const normalized = creName.trim().toUpperCase();
  if (CRE_COLORS[normalized]) return CRE_COLORS[normalized];
  
  // Elegant fallback colors
  const colors = [
    "#6366f1", // indigo-500
    "#06b6d4", // cyan-500
    "#f59e0b", // amber-500
    "#ec4899", // pink-500
    "#10b981", // emerald-500
    "#8b5cf6", // violet-500
    "#f43f5e", // rose-500
    "#3b82f6", // blue-500
    "#14b8a6", // teal-500
    "#a855f7", // purple-500
    "#eab308", // yellow-500
  ];
  return colors[index % colors.length];
}

const ANO_COLORS: Record<string, string> = {
  "6º Ano": "#6366f1", // Indigo
  "7º Ano": "#06b6d4", // Cyan
  "8º Ano": "#f59e0b", // Amber
  "9º Ano": "#ec4899", // Pink
};

function getAnoColor(anoName: string, index: number): string {
  const normalized = anoName.trim();
  if (ANO_COLORS[normalized]) return ANO_COLORS[normalized];
  
  const colors = [
    "#6366f1", // indigo-500
    "#06b6d4", // cyan-500
    "#f59e0b", // amber-500
    "#ec4899", // pink-500
    "#10b981", // emerald-500
    "#8b5cf6", // violet-500
    "#f43f5e", // rose-500
  ];
  return colors[index % colors.length];
}

interface SmeViewProps {
  students: Student[];
  meta: MetaData;
}

export default function SmeView({ students, meta }: SmeViewProps) {
  const [selectedAno, setSelectedAno] = useState<string>("");

  // Filter students by selected year (Agrupamento/Ano)
  const filteredStudents = useMemo(() => {
    return students.filter(s => {
      if (selectedAno && s.ano !== selectedAno) return false;
      return true;
    });
  }, [students, selectedAno]);

  // General SME metrics
  const smeMetrics = useMemo(() => {
    return calculateMetrics(filteredStudents);
  }, [filteredStudents]);

  // Overall performance average across all subjects
  const overallPerformance = useMemo(() => {
    const validScores = Object.entries(smeMetrics.acertos)
      .filter(([_, val]) => val !== null)
      .map(([_, val]) => val as number);
    
    if (validScores.length === 0) return 0;
    return validScores.reduce((sum, score) => sum + score, 0) / validScores.length;
  }, [smeMetrics]);

  // Chart data for subjects
  const subjectChartData = useMemo(() => {
    return Object.entries(smeMetrics.acertos)
      .filter(([_, value]) => value !== null)
      .map(([subjectCode, value]) => ({
        subject: SUBJECT_NAMES[subjectCode] || subjectCode,
        value: Number((value as number).toFixed(1)),
        color: SUBJECT_COLORS[subjectCode] || "#6366f1"
      }));
  }, [smeMetrics]);

  // Table data containing evaluated student counts, total correct answers, and percentages
  const subjectTableData = useMemo(() => {
    return Object.entries(SUBJECT_NAMES).map(([code, name]) => {
      let evaluatedCount = 0;
      let totalAcertos = 0;
      
      const isDay1 = ["HIST", "ING", "EDFIS", "ER"].includes(code);
      
      for (const s of filteredStudents) {
        if (code === "ER") {
          if (s.presencaD1 && s.acertos.ER !== null) {
            evaluatedCount++;
            totalAcertos += s.acertos.ER;
          }
        } else if (isDay1) {
          if (s.presencaD1) {
            evaluatedCount++;
            totalAcertos += s.acertos[code as keyof typeof s.acertos] || 0;
          }
        } else {
          if (s.presencaD2) {
            evaluatedCount++;
            totalAcertos += s.acertos[code as keyof typeof s.acertos] || 0;
          }
        }
      }

      const percentage = smeMetrics.acertos[code as keyof typeof smeMetrics.acertos];

      return {
        code,
        name,
        evaluatedCount,
        totalAcertos,
        percentage: percentage !== null ? Number(percentage.toFixed(1)) : null,
        color: SUBJECT_COLORS[code] || "#6366f1"
      };
    });
  }, [filteredStudents, smeMetrics]);

  // Group filtered students by CRE
  const creGroups = useMemo(() => {
    const groups: Record<string, Student[]> = {};
    for (const s of filteredStudents) {
      if (!s.cre) continue;
      if (!groups[s.cre]) {
        groups[s.cre] = [];
      }
      groups[s.cre].push(s);
    }
    return groups;
  }, [filteredStudents]);

  // Compute metrics for each CRE
  const creMetrics = useMemo(() => {
    const metrics: Record<string, ReturnType<typeof calculateMetrics>> = {};
    for (const creName of Object.keys(creGroups)) {
      const creStudents = creGroups[creName];
      metrics[creName] = calculateMetrics(creStudents);
    }
    return metrics;
  }, [creGroups]);

  // Sorted alphabetical unique CRE names
  const creNames = useMemo(() => {
    return Object.keys(creGroups).sort();
  }, [creGroups]);

  // Chart data for comparison, grouped by subject component (X-axis)
  const chart1Data = useMemo(() => {
    const subjects = [
      { code: "HIST", name: "História" },
      { code: "ING", name: "Inglês" },
      { code: "EDFIS", name: "Educação Física" },
      { code: "ER", name: "Ensino Religioso" }
    ];

    return subjects.map(sub => {
      const item: any = { componente: sub.name };
      for (const cre of creNames) {
        const val = creMetrics[cre]?.acertos[sub.code];
        item[cre] = val !== null && val !== undefined ? Number(val.toFixed(1)) : 0;
      }
      return item;
    });
  }, [creNames, creMetrics]);

  const chart2Data = useMemo(() => {
    const subjects = [
      { code: "GEO", name: "Geografia" },
      { code: "CIEN", name: "Ciências" },
      { code: "ARTE", name: "Arte" }
    ];

    return subjects.map(sub => {
      const item: any = { componente: sub.name };
      for (const cre of creNames) {
        const val = creMetrics[cre]?.acertos[sub.code];
        item[cre] = val !== null && val !== undefined ? Number(val.toFixed(1)) : 0;
      }
      return item;
    });
  }, [creNames, creMetrics]);

  // Participation rates for each CRE ordered by rate descending
  const participationD1Data = useMemo(() => {
    return creNames.map(cre => {
      const metrics = creMetrics[cre];
      return {
        cre,
        participacao: metrics ? Number(metrics.participacaoD1.toFixed(1)) : 0,
      };
    }).sort((a, b) => b.participacao - a.participacao);
  }, [creNames, creMetrics]);

  const participationD2Data = useMemo(() => {
    return creNames.map(cre => {
      const metrics = creMetrics[cre];
      return {
        cre,
        participacao: metrics ? Number(metrics.participacaoD2.toFixed(1)) : 0,
      };
    }).sort((a, b) => b.participacao - a.participacao);
  }, [creNames, creMetrics]);

  // Group filtered students by Agrupamento / Ano
  const anoGroups = useMemo(() => {
    const groups: Record<string, Student[]> = {};
    for (const s of filteredStudents) {
      if (!s.ano) continue;
      if (!groups[s.ano]) {
        groups[s.ano] = [];
      }
      groups[s.ano].push(s);
    }
    return groups;
  }, [filteredStudents]);

  // Compute metrics for each Agrupamento / Ano
  const anoMetrics = useMemo(() => {
    const metrics: Record<string, ReturnType<typeof calculateMetrics>> = {};
    for (const anoName of Object.keys(anoGroups)) {
      const anoStudents = anoGroups[anoName];
      metrics[anoName] = calculateMetrics(anoStudents);
    }
    return metrics;
  }, [anoGroups]);

  // Sorted alphabetical active Agrupamento / Ano names
  const activeAnos = useMemo(() => {
    return Object.keys(anoGroups).sort();
  }, [anoGroups]);

  // Chart data for SME Year Comparison, grouped by subject component (X-axis)
  const smeYearChart1Data = useMemo(() => {
    const subjects = [
      { code: "HIST", name: "História" },
      { code: "ING", name: "Inglês" },
      { code: "EDFIS", name: "Educação Física" },
      { code: "ER", name: "Ensino Religioso" }
    ];

    return subjects.map(sub => {
      const item: any = { componente: sub.name };
      for (const ano of activeAnos) {
        const val = anoMetrics[ano]?.acertos[sub.code];
        item[ano] = val !== null && val !== undefined ? Number(val.toFixed(1)) : 0;
      }
      return item;
    });
  }, [activeAnos, anoMetrics]);

  const smeYearChart2Data = useMemo(() => {
    const subjects = [
      { code: "GEO", name: "Geografia" },
      { code: "CIEN", name: "Ciências" },
      { code: "ARTE", name: "Arte" }
    ];

    return subjects.map(sub => {
      const item: any = { componente: sub.name };
      for (const ano of activeAnos) {
        const val = anoMetrics[ano]?.acertos[sub.code];
        item[ano] = val !== null && val !== undefined ? Number(val.toFixed(1)) : 0;
      }
      return item;
    });
  }, [activeAnos, anoMetrics]);

  return (
    <div className="flex flex-col gap-6" id="sme-view">
      
      {/* Slicers Section */}
      <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-800">Visão Geral da Rede (SME)</h2>
          <p className="text-xs text-slate-500">Métricas consolidadas de desempenho e participação da rede de ensino.</p>
        </div>

        <div className="w-full sm:w-64">
          <SearchableSelect
            label="Agrupamento / Ano"
            placeholder="Todos os Anos"
            options={meta.anos}
            value={selectedAno}
            onChange={setSelectedAno}
            icon={<Calendar className="w-4 h-4" />}
          />
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Students */}
        <motion.div
          whileHover={{ y: -2 }}
          transition={{ duration: 0.2 }}
          className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4"
        >
          <div className="p-3.5 bg-slate-50 rounded-2xl text-slate-600">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Estudantes Previstos</p>
            <h3 className="text-2xl font-black text-slate-800 tracking-tight">{smeMetrics.totalPrevisto}</h3>
            <p className="text-xs text-slate-500 font-medium">Total cadastrado</p>
          </div>
        </motion.div>

        {/* Participação Dia 1 */}
        <motion.div
          whileHover={{ y: -2 }}
          transition={{ duration: 0.2 }}
          className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4"
        >
          <div className="p-3.5 bg-indigo-50 rounded-2xl text-indigo-600">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Participação 1º Dia</p>
            <h3 className="text-2xl font-black text-indigo-600 tracking-tight">
              {smeMetrics.participacaoD1.toFixed(1)}%
            </h3>
            <p className="text-xs text-slate-500 font-medium">
              <span className="font-bold text-slate-700">{smeMetrics.avaliadosD1}</span> de {smeMetrics.totalPrevisto} avaliados
            </p>
          </div>
        </motion.div>

        {/* Participação Dia 2 */}
        <motion.div
          whileHover={{ y: -2 }}
          transition={{ duration: 0.2 }}
          className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4"
        >
          <div className="p-3.5 bg-cyan-50 rounded-2xl text-cyan-600">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Participação 2º Dia</p>
            <h3 className="text-2xl font-black text-cyan-600 tracking-tight">
              {smeMetrics.participacaoD2.toFixed(1)}%
            </h3>
            <p className="text-xs text-slate-500 font-medium">
              <span className="font-bold text-slate-700">{smeMetrics.avaliadosD2}</span> de {smeMetrics.totalPrevisto} avaliados
            </p>
          </div>
        </motion.div>

        {/* Média Acertos */}
        <motion.div
          whileHover={{ y: -2 }}
          transition={{ duration: 0.2 }}
          className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4"
        >
          <div className="p-3.5 bg-emerald-50 rounded-2xl text-emerald-600">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Média de Acertos</p>
            <h3 className="text-2xl font-black text-emerald-600 tracking-tight">
              {overallPerformance.toFixed(1)}%
            </h3>
            <p className="text-xs text-slate-400 font-medium">Média ponderada da rede</p>
          </div>
        </motion.div>
      </div>

      {/* SME-wide Subject Performance Chart */}
      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-slate-600" />
          <h3 className="text-base font-bold text-slate-800">Desempenho por Componente Curricular</h3>
        </div>
        <p className="text-xs text-slate-500 -mt-2">
          Média de acertos (%) para cada componente em Goiânia (considerando faltas como acertos = 0).
        </p>

        <div className="h-80 w-full mt-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={subjectChartData} margin={{ top: 25, right: 10, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="subject" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 110]} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip 
                cursor={{ fill: '#f8fafc' }}
                contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                formatter={(value: any) => [`${value}%`, "Média de Acertos"]}
              />
              <Bar dataKey="value" radius={[8, 8, 0, 0]} barSize={70}>
                {subjectChartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
                <LabelList 
                  dataKey="value" 
                  position="top" 
                  formatter={(val: any) => `${val}%`} 
                  style={{ fill: '#334155', fontSize: 11, fontWeight: '700' }} 
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Subject Performance Comparison between Agrupamentos / Anos (Geral SME) */}
      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-6" id="sme-year-comparison-charts">
        <div>
          <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-indigo-600" />
            Comparativo de Desempenho por Agrupamento / Ano (Geral SME)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Compare o percentual médio de acertos por componente curricular agrupado diretamente pelas turmas de cada agrupamento/ano.
          </p>
        </div>

        <div className="flex flex-col gap-8">
          {/* Chart 1: História, Inglês, Ed. Física, Ensino Religioso */}
          <div className="border border-slate-100/80 p-5 rounded-2xl bg-slate-50/30">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-4 flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500"></span>
              História, Inglês, Educação Física e Ensino Religioso
            </h4>
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={smeYearChart1Data} margin={{ top: 25, right: 10, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="componente" tick={{ fill: '#64748b', fontSize: 11, fontWeight: '600' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 110]} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip 
                    cursor={{ fill: '#f1f5f9/40' }}
                    contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                    formatter={(value: any, name: any) => [`${value}%`, `${name}`]}
                  />
                  <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: '12px', fontWeight: '500', paddingBottom: '10px' }} />
                  {activeAnos.map((ano, index) => (
                    <Bar key={ano} dataKey={ano} fill={getAnoColor(ano, index)} radius={[4, 4, 0, 0]} maxBarSize={30}>
                      <LabelList dataKey={ano} position="top" formatter={(val: any) => val ? `${val}%` : ""} style={{ fill: '#475569', fontSize: 9, fontWeight: '700' }} />
                    </Bar>
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: Geografia, Ciências, Arte */}
          <div className="border border-slate-100/80 p-5 rounded-2xl bg-slate-50/30">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-4 flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-500"></span>
              Geografia, Ciências e Arte
            </h4>
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={smeYearChart2Data} margin={{ top: 25, right: 10, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="componente" tick={{ fill: '#64748b', fontSize: 11, fontWeight: '600' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 110]} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip 
                    cursor={{ fill: '#f1f5f9/40' }}
                    contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                    formatter={(value: any, name: any) => [`${value}%`, `${name}`]}
                  />
                  <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: '12px', fontWeight: '500', paddingBottom: '10px' }} />
                  {activeAnos.map((ano, index) => (
                    <Bar key={ano} dataKey={ano} fill={getAnoColor(ano, index)} radius={[4, 4, 0, 0]} maxBarSize={30}>
                      <LabelList dataKey={ano} position="top" formatter={(val: any) => val ? `${val}%` : ""} style={{ fill: '#475569', fontSize: 9, fontWeight: '700' }} />
                    </Bar>
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Subject Performance Comparison between CREs (grouped by subject) */}
      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-6" id="sme-comparison-charts">
        <div>
          <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-indigo-600" />
            Comparativo de Desempenho dos Componentes Curriculares por CRE
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Compare o percentual médio de acertos de cada componente curricular agrupado diretamente por disciplina entre as Coordenadorias Regionais (CREs).
          </p>
        </div>

        <div className="flex flex-col gap-8">
          {/* Chart 1: História, Inglês, Ed. Física, Ensino Religioso */}
          <div className="border border-slate-100/80 p-5 rounded-2xl bg-slate-50/30">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-4 flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500"></span>
              História, Inglês, Educação Física e Ensino Religioso
            </h4>
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart1Data} margin={{ top: 25, right: 10, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="componente" tick={{ fill: '#64748b', fontSize: 11, fontWeight: '600' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 110]} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip 
                    cursor={{ fill: '#f1f5f9/40' }}
                    contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                    formatter={(value: any, name: any) => [`${value}%`, `CRE ${name}`]}
                  />
                  <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: '12px', fontWeight: '500', paddingBottom: '10px' }} />
                  {creNames.map((cre, index) => (
                    <Bar key={cre} dataKey={cre} fill={getCreColor(cre, index)} radius={[4, 4, 0, 0]} maxBarSize={30}>
                      <LabelList dataKey={cre} position="top" formatter={(val: any) => val ? `${val}%` : ""} style={{ fill: '#475569', fontSize: 9, fontWeight: '700' }} />
                    </Bar>
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: Geografia, Ciências, Arte */}
          <div className="border border-slate-100/80 p-5 rounded-2xl bg-slate-50/30">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-4 flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-500"></span>
              Geografia, Ciências e Arte
            </h4>
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart2Data} margin={{ top: 25, right: 10, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="componente" tick={{ fill: '#64748b', fontSize: 11, fontWeight: '600' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 110]} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip 
                    cursor={{ fill: '#f1f5f9/40' }}
                    contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                    formatter={(value: any, name: any) => [`${value}%`, `CRE ${name}`]}
                  />
                  <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: '12px', fontWeight: '500', paddingBottom: '10px' }} />
                  {creNames.map((cre, index) => (
                    <Bar key={cre} dataKey={cre} fill={getCreColor(cre, index)} radius={[4, 4, 0, 0]} maxBarSize={30}>
                      <LabelList dataKey={cre} position="top" formatter={(val: any) => val ? `${val}%` : ""} style={{ fill: '#475569', fontSize: 9, fontWeight: '700' }} />
                    </Bar>
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Subject Performance Detailed Table */}
      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-800">Tabela de Desempenho por Componente Curricular</h3>
          <p className="text-xs text-slate-500">
            Detalhamento de estudantes avaliados, somatório de acertos e percentual de aproveitamento consolidado por componente.
          </p>
        </div>

        <div className="overflow-x-auto border border-slate-100 rounded-2xl">
          <table className="w-full text-left text-sm text-slate-600 border-collapse">
            <thead className="bg-slate-50 text-slate-700 text-xs font-bold uppercase tracking-wider">
              <tr>
                <th className="px-5 py-4">Componente Curricular</th>
                <th className="px-5 py-4 text-center">Estudantes Avaliados</th>
                <th className="px-5 py-4 text-center">Total de Acertos (Rede)</th>
                <th className="px-5 py-4 text-right">Percentual de Acertos (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {subjectTableData.map((row) => (
                <tr key={row.code} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-5 py-4 flex items-center gap-3">
                    <span 
                      className="w-3 h-3 rounded-full shrink-0" 
                      style={{ backgroundColor: row.color }}
                    />
                    <span className="text-slate-800 font-bold">{row.name}</span>
                    <span className="text-[10px] text-slate-400 font-mono">({row.code})</span>
                  </td>
                  <td className="px-5 py-4 text-center font-semibold font-mono">{row.evaluatedCount}</td>
                  <td className="px-5 py-4 text-center font-semibold font-mono">
                    {row.totalAcertos.toLocaleString("pt-BR")}
                  </td>
                  <td className="px-5 py-4 text-right">
                    {row.percentage !== null ? (
                      <span className="inline-flex items-center justify-center px-3 py-1 bg-slate-900 text-white rounded-lg text-xs font-black font-mono">
                        {row.percentage}%
                      </span>
                    ) : (
                      <span className="text-slate-400 text-xs font-normal italic">Não aplicável</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Participation Comparison side-by-side charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" id="sme-participation-comparison">
        {/* Day 1 Participation Chart */}
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-indigo-600" />
              Participação por CRE - 1º Dia
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Taxa de participação (%) dos estudantes no 1º Dia de prova, ordenada por desempenho.
            </p>
          </div>
          <div className="h-80 w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart layout="vertical" data={participationD1Data} margin={{ top: 10, right: 50, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                <XAxis type="number" domain={[0, 100]} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="cre" tick={{ fill: '#475569', fontSize: 11, fontWeight: '700' }} axisLine={false} tickLine={false} width={110} />
                <Tooltip 
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  formatter={(value: any) => [`${value}%`, "Participação"]}
                />
                <Bar dataKey="participacao" fill="#6366f1" radius={[0, 4, 4, 0]} barSize={18}>
                  <LabelList dataKey="participacao" position="right" formatter={(val: any) => `${val}%`} style={{ fill: '#1e293b', fontSize: 11, fontWeight: '800' }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Day 2 Participation Chart */}
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-cyan-600" />
              Participação por CRE - 2º Dia
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Taxa de participação (%) dos estudantes no 2º Dia de prova, ordenada por desempenho.
            </p>
          </div>
          <div className="h-80 w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart layout="vertical" data={participationD2Data} margin={{ top: 10, right: 50, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                <XAxis type="number" domain={[0, 100]} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="cre" tick={{ fill: '#475569', fontSize: 11, fontWeight: '700' }} axisLine={false} tickLine={false} width={110} />
                <Tooltip 
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  formatter={(value: any) => [`${value}%`, "Participação"]}
                />
                <Bar dataKey="participacao" fill="#06b6d4" radius={[0, 4, 4, 0]} barSize={18}>
                  <LabelList dataKey="participacao" position="right" formatter={(val: any) => `${val}%`} style={{ fill: '#1e293b', fontSize: 11, fontWeight: '800' }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

    </div>
  );
}
