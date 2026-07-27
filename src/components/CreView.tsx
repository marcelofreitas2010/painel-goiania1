import { useState, useMemo } from "react";
import { Student, MetaData } from "../types";
import { calculateMetrics, SUBJECT_NAMES, SUBJECT_COLORS } from "../utils";
import SearchableSelect from "./SearchableSelect";
import SearchableMultiSelect from "./SearchableMultiSelect";
import { Award, BookOpen, Calendar, BarChart3, Users, CheckCircle2, TrendingUp, SlidersHorizontal } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, Cell, LabelList, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";
import { motion } from "motion/react";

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

interface CreViewProps {
  students: Student[];
  meta: MetaData;
}

export default function CreView({ students, meta }: CreViewProps) {
  const [selectedCre, setSelectedCre] = useState<string>("");
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(Object.keys(SUBJECT_NAMES));
  const [selectedAnos, setSelectedAnos] = useState<string[]>(meta.anos || []);

  // Sort subjects options for multi-select
  const subjectCodes = useMemo(() => Object.keys(SUBJECT_NAMES), []);
  const subjectNames = useMemo(() => subjectCodes.map(code => SUBJECT_NAMES[code] || code), [subjectCodes]);

  // Filter students based on selected year (Agrupamento/Ano) and selected CRE
  const filteredStudents = useMemo(() => {
    return students.filter(s => {
      if (selectedAnos.length > 0 && !selectedAnos.includes(s.ano)) return false;
      if (selectedCre && s.cre !== selectedCre) return false;
      return true;
    });
  }, [students, selectedAnos, selectedCre]);

  // Calculate metrics for current scope
  const scopedMetrics = useMemo(() => {
    return calculateMetrics(filteredStudents);
  }, [filteredStudents]);

  // Performance breakdown for the selected subjects
  const subjectChartData = useMemo(() => {
    // Get subject codes from selected names
    const codesToInclude = selectedSubjects.filter(code => 
      selectedSubjects.includes(code)
    );

    return codesToInclude
      .map(code => {
        const val = scopedMetrics.acertos[code as keyof typeof scopedMetrics.acertos];
        return {
          code,
          subject: SUBJECT_NAMES[code] || code,
          value: val !== null ? Number(val.toFixed(1)) : 0,
          color: SUBJECT_COLORS[code] || "#6366f1"
        };
      })
      .filter(item => item.value !== null);
  }, [scopedMetrics, selectedSubjects]);

  // Overall average performance of the selected subjects in current scope
  const overallPerformance = useMemo(() => {
    if (subjectChartData.length === 0) return 0;
    const sum = subjectChartData.reduce((acc, item) => acc + item.value, 0);
    return sum / subjectChartData.length;
  }, [subjectChartData]);

  // Aggregate data by CRE to show a detailed card/table of comparison
  const creComparisonData = useMemo(() => {
    const creGroups: Record<string, Student[]> = {};
    for (const s of students) {
      if (!s.cre) continue;
      // Filter by Year first if selected
      if (selectedAnos.length > 0 && !selectedAnos.includes(s.ano)) continue;
      
      if (!creGroups[s.cre]) {
        creGroups[s.cre] = [];
      }
      creGroups[s.cre].push(s);
    }

    return Object.entries(creGroups).map(([creName, creStudents]) => {
      const metrics = calculateMetrics(creStudents);
      
      // Compute average of only the selected subjects
      let sum = 0;
      let count = 0;
      for (const code of selectedSubjects) {
        const val = metrics.acertos[code as keyof typeof metrics.acertos];
        if (val !== null) {
          sum += val;
          count++;
        }
      }

      return {
        cre: creName,
        totalPrevisto: metrics.totalPrevisto,
        participacaoD1: metrics.participacaoD1,
        participacaoD2: metrics.participacaoD2,
        averagePerformance: count > 0 ? sum / count : 0,
        metrics
      };
    }).sort((a, b) => b.averagePerformance - a.averagePerformance);
  }, [students, selectedAnos, selectedSubjects]);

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

  // Chart data for Cre Year Comparison, grouped by subject component (X-axis)
  const creYearChart1Data = useMemo(() => {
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

  const creYearChart2Data = useMemo(() => {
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
    <div className="flex flex-col gap-6" id="cre-view">
      
      {/* Slicers Header */}
      <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-4">
        <div className="flex items-center gap-2 text-slate-800 border-b border-slate-50 pb-3">
          <SlidersHorizontal className="w-5 h-5 text-slate-500" />
          <h2 className="text-lg font-bold">Filtros de Visão por CRE</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* CRE Selector */}
          <SearchableSelect
            label="Coordenadoria Regional (CRE)"
            placeholder="Todas as CREs"
            options={meta.cres}
            value={selectedCre}
            onChange={setSelectedCre}
            icon={<Award className="w-4 h-4" />}
          />

          {/* Componentes Curriculares (Multi-select) */}
          <SearchableMultiSelect
            label="Componentes Curriculares"
            placeholder="Selecione os Componentes"
            options={subjectCodes}
            value={selectedSubjects}
            onChange={setSelectedSubjects}
            icon={<BookOpen className="w-4 h-4" />}
            labelMap={SUBJECT_NAMES}
          />

          {/* Year Selector (Multi-select) */}
          <SearchableMultiSelect
            label="Agrupamento / Ano"
            placeholder="Selecione os Anos"
            options={meta.anos}
            value={selectedAnos}
            onChange={setSelectedAnos}
            icon={<Calendar className="w-4 h-4" />}
          />
        </div>
      </div>

      {/* KPI Cards for the selected CRE scope */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs">
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Escopo Selecionado</span>
          <span className="text-sm font-black text-slate-800 truncate block mt-1">
            {selectedCre ? selectedCre : "Todas as CREs"}
          </span>
          <span className="text-xs text-slate-400 font-medium block mt-0.5 truncate">
            {selectedAnos.length === meta.anos.length 
              ? "Todos os anos" 
              : selectedAnos.length === 0 
                ? "Nenhum ano" 
                : `Anos: ${selectedAnos.join(", ")}`}
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Previstos no Escopo</span>
            <span className="text-xl font-black text-slate-800 block mt-1">{scopedMetrics.totalPrevisto}</span>
          </div>
          <Users className="w-6 h-6 text-slate-300" />
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Participação Média</span>
            <span className="text-xl font-black text-indigo-600 block mt-1">
              {((scopedMetrics.participacaoD1 + scopedMetrics.participacaoD2) / 2).toFixed(1)}%
            </span>
          </div>
          <CheckCircle2 className="w-6 h-6 text-indigo-200" />
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-black text-emerald-500 uppercase tracking-wider block">Média de Acertos (Foco)</span>
            <span className="text-xl font-black text-emerald-600 block mt-1">
              {overallPerformance.toFixed(1)}%
            </span>
          </div>
          <Award className="w-6 h-6 text-emerald-200" />
        </div>
      </div>

      {/* Subject Performance Chart for the selected CRE scope */}
      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-slate-600" />
            Desempenho por Componente Curricular no Escopo
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Percentual médio de acertos para os componentes selecionados sob o escopo: <span className="font-extrabold text-slate-700">{selectedCre ? selectedCre : "Todas as CREs"}</span>.
          </p>
        </div>

        {subjectChartData.length === 0 ? (
          <div className="h-64 border border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center text-slate-400 gap-1">
            <BookOpen className="w-8 h-8 text-slate-300" />
            <p className="text-sm font-bold">Nenhum componente selecionado</p>
            <p className="text-xs">Selecione ao menos um componente curricular nos filtros acima.</p>
          </div>
        ) : (
          <div className="h-80 w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectChartData} margin={{ top: 25, right: 10, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="subject" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 110]} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip 
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  formatter={(value: any) => [`${value}%`, "Acertos"]}
                />
                <Bar dataKey="value" radius={[8, 8, 0, 0]} barSize={60}>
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
        )}
      </div>

      {/* Subject Performance Comparison between Agrupamentos / Anos (CRE Scope) */}
      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-6" id="cre-year-comparison-charts">
        <div>
          <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-indigo-600" />
            Comparativo de Desempenho por Agrupamento / Ano no Escopo
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Compare o percentual médio de acertos de cada componente curricular agrupado por turma/ano sob o escopo selecionado.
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
                <BarChart data={creYearChart1Data} margin={{ top: 25, right: 10, left: -20, bottom: 5 }}>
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
                <BarChart data={creYearChart2Data} margin={{ top: 25, right: 10, left: -20, bottom: 5 }}>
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

      {/* Regional Comparison Table */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden flex flex-col gap-4 p-6">
        <div>
          <h3 className="text-base font-bold text-slate-800">Comparativo entre Coordenadorias Regionais (CREs)</h3>
          <p className="text-xs text-slate-500">
            Comparativo de desempenho nos componentes selecionados e participação consolidada de todas as CREs.
          </p>
        </div>

        <div className="overflow-x-auto border border-slate-100 rounded-2xl">
          <table className="w-full text-left text-sm text-slate-600 border-collapse">
            <thead className="bg-slate-50 text-slate-700 text-xs font-bold uppercase tracking-wider">
              <tr>
                <th className="px-5 py-4">CRE</th>
                <th className="px-5 py-4 text-right">Previstos</th>
                <th className="px-5 py-4 text-right">Part. 1º Dia</th>
                <th className="px-5 py-4 text-right">Part. 2º Dia</th>
                <th className="px-5 py-4 text-right">Média Acertos (Foco)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {creComparisonData.map((row, idx) => {
                const isCurrent = selectedCre === row.cre;
                return (
                  <tr 
                    key={idx} 
                    className={`transition-colors ${isCurrent ? "bg-amber-50/50 hover:bg-amber-50" : "hover:bg-slate-50/50"}`}
                  >
                    <td className="px-5 py-4 font-bold text-slate-800">
                      {row.cre}
                      {isCurrent && <span className="ml-2 text-[10px] bg-amber-200 text-amber-800 px-1.5 py-0.5 rounded-md font-bold">Foco</span>}
                    </td>
                    <td className="px-5 py-4 text-right text-slate-700">{row.totalPrevisto}</td>
                    <td className="px-5 py-4 text-right text-indigo-600 font-semibold">{row.participacaoD1.toFixed(1)}%</td>
                    <td className="px-5 py-4 text-right text-cyan-600 font-semibold">{row.participacaoD2.toFixed(1)}%</td>
                    <td className="px-5 py-4 text-right">
                      <span className="inline-flex items-center justify-center px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-100/50 rounded-lg text-xs font-black">
                        {row.averagePerformance.toFixed(1)}%
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
