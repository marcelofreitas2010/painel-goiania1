import { useState, useMemo, useEffect } from "react";
import { Student, MetaData } from "../types";
import { SUBJECT_NAMES, SUBJECT_COLORS } from "../utils";
import SearchableSelect from "./SearchableSelect";
import SearchableMultiSelect from "./SearchableMultiSelect";
import { School, BookOpen, SlidersHorizontal, ArrowUpDown, Award, BarChart3, HelpCircle, Calendar, TrendingUp, TrendingDown } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, LabelList } from "recharts";
import { motion } from "motion/react";

interface SchoolCompareViewProps {
  students: Student[];
  meta: MetaData;
}

export default function SchoolCompareView({ students, meta }: SchoolCompareViewProps) {
  const [selectedSubject, setSelectedSubject] = useState<string>("HIST");
  const [selectedCres, setSelectedCres] = useState<string[]>([]);
  const [selectedAnos, setSelectedAnos] = useState<string[]>([]);
  const [selectedSchools, setSelectedSchools] = useState<string[]>([]);
  const [sortAsc, setSortAsc] = useState<boolean>(false); // Default is descending (falsy asc)
  const [participationSortAsc, setParticipationSortAsc] = useState<boolean>(false); // Default is descending

  // Get all subjects options list
  const subjectOptions = useMemo(() => {
    return Object.keys(SUBJECT_NAMES);
  }, []);

  // Filter school options in scope of selected CREs and selected Years
  const schoolsInScope = useMemo(() => {
    return Array.from(new Set(
      students
        .filter(s => {
          if (selectedCres.length > 0 && !selectedCres.includes(s.cre)) return false;
          if (selectedAnos.length > 0 && !selectedAnos.includes(s.ano)) return false;
          return true;
        })
        .map(s => s.escola)
        .filter(Boolean)
    )).sort();
  }, [students, selectedCres, selectedAnos]);

  // Sync selected schools when scope changes (select all by default)
  useEffect(() => {
    setSelectedSchools(schoolsInScope);
  }, [schoolsInScope]);

  // Calculate scores for each selected school
  const schoolScores = useMemo(() => {
    if (selectedSchools.length === 0) return [];

    const list = selectedSchools.map(schoolName => {
      const schoolStudents = students.filter(s => 
        s.escola === schoolName && 
        (selectedCres.length === 0 || selectedCres.includes(s.cre)) &&
        (selectedAnos.length === 0 || selectedAnos.includes(s.ano))
      );
      const total = schoolStudents.length;

      // Find the CRE for this school
      const matchedStudent = students.find(s => s.escola === schoolName);
      const schoolCre = matchedStudent?.cre || "SME";
      const displayName = `${schoolCre} - ${schoolName}`;

      if (total === 0) {
        return { 
          school: displayName, 
          schoolOnly: schoolName,
          cre: schoolCre,
          value: 0, 
          total: 0 
        };
      }

      const isDay1 = ["HIST", "ING", "EDFIS", "ER"].includes(selectedSubject);
      let evaluatedCount = 0;
      let sum = 0;

      for (const s of schoolStudents) {
        const val = s.acertos[selectedSubject as keyof typeof s.acertos];
        if (val !== null) {
          if (selectedSubject === "ER") {
            if (s.presencaD1) {
              evaluatedCount++;
              sum += val;
            }
          } else if (isDay1) {
            if (s.presencaD1) {
              evaluatedCount++;
              sum += val;
            }
          } else {
            if (s.presencaD2) {
              evaluatedCount++;
              sum += val;
            }
          }
        }
      }

      const pct = evaluatedCount > 0 ? (sum / (evaluatedCount * 10)) * 100 : 0;

      return {
        school: displayName,
        schoolOnly: schoolName,
        cre: schoolCre,
        value: Number(pct.toFixed(1)),
        total: evaluatedCount
      };
    });

    // Sort according to preference (default is descending: highest to lowest)
    list.sort((a, b) => {
      return sortAsc ? a.value - b.value : b.value - a.value;
    });

    return list.filter(item => item.total > 0);
  }, [students, selectedSchools, selectedSubject, selectedCres, selectedAnos, sortAsc]);

  // Calculate top 10 and bottom 10 schools in the current scope of selectedCres and selectedAnos
  const schoolsPerformanceRank = useMemo(() => {
    const schools = Array.from(new Set(
      students
        .filter(s => {
          if (selectedCres.length > 0 && !selectedCres.includes(s.cre)) return false;
          if (selectedAnos.length > 0 && !selectedAnos.includes(s.ano)) return false;
          return true;
        })
        .map(s => s.escola)
        .filter(Boolean)
    ));

    const list = schools.map(schoolName => {
      const schoolStudents = students.filter(s => 
        s.escola === schoolName && 
        (selectedCres.length === 0 || selectedCres.includes(s.cre)) &&
        (selectedAnos.length === 0 || selectedAnos.includes(s.ano))
      );
      const total = schoolStudents.length;

      const matchedStudent = students.find(s => s.escola === schoolName);
      const schoolCre = matchedStudent?.cre || "SME";
      const displayName = `${schoolCre} - ${schoolName}`;

      if (total === 0) {
        return {
          school: displayName,
          schoolOnly: schoolName,
          cre: schoolCre,
          value: 0,
          total: 0
        };
      }

      const isDay1 = ["HIST", "ING", "EDFIS", "ER"].includes(selectedSubject);
      let evaluatedCount = 0;
      let sum = 0;

      for (const s of schoolStudents) {
        const val = s.acertos[selectedSubject as keyof typeof s.acertos];
        if (val !== null) {
          if (selectedSubject === "ER") {
            if (s.presencaD1) {
              evaluatedCount++;
              sum += val;
            }
          } else if (isDay1) {
            if (s.presencaD1) {
              evaluatedCount++;
              sum += val;
            }
          } else {
            if (s.presencaD2) {
              evaluatedCount++;
              sum += val;
            }
          }
        }
      }

      const pct = evaluatedCount > 0 ? (sum / (evaluatedCount * 10)) * 100 : 0;

      return {
        school: displayName,
        schoolOnly: schoolName,
        cre: schoolCre,
        value: Number(pct.toFixed(1)),
        total: evaluatedCount
      };
    }).filter(item => item.total > 0);

    // Sort descending for top 10
    const sortedDesc = [...list].sort((a, b) => b.value - a.value);
    const top10 = sortedDesc.slice(0, 10);

    // Sort ascending for bottom 10 (lowest first)
    const sortedAsc = [...list].sort((a, b) => a.value - b.value);
    const bottom10Raw = sortedAsc.slice(0, 10);
    // Sort descending so highest of bottom is at top
    const bottom10 = [...bottom10Raw].sort((a, b) => b.value - a.value);

    return { top10, bottom10 };
  }, [students, selectedCres, selectedAnos, selectedSubject]);

  // Calculate participation data for selected schools, filtered by selectedCres and selectedAnos
  const schoolsParticipationData = useMemo(() => {
    if (selectedSchools.length === 0) return [];

    const list = selectedSchools.map(schoolName => {
      const schoolStudents = students.filter(s => 
        s.escola === schoolName && 
        (selectedCres.length === 0 || selectedCres.includes(s.cre)) &&
        (selectedAnos.length === 0 || selectedAnos.includes(s.ano))
      );
      const total = schoolStudents.length;

      const matchedStudent = students.find(s => s.escola === schoolName);
      const schoolCre = matchedStudent?.cre || "SME";
      const displayName = `${schoolCre} - ${schoolName}`;

      if (total === 0) {
        return {
          school: displayName,
          schoolOnly: schoolName,
          cre: schoolCre,
          d1Percent: 0,
          d2Percent: 0,
          overallPercent: 0,
          total: 0
        };
      }

      const presentD1 = schoolStudents.filter(s => s.presencaD1).length;
      const presentD2 = schoolStudents.filter(s => s.presencaD2).length;

      const d1Percent = Number(((presentD1 / total) * 100).toFixed(1));
      const d2Percent = Number(((presentD2 / total) * 100).toFixed(1));
      const overallPercent = Number((((presentD1 + presentD2) / (total * 2)) * 100).toFixed(1));

      return {
        school: displayName,
        schoolOnly: schoolName,
        cre: schoolCre,
        d1Percent,
        d2Percent,
        overallPercent,
        total
      };
    }).filter(item => item.total > 0);

    return list;
  }, [students, selectedSchools, selectedCres, selectedAnos]);

  // Calculate participation data for ALL schools in the current scope of selectedCres and selectedAnos (ignoring selectedSchools and selectedSubject)
  const schoolsAllParticipationData = useMemo(() => {
    const schools = Array.from(new Set(
      students
        .filter(s => {
          if (selectedCres.length > 0 && !selectedCres.includes(s.cre)) return false;
          if (selectedAnos.length > 0 && !selectedAnos.includes(s.ano)) return false;
          return true;
        })
        .map(s => s.escola)
        .filter(Boolean)
    ));

    const list = schools.map(schoolName => {
      const schoolStudents = students.filter(s => 
        s.escola === schoolName && 
        (selectedCres.length === 0 || selectedCres.includes(s.cre)) &&
        (selectedAnos.length === 0 || selectedAnos.includes(s.ano))
      );
      const total = schoolStudents.length;

      const matchedStudent = students.find(s => s.escola === schoolName);
      const schoolCre = matchedStudent?.cre || "SME";
      const displayName = `${schoolCre} - ${schoolName}`;

      if (total === 0) {
        return {
          school: displayName,
          schoolOnly: schoolName,
          cre: schoolCre,
          overallPercent: 0,
          total: 0
        };
      }

      const presentD1 = schoolStudents.filter(s => s.presencaD1).length;
      const presentD2 = schoolStudents.filter(s => s.presencaD2).length;

      const overallPercent = Number((((presentD1 + presentD2) / (total * 2)) * 100).toFixed(1));

      return {
        school: displayName,
        schoolOnly: schoolName,
        cre: schoolCre,
        overallPercent,
        total
      };
    }).filter(item => item.total > 0);

    return list;
  }, [students, selectedCres, selectedAnos]);

  // Top 10 & Bottom 10 by overall participation based on all schools matching CRE & Year (ignoring selectedSchools and selectedSubject)
  const participationRank = useMemo(() => {
    const list = [...schoolsAllParticipationData];
    
    // Sort descending for top 10
    const sortedDesc = [...list].sort((a, b) => b.overallPercent - a.overallPercent);
    const top10 = sortedDesc.slice(0, 10);

    // Sort ascending for bottom 10 (lowest first)
    const sortedAsc = [...list].sort((a, b) => a.overallPercent - b.overallPercent);
    const bottom10Raw = sortedAsc.slice(0, 10);
    // Sort descending so highest of bottom is at top
    const bottom10 = [...bottom10Raw].sort((a, b) => b.overallPercent - a.overallPercent);

    return { top10, bottom10 };
  }, [schoolsAllParticipationData]);

  // Sorted list for Day 1 participation
  const sortedDay1Participation = useMemo(() => {
    return [...schoolsParticipationData].sort((a, b) => {
      return participationSortAsc ? a.d1Percent - b.d1Percent : b.d1Percent - a.d1Percent;
    });
  }, [schoolsParticipationData, participationSortAsc]);

  // Sorted list for Day 2 participation
  const sortedDay2Participation = useMemo(() => {
    return [...schoolsParticipationData].sort((a, b) => {
      return participationSortAsc ? a.d2Percent - b.d2Percent : b.d2Percent - a.d2Percent;
    });
  }, [schoolsParticipationData, participationSortAsc]);

  // Get active subject color
  const activeColor = SUBJECT_COLORS[selectedSubject] || "#3b82f6";

  // Dynamic height of the chart container depending on the number of schools compared
  const chartHeight = Math.max(300, schoolScores.length * 48);
  const participationChartHeight = Math.max(300, schoolsParticipationData.length * 36);

  return (
    <div className="flex flex-col gap-6" id="school-compare-view">
      
      {/* Filter and Slicers Header */}
      <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-4">
        <div className="flex items-center gap-2 text-slate-800 border-b border-slate-50 pb-3">
          <SlidersHorizontal className="w-5 h-5 text-slate-500" />
          <h2 className="text-lg font-bold">Filtros de Comparação de Escolas</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Subject Selector */}
          <SearchableSelect
            label="Componente Curricular"
            placeholder="Selecione o Componente"
            options={subjectOptions.map(code => SUBJECT_NAMES[code] || code)}
            value={SUBJECT_NAMES[selectedSubject] || ""}
            onChange={(name) => {
              const code = Object.keys(SUBJECT_NAMES).find(key => SUBJECT_NAMES[key] === name);
              if (code) setSelectedSubject(code);
            }}
            icon={<BookOpen className="w-4 h-4" />}
          />

          {/* CRE Selector (Multi-select) */}
          <SearchableMultiSelect
            label="Coordenadoria Regional (CRE)"
            placeholder="Selecione as CREs"
            options={meta.cres}
            value={selectedCres}
            onChange={setSelectedCres}
            icon={<Award className="w-4 h-4" />}
          />

          {/* Year/Agrupamento Selector (Multi-select) */}
          <SearchableMultiSelect
            label="Agrupamento / Ano"
            placeholder="Selecione os Anos"
            options={meta.anos}
            value={selectedAnos}
            onChange={setSelectedAnos}
            icon={<Calendar className="w-4 h-4" />}
          />

          {/* Schools Selector (Multi-select) */}
          <SearchableMultiSelect
            label="Escolas para Comparar"
            placeholder="Selecione as Escolas"
            options={schoolsInScope}
            value={selectedSchools}
            onChange={setSelectedSchools}
            icon={<School className="w-4 h-4" />}
          />
        </div>
      </div>

      {/* NEW SECTION: Participation Rates Top/Bottom 10 and Full Day 1/Day 2 Lists */}
      <div className="flex flex-col gap-6" id="participation-rates-analytics-section">
        
        {/* Top & Bottom 10 Participation side-by-side charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" id="participation-rank-grid">
          {/* Top 10 Participation Card */}
          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-5">
            <div>
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-indigo-600" />
                Top 10 Escolas - Maior Participação Geral
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Escolas com os maiores percentuais médios de participação (1º e 2º dia combinados).
              </p>
            </div>

            {participationRank.top10.length === 0 ? (
              <div className="h-80 border border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center gap-2 text-slate-400">
                <HelpCircle className="w-8 h-8 text-slate-300" />
                <p className="text-xs font-bold text-slate-500">Sem dados disponíveis</p>
              </div>
            ) : (
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={participationRank.top10}
                    layout="vertical"
                    margin={{ top: 5, right: 45, left: -10, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f1f5f9" />
                    <XAxis 
                      type="number" 
                      domain={[0, 110]} 
                      tick={{ fill: '#64748b', fontSize: 10 }} 
                      axisLine={false} 
                      tickLine={false} 
                    />
                    <YAxis 
                      type="category" 
                      dataKey="schoolOnly" 
                      width={130} 
                      tick={{ fill: '#334155', fontSize: 9, fontWeight: '600' }} 
                      axisLine={false} 
                      tickLine={false} 
                    />
                    <Tooltip
                      contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                      formatter={(val: any, name: any, props: any) => [
                        `${val}%`, 
                        `Presença Média (Total: ${props.payload.total} alunos)`
                      ]}
                    />
                    <Bar 
                      dataKey="overallPercent" 
                      fill="#6366f1" 
                      radius={[0, 6, 6, 0]} 
                      barSize={18}
                    >
                      <LabelList 
                        dataKey="overallPercent" 
                        position="right" 
                        formatter={(val: any) => `${val}%`} 
                        style={{ fill: '#4f46e5', fontSize: 10, fontWeight: '800' }} 
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Bottom 10 Participation Card */}
          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-5">
            <div>
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <TrendingDown className="w-5 h-5 text-rose-500" />
                10 Escolas com Menor Participação Geral
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Escolas com os menores percentuais médios de participação (1º e 2º dia combinados).
              </p>
            </div>

            {participationRank.bottom10.length === 0 ? (
              <div className="h-80 border border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center gap-2 text-slate-400">
                <HelpCircle className="w-8 h-8 text-slate-300" />
                <p className="text-xs font-bold text-slate-500">Sem dados disponíveis</p>
              </div>
            ) : (
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={participationRank.bottom10}
                    layout="vertical"
                    margin={{ top: 5, right: 45, left: -10, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f1f5f9" />
                    <XAxis 
                      type="number" 
                      domain={[0, 110]} 
                      tick={{ fill: '#64748b', fontSize: 10 }} 
                      axisLine={false} 
                      tickLine={false} 
                    />
                    <YAxis 
                      type="category" 
                      dataKey="schoolOnly" 
                      width={130} 
                      tick={{ fill: '#334155', fontSize: 9, fontWeight: '600' }} 
                      axisLine={false} 
                      tickLine={false} 
                    />
                    <Tooltip
                      contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                      formatter={(val: any, name: any, props: any) => [
                        `${val}%`, 
                        `Presença Média (Total: ${props.payload.total} alunos)`
                      ]}
                    />
                    <Bar 
                      dataKey="overallPercent" 
                      fill="#f43f5e" 
                      radius={[0, 6, 6, 0]} 
                      barSize={18}
                    >
                      <LabelList 
                        dataKey="overallPercent" 
                        position="right" 
                        formatter={(val: any) => `${val}%`} 
                        style={{ fill: '#be123c', fontSize: 10, fontWeight: '800' }} 
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        {/* Participation Day 1 & Day 2 Side-by-Side full lists */}
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-50 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-indigo-500" />
                Percentual de Participação por Escola
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Compare a presença real de estudantes no 1º Dia (História, Inglês, Ed. Física, E.R.) e 2º Dia (Geografia, Ciências, Arte).
              </p>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-center">
              <button
                type="button"
                onClick={() => setParticipationSortAsc(!participationSortAsc)}
                className="inline-flex items-center gap-2 px-3.5 h-10 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
                <span>Ordem: {participationSortAsc ? "Crescente" : "Decrescente"}</span>
              </button>
            </div>
          </div>

          {schoolsParticipationData.length === 0 ? (
            <div className="h-64 border border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center gap-2 text-slate-400">
              <HelpCircle className="w-10 h-10 text-slate-300" />
              <p className="text-sm font-bold text-slate-500">Nenhuma escola selecionada ou disponível</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Day 1 Participation Chart */}
              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-indigo-500 mb-3 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
                  Percentual de Participação das escolas no primeiro dia
                </h4>
                <div className="overflow-y-auto pr-2 max-h-[450px] scrollbar-thin border border-slate-50 rounded-2xl p-2 bg-slate-50/20">
                  <div style={{ height: `${participationChartHeight}px` }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={sortedDay1Participation}
                        layout="vertical"
                        margin={{ top: 5, right: 45, left: 10, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f1f5f9" />
                        <XAxis type="number" domain={[0, 110]} tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
                        <YAxis type="category" dataKey="school" width={180} tick={{ fill: '#334155', fontSize: 9, fontWeight: '600' }} axisLine={false} tickLine={false} />
                        <Tooltip
                          contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '11px' }}
                          formatter={(val: any) => [`${val}%`, "Presença 1º Dia"]}
                        />
                        <Bar dataKey="d1Percent" fill="#4f46e5" radius={[0, 4, 4, 0]} barSize={14}>
                          <LabelList dataKey="d1Percent" position="right" formatter={(val: any) => `${val}%`} style={{ fill: '#4338ca', fontSize: 9, fontWeight: '800' }} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Day 2 Participation Chart */}
              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-cyan-500 mb-3 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-cyan-500"></span>
                  Percentual de Participação das escolas no segundo dia
                </h4>
                <div className="overflow-y-auto pr-2 max-h-[450px] scrollbar-thin border border-slate-50 rounded-2xl p-2 bg-slate-50/20">
                  <div style={{ height: `${participationChartHeight}px` }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={sortedDay2Participation}
                        layout="vertical"
                        margin={{ top: 5, right: 45, left: 10, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f1f5f9" />
                        <XAxis type="number" domain={[0, 110]} tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
                        <YAxis type="category" dataKey="school" width={180} tick={{ fill: '#334155', fontSize: 9, fontWeight: '600' }} axisLine={false} tickLine={false} />
                        <Tooltip
                          contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '11px' }}
                          formatter={(val: any) => [`${val}%`, "Presença 2º Dia"]}
                        />
                        <Bar dataKey="d2Percent" fill="#06b6d4" radius={[0, 4, 4, 0]} barSize={14}>
                          <LabelList dataKey="d2Percent" position="right" formatter={(val: any) => `${val}%`} style={{ fill: '#0e7490', fontSize: 9, fontWeight: '800' }} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

      </div>

      {/* Top 10 & Bottom 10 Side-by-Side Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" id="top-bottom-schools-grid">
        {/* Top 10 Card */}
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-5">
          <div>
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-emerald-600" />
              Top 10 Escolas - Maior Desempenho ({SUBJECT_NAMES[selectedSubject]})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Escolas com os maiores percentuais de acertos em {SUBJECT_NAMES[selectedSubject]} no escopo selecionado.
            </p>
          </div>

          {schoolsPerformanceRank.top10.length === 0 ? (
            <div className="h-80 border border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center gap-2 text-slate-400">
              <HelpCircle className="w-8 h-8 text-slate-300" />
              <p className="text-xs font-bold text-slate-500">Sem dados disponíveis</p>
            </div>
          ) : (
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={schoolsPerformanceRank.top10}
                  layout="vertical"
                  margin={{ top: 5, right: 45, left: -10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f1f5f9" />
                  <XAxis 
                    type="number" 
                    domain={[0, 110]} 
                    tick={{ fill: '#64748b', fontSize: 10 }} 
                    axisLine={false} 
                    tickLine={false} 
                  />
                  <YAxis 
                    type="category" 
                    dataKey="schoolOnly" 
                    width={130} 
                    tick={{ fill: '#334155', fontSize: 9, fontWeight: '600' }} 
                    axisLine={false} 
                    tickLine={false} 
                  />
                  <Tooltip
                    contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                    formatter={(val: any, name: any, props: any) => [
                      `${val}%`, 
                      `Acertos (N = ${props.payload.total} alunos)`
                    ]}
                    labelFormatter={(label, items) => {
                      if (items && items[0]) {
                        return items[0].payload.school;
                      }
                      return label;
                    }}
                  />
                  <Bar 
                    dataKey="value" 
                    fill="#10b981" 
                    radius={[0, 6, 6, 0]} 
                    barSize={18}
                  >
                    <LabelList 
                      dataKey="value" 
                      position="right" 
                      formatter={(val: any) => `${val}%`} 
                      style={{ fill: '#047857', fontSize: 10, fontWeight: '800' }} 
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Bottom 10 Card */}
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-5">
          <div>
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <TrendingDown className="w-5 h-5 text-rose-600" />
              10 Escolas com Menor Desempenho ({SUBJECT_NAMES[selectedSubject]})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Escolas com os menores percentuais de acertos em {SUBJECT_NAMES[selectedSubject]} no escopo selecionado.
            </p>
          </div>

          {schoolsPerformanceRank.bottom10.length === 0 ? (
            <div className="h-80 border border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center gap-2 text-slate-400">
              <HelpCircle className="w-8 h-8 text-slate-300" />
              <p className="text-xs font-bold text-slate-500">Sem dados disponíveis</p>
            </div>
          ) : (
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={schoolsPerformanceRank.bottom10}
                  layout="vertical"
                  margin={{ top: 5, right: 45, left: -10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f1f5f9" />
                  <XAxis 
                    type="number" 
                    domain={[0, 110]} 
                    tick={{ fill: '#64748b', fontSize: 10 }} 
                    axisLine={false} 
                    tickLine={false} 
                  />
                  <YAxis 
                    type="category" 
                    dataKey="schoolOnly" 
                    width={130} 
                    tick={{ fill: '#334155', fontSize: 9, fontWeight: '600' }} 
                    axisLine={false} 
                    tickLine={false} 
                  />
                  <Tooltip
                    contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                    formatter={(val: any, name: any, props: any) => [
                      `${val}%`, 
                      `Acertos (N = ${props.payload.total} alunos)`
                    ]}
                    labelFormatter={(label, items) => {
                      if (items && items[0]) {
                        return items[0].payload.school;
                      }
                      return label;
                    }}
                  />
                  <Bar 
                    dataKey="value" 
                    fill="#f43f5e" 
                    radius={[0, 6, 6, 0]} 
                    barSize={18}
                  >
                    <LabelList 
                      dataKey="value" 
                      position="right" 
                      formatter={(val: any) => `${val}%`} 
                      style={{ fill: '#be123c', fontSize: 10, fontWeight: '800' }} 
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Main Analysis Panel */}
      <div className="grid grid-cols-1 gap-6">
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-50 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-slate-600" />
                Desempenho Comparado: {SUBJECT_NAMES[selectedSubject]}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Gráfico horizontal ordenado mostrando o percentual de acertos de cada escola selecionada, identificada por sua CRE.
              </p>
            </div>

            {/* Sorting controls */}
            <div className="flex items-center gap-2 self-start sm:self-center">
              <button
                type="button"
                onClick={() => setSortAsc(!sortAsc)}
                className="inline-flex items-center gap-2 px-3.5 h-10 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
                <span>Ordem: {sortAsc ? "Crescente (Menores)" : "Decrescente (Maiores)"}</span>
              </button>
            </div>
          </div>

          {/* Chart stage */}
          {schoolScores.length === 0 ? (
            <div className="h-64 border border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center gap-2 text-slate-400">
              <HelpCircle className="w-10 h-10 text-slate-300" />
              <p className="text-sm font-bold text-slate-500">Nenhuma escola selecionada</p>
              <p className="text-xs text-slate-400 max-w-xs text-center">
                Utilize os filtros acima para selecionar as escolas que deseja comparar.
              </p>
            </div>
          ) : (
            <div className="overflow-y-auto pr-2 max-h-[600px] scrollbar-thin">
              <div style={{ height: `${chartHeight}px` }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={schoolScores}
                    layout="vertical"
                    margin={{ top: 10, right: 60, left: 10, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f1f5f9" />
                    <XAxis 
                      type="number" 
                      domain={[0, 110]} 
                      tick={{ fill: '#64748b', fontSize: 11 }} 
                      axisLine={false} 
                      tickLine={false} 
                    />
                    <YAxis 
                      type="category" 
                      dataKey="school" 
                      width={220} 
                      tick={{ fill: '#334155', fontSize: 10, fontWeight: '600' }} 
                      axisLine={false} 
                      tickLine={false} 
                    />
                    <Tooltip
                      contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                      formatter={(val: any, name: any, props: any) => [
                        `${val}%`, 
                        `Acertos (N = ${props.payload.total} alunos)`
                      ]}
                    />
                    <Bar 
                      dataKey="value" 
                      fill={activeColor} 
                      radius={[0, 8, 8, 0]} 
                      barSize={24}
                    >
                      <LabelList 
                        dataKey="value" 
                        position="right" 
                        formatter={(val: any) => `${val}%`} 
                        style={{ fill: '#1e293b', fontSize: 11, fontWeight: '800' }} 
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Quick Metrics Summary List */}
          {schoolScores.length > 0 && (
            <div className="border-t border-slate-100 pt-5 mt-2">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Ranking Detalhado ({schoolScores.length} escolas)</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {schoolScores.slice(0, 9).map((item, idx) => (
                  <div key={idx} className="p-3 bg-slate-50 border border-slate-100 rounded-xl flex items-center justify-between">
                    <div className="truncate mr-2">
                      <span className="text-slate-400 font-bold text-xs mr-1">{sortAsc ? schoolScores.length - idx : idx + 1}.</span>
                      <span className="text-xs font-extrabold text-slate-700 truncate">{item.school}</span>
                      <span className="text-[10px] text-slate-400 block font-normal">{item.total} alunos avaliados</span>
                    </div>
                    <span className="text-xs font-black px-2 py-1 bg-white border border-slate-100 rounded-md text-slate-800 shrink-0">
                      {item.value}%
                    </span>
                  </div>
                ))}
              </div>
              {schoolScores.length > 9 && (
                <p className="text-center text-xs text-slate-400 font-semibold mt-3">
                  + {schoolScores.length - 9} outras escolas exibidas no gráfico acima
                </p>
              )}
            </div>
          )}

        </div>
      </div>

    </div>
  );
}
