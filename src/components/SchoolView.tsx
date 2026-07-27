import { useState, useMemo, useEffect } from "react";
import { Student, MetaData } from "../types";
import { calculateMetrics, SUBJECT_NAMES, SUBJECT_COLORS } from "../utils";
import SearchableSelect from "./SearchableSelect";
import SearchableMultiSelect from "./SearchableMultiSelect";
import { School, Users, CheckCircle2, Award, Search, HelpCircle, GraduationCap, BarChart2, Sparkles, TrendingUp, BookOpen, Calendar } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, LabelList, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from "recharts";
import { motion } from "motion/react";

interface SchoolViewProps {
  students: Student[];
  meta: MetaData;
}

export default function SchoolView({ students, meta }: SchoolViewProps) {
  const [selectedCre, setSelectedCre] = useState<string>("");
  const [selectedEscola, setSelectedEscola] = useState<string>("");
  const [selectedAnos, setSelectedAnos] = useState<string[]>(meta.anos || []);
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(Object.keys(SUBJECT_NAMES));

  // Filter available schools when a CRE is selected
  const availableEscolas = useMemo(() => {
    if (!selectedCre) return meta.escolas;
    return meta.escolas.filter(escola => meta.escolaCreMap[escola] === selectedCre);
  }, [meta, selectedCre]);

  // Adjust school selection if it's no longer in the filtered list
  useEffect(() => {
    if (selectedEscola && !availableEscolas.includes(selectedEscola)) {
      setSelectedEscola("");
    }
  }, [availableEscolas, selectedEscola]);

  // Auto-fill CRE if a school is selected directly (since each school has a 1-to-1 mapping with its CRE)
  useEffect(() => {
    if (selectedEscola) {
      const cre = meta.escolaCreMap[selectedEscola];
      if (cre && cre !== selectedCre) {
        setSelectedCre(cre);
      }
    }
  }, [selectedEscola, meta, selectedCre]);

  // Calculations for selected school
  const schoolStudents = useMemo(() => {
    return students.filter(s => {
      if (selectedEscola && s.escola !== selectedEscola) return false;
      if (selectedCre && s.cre !== selectedCre) return false;
      if (selectedAnos.length > 0 && !selectedAnos.includes(s.ano)) return false;
      return true;
    });
  }, [students, selectedEscola, selectedCre, selectedAnos]);

  // calculations for the CRE (as comparison)
  const creStudents = useMemo(() => {
    if (!selectedCre) return [];
    return students.filter(s => {
      if (s.cre !== selectedCre) return false;
      if (selectedAnos.length > 0 && !selectedAnos.includes(s.ano)) return false;
      return true;
    });
  }, [students, selectedCre, selectedAnos]);

  // calculations for all network (as comparison)
  const smeStudents = useMemo(() => {
    return students.filter(s => {
      if (selectedAnos.length > 0 && !selectedAnos.includes(s.ano)) return false;
      return true;
    });
  }, [students, selectedAnos]);

  // Calculate metrics
  const schoolMetrics = useMemo(() => calculateMetrics(schoolStudents), [schoolStudents]);
  const creMetrics = useMemo(() => calculateMetrics(creStudents), [creStudents]);
  const smeMetrics = useMemo(() => calculateMetrics(smeStudents), [smeStudents]);

  // Overall performance of selected subjects in school
  const schoolOverallPerformance = useMemo(() => {
    let sum = 0;
    let count = 0;
    for (const key of selectedSubjects) {
      const val = schoolMetrics.acertos[key as keyof typeof schoolMetrics.acertos];
      if (val !== null) {
        sum += val;
        count++;
      }
    }
    return count > 0 ? sum / count : 0;
  }, [schoolMetrics, selectedSubjects]);

  // Format data for school vs regional vs municipal comparison chart
  const comparisonChartData = useMemo(() => {
    if (!selectedEscola) return [];

    return Object.entries(schoolMetrics.acertos)
      .filter(([key, val]) => val !== null && selectedSubjects.includes(key))
      .map(([key, val]) => {
        const item: any = {
          subject: SUBJECT_NAMES[key] || key,
          "Esta Escola (%)": Number((val as any || 0).toFixed(1)),
          "Média da Rede (SME) (%)": Number(((smeMetrics.acertos as any)[key] || 0).toFixed(1))
        };
        if (selectedCre) {
          item["Média Regional (CRE) (%)"] = Number(((creMetrics.acertos as any)[key] || 0).toFixed(1));
        }
        return item;
      });
  }, [selectedEscola, selectedCre, schoolMetrics, creMetrics, smeMetrics, selectedSubjects]);

  // Performance by Year/Grade within this school
  const gradeBreakdown = useMemo(() => {
    if (!selectedEscola) return [];
    
    // Group school students by grade
    const grades: Record<string, Student[]> = {};
    for (const s of schoolStudents) {
      if (!s.ano) continue;
      if (!grades[s.ano]) {
        grades[s.ano] = [];
      }
      grades[s.ano].push(s);
    }

    return Object.entries(grades).map(([gradeName, gradeStudents]) => {
      const metrics = calculateMetrics(gradeStudents);
      
      // Calculate average of ONLY selected subjects
      let sum = 0;
      let count = 0;
      for (const key of selectedSubjects) {
        const val = metrics.acertos[key as keyof typeof metrics.acertos];
        if (val !== null) {
          sum += val;
          count++;
        }
      }
      const avgPerf = count > 0 ? sum / count : 0;
      
      return {
        grade: gradeName,
        metrics,
        averagePerformance: avgPerf
      };
    }).sort((a, b) => a.grade.localeCompare(b.grade));
  }, [selectedEscola, schoolStudents, selectedSubjects]);

  return (
    <div className="flex flex-col gap-6" id="school-view-container">
      {/* Search Filters Rail */}
      <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SearchableSelect
            label="Coordenadoria Regional (CRE)"
            placeholder="Todas as CREs"
            options={meta.cres}
            value={selectedCre}
            onChange={setSelectedCre}
            icon={<Search className="w-4 h-4" />}
          />
          <SearchableSelect
            label="Unidade Escolar"
            placeholder={selectedCre ? "Selecione a Escola" : "Digite para buscar escola..."}
            options={availableEscolas}
            value={selectedEscola}
            onChange={setSelectedEscola}
            icon={<School className="w-4 h-4" />}
          />
          <SearchableMultiSelect
            label="Agrupamento / Ano Final"
            placeholder="Selecione os Anos"
            options={meta.anos}
            value={selectedAnos}
            onChange={setSelectedAnos}
            icon={<Calendar className="w-4 h-4" />}
          />
          <SearchableMultiSelect
            label="Componentes Curriculares"
            placeholder="Selecione as Disciplinas"
            options={Object.keys(SUBJECT_NAMES)}
            value={selectedSubjects}
            onChange={setSelectedSubjects}
            icon={<BookOpen className="w-4 h-4" />}
            labelMap={SUBJECT_NAMES}
          />
        </div>
      </div>

      {!selectedEscola ? (
        /* Unselected State Notice Card */
        <div className="bg-slate-50 border border-dashed border-slate-200 rounded-3xl p-16 text-center flex flex-col items-center justify-center gap-4 text-slate-400">
          <div className="p-4 bg-white rounded-2xl shadow-sm text-slate-500">
            <School className="w-12 h-12" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-800">Selecione uma Escola</h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto mt-1">
              Use a caixa de pesquisa digitável acima para encontrar e selecionar a Unidade Escolar desejada para analisar os indicadores de participação e desempenho.
            </p>
          </div>
        </div>
      ) : (
        /* Selected School Dashboard */
        <div className="contents">
          {/* Bento metrics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* School Name block */}
            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4 col-span-1 sm:col-span-2 lg:col-span-1 bg-gradient-to-br from-white to-slate-50">
              <div className="p-3.5 bg-slate-900 rounded-2xl text-white">
                <School className="w-6 h-6" />
              </div>
              <div className="truncate">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Escola Selecionada</p>
                <h3 className="text-lg font-black text-slate-800 tracking-tight truncate max-w-[240px]" title={selectedEscola}>
                  {selectedEscola}
                </h3>
                <p className="text-xs text-slate-500 font-bold">{selectedCre || meta.escolaCreMap[selectedEscola]}</p>
              </div>
            </div>

            {/* Expected Student Count */}
            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4">
              <div className="p-3.5 bg-slate-50 rounded-2xl text-slate-700">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Público Previsto</p>
                <h3 className="text-2xl font-black text-slate-800 tracking-tight">{schoolMetrics.totalPrevisto}</h3>
                <p className="text-xs text-slate-400 font-medium">Alunos previstos para avaliação</p>
              </div>
            </div>

            {/* Participation rates */}
            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4">
              <div className="p-3.5 bg-indigo-50 rounded-2xl text-indigo-600">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="flex-1">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Participação na Unidade</p>
                <div className="flex justify-between items-baseline mt-1">
                  <span className="text-sm text-slate-500">1º Dia: <strong className="text-indigo-600">{schoolMetrics.participacaoD1.toFixed(1)}%</strong></span>
                  <span className="text-sm text-slate-500">2º Dia: <strong className="text-cyan-600">{schoolMetrics.participacaoD2.toFixed(1)}%</strong></span>
                </div>
                <div className="h-1.5 w-full bg-slate-100 rounded-full mt-2 overflow-hidden flex">
                  <div className="bg-indigo-500 h-full" style={{ width: `${schoolMetrics.participacaoD1}%` }} />
                  <div className="bg-cyan-500 h-full" style={{ width: `${schoolMetrics.participacaoD2}%` }} />
                </div>
              </div>
            </div>

            {/* Média de Acertos */}
            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4">
              <div className="p-3.5 bg-emerald-50 rounded-2xl text-emerald-600">
                <Award className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Média de Acertos</p>
                <h3 className="text-2xl font-black text-emerald-600 tracking-tight">
                  {schoolOverallPerformance.toFixed(1)}%
                </h3>
                <p className="text-xs text-slate-400 font-medium">Média geral da escola</p>
              </div>
            </div>
          </div>

          {/* Performance Comparison Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-4 lg:col-span-2">
              <div className="flex items-center gap-2">
                <BarChart2 className="w-5 h-5 text-slate-600" />
                <h3 className="text-base font-bold text-slate-800">Comparativo de Desempenho</h3>
              </div>
              <p className="text-xs text-slate-500 -mt-2">
                Comparativo de rendimento da escola vs. a média regional (CRE) e geral da rede municipal de Goiânia (SME).
              </p>

              <div className="h-80 w-full mt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={comparisonChartData} margin={{ top: 25, right: 10, left: -20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="subject" tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 110]} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                    <Bar dataKey="Esta Escola (%)" fill="#0f172a" radius={[4, 4, 0, 0]}>
                      <LabelList 
                        dataKey="Esta Escola (%)" 
                        position="top" 
                        formatter={(val: any) => `${val}%`} 
                        style={{ fill: '#0f172a', fontSize: 9, fontWeight: '700' }} 
                      />
                    </Bar>
                    {selectedCre && (
                      <Bar dataKey="Média Regional (CRE) (%)" fill="#6366f1" radius={[4, 4, 0, 0]}>
                        <LabelList 
                          dataKey="Média Regional (CRE) (%)" 
                          position="top" 
                          formatter={(val: any) => `${val}%`} 
                          style={{ fill: '#4f46e5', fontSize: 9, fontWeight: '700' }} 
                        />
                      </Bar>
                    )}
                    <Bar dataKey="Média da Rede (SME) (%)" fill="#94a3b8" radius={[4, 4, 0, 0]}>
                      <LabelList 
                        dataKey="Média da Rede (SME) (%)" 
                        position="top" 
                        formatter={(val: any) => `${val}%`} 
                        style={{ fill: '#475569', fontSize: 9, fontWeight: '700' }} 
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Grade breakdown inside the school */}
            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-slate-600" />
                <h3 className="text-base font-bold text-slate-800">Desempenho por Ano / Série</h3>
              </div>
              <p className="text-xs text-slate-500 -mt-2">
                Média de acertos consolidada de cada ano letivo avaliado dentro da escola.
              </p>

              <div className="flex-1 flex flex-col justify-center gap-4 mt-2">
                {gradeBreakdown.length === 0 ? (
                  <div className="text-center py-8 text-slate-400 text-sm">
                    Nenhum dado por ano disponível para esta escola.
                  </div>
                ) : (
                  gradeBreakdown.map((row, idx) => {
                    const percentage = row.averagePerformance;
                    let colorClass = "bg-emerald-500";
                    if (percentage < 50) colorClass = "bg-red-500";
                    else if (percentage < 70) colorClass = "bg-amber-500";

                    return (
                      <div key={idx} className="flex flex-col gap-1.5">
                        <div className="flex justify-between text-sm font-semibold text-slate-700">
                          <span className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-slate-950" />
                            {row.grade}
                          </span>
                          <span>{percentage.toFixed(1)}%</span>
                        </div>
                        <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div className={`h-full ${colorClass} rounded-full`} style={{ width: `${percentage}%` }} />
                        </div>
                        <div className="flex justify-between text-[11px] text-slate-400 font-medium">
                          <span>Previstos: <strong className="text-slate-600">{row.metrics.totalPrevisto}</strong></span>
                          <span>Participação D1: <strong className="text-indigo-500">{row.metrics.participacaoD1.toFixed(0)}%</strong></span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Table detailing Grade metrics in school */}
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 overflow-hidden flex flex-col gap-4">
            <h3 className="text-base font-bold text-slate-800">Quadro de Indicadores por Agrupamento</h3>
            <div className="overflow-x-auto border border-slate-100 rounded-2xl">
              <table className="w-full text-left text-sm text-slate-600 border-collapse">
                <thead className="bg-slate-50 text-slate-700 text-xs font-bold uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-4">Agrupamento</th>
                    <th className="px-6 py-4 text-center">Matrículas</th>
                    <th className="px-6 py-4 text-center">Avaliados D1</th>
                    <th className="px-6 py-4 text-center">Part. D1 %</th>
                    <th className="px-6 py-4 text-center">Avaliados D2</th>
                    <th className="px-6 py-4 text-center">Part. D2 %</th>
                    <th className="px-6 py-4 text-center">Desempenho Geral</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {gradeBreakdown.map((row, index) => (
                    <tr key={index} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-6 py-4 font-bold text-slate-800">{row.grade}</td>
                      <td className="px-6 py-4 text-center text-slate-700">{row.metrics.totalPrevisto}</td>
                      <td className="px-6 py-4 text-center">{row.metrics.avaliadosD1}</td>
                      <td className="px-6 py-4 text-center text-indigo-600 font-bold">{row.metrics.participacaoD1.toFixed(1)}%</td>
                      <td className="px-6 py-4 text-center">{row.metrics.avaliadosD2}</td>
                      <td className="px-6 py-4 text-center text-cyan-600 font-bold">{row.metrics.participacaoD2.toFixed(1)}%</td>
                      <td className="px-6 py-4 text-center">
                        <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-full py-1 px-3 text-xs font-black">
                          {row.averagePerformance.toFixed(1)}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
