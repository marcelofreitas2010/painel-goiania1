import { useState, useMemo, useEffect } from "react";
import { Student, MetaData } from "../types";
import { SUBJECT_NAMES, SUBJECT_COLORS } from "../utils";
import SearchableSelect from "./SearchableSelect";
import SearchableMultiSelect from "./SearchableMultiSelect";
import { School, BookOpen, SlidersHorizontal, ArrowUpDown, Award, BarChart3, HelpCircle, Users, Calendar, TrendingUp, TrendingDown } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, LabelList } from "recharts";
import { motion } from "motion/react";

interface ClassCompareViewProps {
  students: Student[];
  meta: MetaData;
}

export default function ClassCompareView({ students, meta }: ClassCompareViewProps) {
  const [selectedSubject, setSelectedSubject] = useState<string>("HIST");
  const [selectedCre, setSelectedCre] = useState<string>("");
  const [selectedAno, setSelectedAno] = useState<string>("");
  const [selectedSchools, setSelectedSchools] = useState<string[]>([]);
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
  const [sortAsc, setSortAsc] = useState<boolean>(false); // Default is descending
  const [participationSortAsc, setParticipationSortAsc] = useState<boolean>(false); // Default is descending

  // Get all subjects options list
  const subjectOptions = useMemo(() => {
    return Object.keys(SUBJECT_NAMES);
  }, []);

  // Filter school options in scope of selected CRE and selected Year
  const schoolsInScope = useMemo(() => {
    return Array.from(new Set(
      students
        .filter(s => {
          if (selectedCre && s.cre !== selectedCre) return false;
          if (selectedAno && s.ano !== selectedAno) return false;
          return true;
        })
        .map(s => s.escola)
        .filter(Boolean)
    )).sort();
  }, [students, selectedCre, selectedAno]);

  // Sync selected schools when scope changes (select all by default)
  useEffect(() => {
    setSelectedSchools(schoolsInScope);
  }, [schoolsInScope]);

  // Get all unique classes (turmas) for any of the currently selected schools
  const classesInScope = useMemo(() => {
    if (selectedSchools.length === 0) return [];
    return Array.from(new Set(
      students
        .filter(s => {
          if (!selectedSchools.includes(s.escola)) return false;
          if (selectedAno && s.ano !== selectedAno) return false;
          return true;
        })
        .map(s => s.turma)
        .filter(Boolean)
    )).sort();
  }, [students, selectedSchools, selectedAno]);

  // Sync selected classes when the schools scope changes (select all by default)
  useEffect(() => {
    setSelectedClasses(classesInScope);
  }, [classesInScope]);

  // Calculate scores for each selected class (turma)
  const classScores = useMemo(() => {
    if (selectedSchools.length === 0 || selectedClasses.length === 0) return [];

    const classGroups: { [key: string]: Student[] } = {};
    for (const s of students) {
      if (!s.turma || !s.escola) continue;
      if (selectedCre && s.cre !== selectedCre) continue;
      if (selectedAno && s.ano !== selectedAno) continue;
      if (!selectedSchools.includes(s.escola)) continue;
      if (!selectedClasses.includes(s.turma)) continue;

      const key = `${s.escola}_${s.ano}_${s.turma}`;
      if (!classGroups[key]) {
        classGroups[key] = [];
      }
      classGroups[key].push(s);
    }

    const list: Array<{
      className: string;
      displayName: string;
      schoolName: string;
      creName: string;
      value: number;
      total: number;
    }> = [];

    for (const key of Object.keys(classGroups)) {
      const classStudents = classGroups[key];
      const total = classStudents.length;
      if (total === 0) continue;

      const firstStudent = classStudents[0];
      const schoolName = firstStudent.escola || "S/E";
      const creName = firstStudent.cre || "SME";
      const className = firstStudent.turma || "";

      const isDay1 = ["HIST", "ING", "EDFIS", "ER"].includes(selectedSubject);
      let evaluatedCount = 0;
      let sum = 0;

      for (const s of classStudents) {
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

      list.push({
        className,
        displayName: `${creName} - ${schoolName} - ${className} (${firstStudent.ano || ""})`,
        schoolName,
        creName,
        value: Number(pct.toFixed(1)),
        total: evaluatedCount
      });
    }

    // Sort according to preference (default is descending: highest to lowest)
    list.sort((a, b) => {
      return sortAsc ? a.value - b.value : b.value - a.value;
    });

    return list;
  }, [students, selectedSchools, selectedClasses, selectedSubject, selectedAno, sortAsc, selectedCre]);

  // Calculate participant statistics based on the currently filtered scope
  const participantStats = useMemo(() => {
    const filtered = students.filter(s => {
      if (selectedCre && s.cre !== selectedCre) return false;
      if (selectedAno && s.ano !== selectedAno) return false;
      if (selectedSchools.length > 0 && !selectedSchools.includes(s.escola)) return false;
      if (selectedClasses.length > 0 && !selectedClasses.includes(s.turma)) return false;
      return true;
    });

    const schoolsD1 = new Set<string>();
    const schoolsD2 = new Set<string>();
    const classesD1 = new Set<string>();
    const classesD2 = new Set<string>();

    for (const s of filtered) {
      if (s.presencaD1) {
        if (s.escola) schoolsD1.add(s.escola);
        if (s.turma) {
          const classKey = `${s.escola || ""}_${s.ano || ""}_${s.turma || ""}`;
          classesD1.add(classKey);
        }
      }
      if (s.presencaD2) {
        if (s.escola) schoolsD2.add(s.escola);
        if (s.turma) {
          const classKey = `${s.escola || ""}_${s.ano || ""}_${s.turma || ""}`;
          classesD2.add(classKey);
        }
      }
    }

    return {
      schoolsD1: schoolsD1.size,
      schoolsD2: schoolsD2.size,
      classesD1: classesD1.size,
      classesD2: classesD2.size
    };
  }, [students, selectedCre, selectedAno, selectedSchools, selectedClasses]);

  // Calculate participation data for ALL classes in the current scope of selectedCre and selectedAno (ignoring selectedSchools and selectedClasses and selectedSubject)
  const classesAllParticipationData = useMemo(() => {
    const classGroups: { [key: string]: Student[] } = {};
    for (const s of students) {
      if (!s.turma || !s.escola) continue;
      if (selectedCre && s.cre !== selectedCre) continue;
      if (selectedAno && s.ano !== selectedAno) continue;

      const key = `${s.escola}_${s.ano}_${s.turma}`;
      if (!classGroups[key]) {
        classGroups[key] = [];
      }
      classGroups[key].push(s);
    }

    const list = Object.keys(classGroups).map(key => {
      const classStudents = classGroups[key];
      const total = classStudents.length;

      const firstStudent = classStudents[0];
      const schoolName = firstStudent.escola || "S/E";
      const creName = firstStudent.cre || "SME";
      const className = firstStudent.turma || "";
      const anoName = firstStudent.ano || "";

      // Format for top10/bottom10 participation: CRE - Escola - Turma (Ano)
      const displayName = `${creName} - ${schoolName} - ${className} (${anoName})`;

      if (total === 0) {
        return {
          className,
          displayName,
          schoolName,
          creName,
          overallPercent: 0,
          total: 0
        };
      }

      const presentD1 = classStudents.filter(s => s.presencaD1).length;
      const presentD2 = classStudents.filter(s => s.presencaD2).length;

      const overallPercent = Number((((presentD1 + presentD2) / (total * 2)) * 100).toFixed(1));

      return {
        className,
        displayName,
        schoolName,
        creName,
        overallPercent,
        total
      };
    }).filter(item => item.total > 0);

    return list;
  }, [students, selectedCre, selectedAno]);

  // Top 10 & Bottom 10 by overall participation based on all classes matching CRE & Year (ignoring selectedSchools, selectedClasses and selectedSubject)
  const participationRank = useMemo(() => {
    const list = [...classesAllParticipationData];
    
    // Sort descending for top 10
    const sortedDesc = [...list].sort((a, b) => b.overallPercent - a.overallPercent);
    const top10 = sortedDesc.slice(0, 10);

    // Sort ascending for bottom 10 (lowest first)
    const sortedAsc = [...list].sort((a, b) => a.overallPercent - b.overallPercent);
    const bottom10Raw = sortedAsc.slice(0, 10);
    // Sort descending so highest of bottom is at top
    const bottom10 = [...bottom10Raw].sort((a, b) => b.overallPercent - a.overallPercent);

    return { top10, bottom10 };
  }, [classesAllParticipationData]);

  // Calculate participation data for selected classes, filtered by selectedCre, selectedAno, selectedSchools, and selectedClasses
  const classesParticipationData = useMemo(() => {
    if (selectedSchools.length === 0 || selectedClasses.length === 0) return [];

    const classGroups: { [key: string]: Student[] } = {};
    for (const s of students) {
      if (!s.turma || !s.escola) continue;
      if (selectedCre && s.cre !== selectedCre) continue;
      if (selectedAno && s.ano !== selectedAno) continue;
      if (!selectedSchools.includes(s.escola)) continue;
      if (!selectedClasses.includes(s.turma)) continue;

      const key = `${s.escola}_${s.ano}_${s.turma}`;
      if (!classGroups[key]) {
        classGroups[key] = [];
      }
      classGroups[key].push(s);
    }

    const list = Object.keys(classGroups).map(key => {
      const classStudents = classGroups[key];
      const total = classStudents.length;

      const firstStudent = classStudents[0];
      const schoolName = firstStudent.escola || "S/E";
      const creName = firstStudent.cre || "SME";
      const className = firstStudent.turma || "";
      const anoName = firstStudent.ano || "";
      const displayName = `${creName} - ${schoolName} - ${className} (${anoName})`;

      if (total === 0) {
        return {
          className,
          displayName,
          schoolName,
          creName,
          d1Percent: 0,
          d2Percent: 0,
          overallPercent: 0,
          total: 0
        };
      }

      const presentD1 = classStudents.filter(s => s.presencaD1).length;
      const presentD2 = classStudents.filter(s => s.presencaD2).length;

      const d1Percent = Number(((presentD1 / total) * 100).toFixed(1));
      const d2Percent = Number(((presentD2 / total) * 100).toFixed(1));
      const overallPercent = Number((((presentD1 + presentD2) / (total * 2)) * 100).toFixed(1));

      return {
        className,
        displayName,
        schoolName,
        creName,
        d1Percent,
        d2Percent,
        overallPercent,
        total
      };
    }).filter(item => item.total > 0);

    return list;
  }, [students, selectedSchools, selectedClasses, selectedCre, selectedAno]);

  // Sorted list for Day 1 participation
  const sortedDay1Participation = useMemo(() => {
    return [...classesParticipationData].sort((a, b) => {
      return participationSortAsc ? a.d1Percent - b.d1Percent : b.d1Percent - a.d1Percent;
    });
  }, [classesParticipationData, participationSortAsc]);

  // Sorted list for Day 2 participation
  const sortedDay2Participation = useMemo(() => {
    return [...classesParticipationData].sort((a, b) => {
      return participationSortAsc ? a.d2Percent - b.d2Percent : b.d2Percent - a.d2Percent;
    });
  }, [classesParticipationData, participationSortAsc]);

  // Calculate top 10 and bottom 10 classes in the current scope of selectedCre and selectedAno
  const classesPerformanceRank = useMemo(() => {
    const classGroups: { [key: string]: Student[] } = {};
    for (const s of students) {
      if (!s.turma || !s.escola) continue;
      if (selectedCre && s.cre !== selectedCre) continue;
      if (selectedAno && s.ano !== selectedAno) continue;

      const key = `${s.escola}_${s.ano}_${s.turma}`;
      if (!classGroups[key]) {
        classGroups[key] = [];
      }
      classGroups[key].push(s);
    }

    const list = Object.keys(classGroups).map(key => {
      const classStudents = classGroups[key];
      const total = classStudents.length;

      const firstStudent = classStudents[0];
      const schoolName = firstStudent.escola || "S/E";
      const creName = firstStudent.cre || "SME";
      const className = firstStudent.turma || "";
      const anoName = firstStudent.ano || "";
      const displayName = `${creName} - ${schoolName} - ${className} (${anoName})`;

      if (total === 0) {
        return {
          className,
          displayName,
          schoolName,
          creName,
          value: 0,
          total: 0
        };
      }

      const isDay1 = ["HIST", "ING", "EDFIS", "ER"].includes(selectedSubject);
      let evaluatedCount = 0;
      let sum = 0;

      for (const s of classStudents) {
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
        className,
        displayName,
        schoolName,
        creName,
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
  }, [students, selectedCre, selectedAno, selectedSubject]);

  // Get active subject color
  const activeColor = SUBJECT_COLORS[selectedSubject] || "#3b82f6";

  // Dynamic height of the chart container depending on the number of classes compared
  const chartHeight = Math.max(300, classScores.length * 48);
  const participationChartHeight = Math.max(300, classesParticipationData.length * 36);

  return (
    <div className="flex flex-col gap-6" id="class-compare-view">
      
      {/* Filter and Slicers Header */}
      <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-4">
        <div className="flex items-center gap-2 text-slate-800 border-b border-slate-50 pb-3">
          <SlidersHorizontal className="w-5 h-5 text-slate-500" />
          <h2 className="text-lg font-bold">Filtros de Comparação de Turmas</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4">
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

          {/* CRE Selector */}
          <SearchableSelect
            label="Coordenadoria Regional (CRE)"
            placeholder="Todas as CREs"
            options={meta.cres}
            value={selectedCre}
            onChange={setSelectedCre}
            icon={<Award className="w-4 h-4" />}
          />

          {/* Year/Agrupamento Selector */}
          <SearchableSelect
            label="Agrupamento / Ano"
            placeholder="Todos os Anos"
            options={meta.anos}
            value={selectedAno}
            onChange={setSelectedAno}
            icon={<Calendar className="w-4 h-4" />}
          />

          {/* School Selector (Multi-select) */}
          <SearchableMultiSelect
            label="Escolas"
            placeholder="Selecione as Escolas"
            options={schoolsInScope}
            value={selectedSchools}
            onChange={setSelectedSchools}
            icon={<School className="w-4 h-4" />}
            disabled={schoolsInScope.length === 0}
          />

          {/* Turmas Selector (Multi-select) */}
          <SearchableMultiSelect
            label="Turmas para Comparar"
            placeholder="Selecione as Turmas"
            options={classesInScope}
            value={selectedClasses}
            onChange={setSelectedClasses}
            icon={<Users className="w-4 h-4" />}
            disabled={selectedSchools.length === 0 || classesInScope.length === 0}
          />
        </div>
      </div>

      {/* Participant Stats Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" id="participant-stats-cards">
        {/* Escolas 1º Dia */}
        <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4 hover:shadow-md transition-shadow" id="stat-schools-d1">
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-2xl">
            <School className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-semibold tracking-wide uppercase">Escolas (1º Dia)</p>
            <h4 className="text-2xl font-black text-slate-800 mt-1">{participantStats.schoolsD1}</h4>
            <p className="text-[10px] text-slate-400 mt-0.5">Com presença registrada</p>
          </div>
        </div>

        {/* Escolas 2º Dia */}
        <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4 hover:shadow-md transition-shadow" id="stat-schools-d2">
          <div className="p-3 bg-cyan-50 text-cyan-600 rounded-2xl">
            <School className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-semibold tracking-wide uppercase">Escolas (2º Dia)</p>
            <h4 className="text-2xl font-black text-slate-800 mt-1">{participantStats.schoolsD2}</h4>
            <p className="text-[10px] text-slate-400 mt-0.5">Com presença registrada</p>
          </div>
        </div>

        {/* Turmas 1º Dia */}
        <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4 hover:shadow-md transition-shadow" id="stat-classes-d1">
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-2xl">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-semibold tracking-wide uppercase">Turmas (1º Dia)</p>
            <h4 className="text-2xl font-black text-slate-800 mt-1">{participantStats.classesD1}</h4>
            <p className="text-[10px] text-slate-400 mt-0.5">Com presença registrada</p>
          </div>
        </div>

        {/* Turmas 2º Dia */}
        <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4 hover:shadow-md transition-shadow" id="stat-classes-d2">
          <div className="p-3 bg-cyan-50 text-cyan-600 rounded-2xl">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-semibold tracking-wide uppercase">Turmas (2º Dia)</p>
            <h4 className="text-2xl font-black text-slate-800 mt-1">{participantStats.classesD2}</h4>
            <p className="text-[10px] text-slate-400 mt-0.5">Com presença registrada</p>
          </div>
        </div>
      </div>

      {/* NEW SECTION: Participation Rates Top/Bottom 10 and Full Day 1/Day 2 Lists */}
      <div className="flex flex-col gap-6" id="participation-rates-analytics-section">
        
        {/* Top & Bottom 10 Participation side-by-side charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" id="participation-rank-grid">
          {/* Top 10 Participation Card */}
          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-5 min-w-0">
            <div>
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-indigo-600" />
                Top 10 Turmas - Maior Participação Geral
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Turmas com os maiores percentuais médios de participação (1º e 2º dia combinados).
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
                    margin={{ top: 5, right: 45, left: 10, bottom: 5 }}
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
                      dataKey="displayName" 
                      width={220} 
                      tick={{ fill: '#334155', fontSize: 9, fontWeight: '600' }} 
                      axisLine={false} 
                      tickLine={false} 
                    />
                    <Tooltip
                      contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                      formatter={(val: any, name: any, props: any) => [
                        `${val}%`, 
                        `Presença Média (Total: ${props.payload.total} alunos) - ${props.payload.schoolName}`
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
          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-5 min-w-0">
            <div>
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <TrendingDown className="w-5 h-5 text-rose-500" />
                10 Turmas com Menor Participação Geral
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Turmas com os menores percentuais médios de participação (1º e 2º dia combinados).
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
                    margin={{ top: 5, right: 45, left: 10, bottom: 5 }}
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
                      dataKey="displayName" 
                      width={220} 
                      tick={{ fill: '#334155', fontSize: 9, fontWeight: '600' }} 
                      axisLine={false} 
                      tickLine={false} 
                    />
                    <Tooltip
                      contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                      formatter={(val: any, name: any, props: any) => [
                        `${val}%`, 
                        `Presença Média (Total: ${props.payload.total} alunos) - ${props.payload.schoolName}`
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
                Percentual de Participação por Turma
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

          {classesParticipationData.length === 0 ? (
            <div className="h-64 border border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center gap-2 text-slate-400">
              <HelpCircle className="w-10 h-10 text-slate-300" />
              <p className="text-sm font-bold text-slate-500">Nenhuma turma selecionada ou disponível</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Day 1 Participation Chart */}
              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-indigo-500 mb-3 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
                  Percentual de Participação das turmas no primeiro dia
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
                        <YAxis type="category" dataKey="displayName" width={220} tick={{ fill: '#334155', fontSize: 9, fontWeight: '600' }} axisLine={false} tickLine={false} />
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
                  Percentual de Participação das turmas no segundo dia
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
                        <YAxis type="category" dataKey="displayName" width={220} tick={{ fill: '#334155', fontSize: 9, fontWeight: '600' }} axisLine={false} tickLine={false} />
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
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" id="top-bottom-classes-grid">
        {/* Top 10 Card */}
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-5 min-w-0">
          <div>
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-emerald-600" />
              Top 10 Turmas - Maior Desempenho ({SUBJECT_NAMES[selectedSubject]})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Turmas com os maiores percentuais de acertos in {SUBJECT_NAMES[selectedSubject]} no escopo selecionado.
            </p>
          </div>

          {classesPerformanceRank.top10.length === 0 ? (
            <div className="h-80 border border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center gap-2 text-slate-400">
              <HelpCircle className="w-8 h-8 text-slate-300" />
              <p className="text-xs font-bold text-slate-500">Sem dados disponíveis</p>
            </div>
          ) : (
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={classesPerformanceRank.top10}
                  layout="vertical"
                  margin={{ top: 5, right: 45, left: 10, bottom: 5 }}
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
                    dataKey="displayName" 
                    width={220} 
                    tick={{ fill: '#334155', fontSize: 9, fontWeight: '600' }} 
                    axisLine={false} 
                    tickLine={false} 
                  />
                  <Tooltip
                    contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                    formatter={(val: any, name: any, props: any) => [
                      `${val}%`, 
                      `Acertos (N = ${props.payload.total} alunos) - ${props.payload.schoolName}`
                    ]}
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
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-5 min-w-0">
          <div>
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <TrendingDown className="w-5 h-5 text-rose-600" />
              10 Turmas com Menor Desempenho ({SUBJECT_NAMES[selectedSubject]})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Turmas com os menores percentuais de acertos em {SUBJECT_NAMES[selectedSubject]} no escopo selecionado.
            </p>
          </div>

          {classesPerformanceRank.bottom10.length === 0 ? (
            <div className="h-80 border border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center gap-2 text-slate-400">
              <HelpCircle className="w-8 h-8 text-slate-300" />
              <p className="text-xs font-bold text-slate-500">Sem dados disponíveis</p>
            </div>
          ) : (
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={classesPerformanceRank.bottom10}
                  layout="vertical"
                  margin={{ top: 5, right: 45, left: 10, bottom: 5 }}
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
                    dataKey="displayName" 
                    width={220} 
                    tick={{ fill: '#334155', fontSize: 9, fontWeight: '600' }} 
                    axisLine={false} 
                    tickLine={false} 
                  />
                  <Tooltip
                    contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                    formatter={(val: any, name: any, props: any) => [
                      `${val}%`, 
                      `Acertos (N = ${props.payload.total} alunos) - ${props.payload.schoolName}`
                    ]}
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
                Desempenho Comparado de Turmas: {SUBJECT_NAMES[selectedSubject]}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Gráfico horizontal ordenado mostrando o percentual de acertos das turmas selecionadas de acordo com as escolas configuradas.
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
          {classScores.length === 0 ? (
            <div className="h-64 border border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center gap-2 text-slate-400">
              <HelpCircle className="w-10 h-10 text-slate-300" />
              <p className="text-sm font-bold text-slate-500">Nenhuma turma selecionada</p>
              <p className="text-xs text-slate-400 max-w-xs text-center">
                Selecione as escolas e utilize o filtro de turmas acima para compará-las.
              </p>
            </div>
          ) : (
            <div className="overflow-y-auto pr-2 max-h-[600px] scrollbar-thin">
              <div style={{ height: `${chartHeight}px` }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={classScores}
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
                      dataKey="displayName" 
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

          {/* Quick Metrics Summary List structured as requested by user */}
          {classScores.length > 0 && (
            <div className="border-t border-slate-100 pt-5 mt-2">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Tabela Comparativa de Turmas ({classScores.length} turmas)</h4>
              
              <div className="overflow-x-auto border border-slate-100 rounded-2xl">
                <table className="w-full text-left text-sm text-slate-600 border-collapse">
                  <thead className="bg-slate-50 text-slate-700 text-xs font-bold uppercase tracking-wider">
                    <tr>
                      <th className="px-5 py-4">CRE</th>
                      <th className="px-5 py-4">Escola</th>
                      <th className="px-5 py-4">Turma</th>
                      <th className="px-5 py-4 text-center">Nº Alunos</th>
                      <th className="px-5 py-4 text-right">Desempenho (%)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {classScores.map((item, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-5 py-3.5 text-slate-800 font-bold text-xs">{item.creName}</td>
                        <td className="px-5 py-3.5 text-slate-700 text-xs font-semibold">{item.schoolName}</td>
                        <td className="px-5 py-3.5 text-slate-900 font-bold text-xs">{item.className}</td>
                        <td className="px-5 py-3.5 text-center text-slate-500 text-xs font-semibold">{item.total}</td>
                        <td className="px-5 py-3.5 text-right">
                          <span className="inline-flex items-center justify-center px-2.5 py-1 bg-slate-900 text-white rounded-lg text-xs font-black">
                            {item.value}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>
      </div>

    </div>
  );
}
