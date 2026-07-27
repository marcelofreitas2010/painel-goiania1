import { useState, useMemo, useEffect } from "react";
import { Student, MetaData } from "../types";
import { calculateMetrics, SUBJECT_NAMES, SUBJECT_COLORS } from "../utils";
import SearchableSelect from "./SearchableSelect";
import { School, Users, CheckCircle2, Award, Calendar, Search, GraduationCap, Check, X, AlertCircle } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, LabelList, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from "recharts";
import { motion } from "motion/react";

interface ClassViewProps {
  students: Student[];
  meta: MetaData;
}

type SortField = "nome" | "cpf" | "presencaD1" | "presencaD2" | "average";

export default function ClassView({ students, meta }: ClassViewProps) {
  const [selectedCre, setSelectedCre] = useState<string>("");
  const [selectedEscola, setSelectedEscola] = useState<string>("");
  const [selectedAno, setSelectedAno] = useState<string>("");
  const [selectedTurma, setSelectedTurma] = useState<string>("");

  const [studentSortField, setStudentSortField] = useState<SortField>("nome");
  const [studentSortAsc, setStudentSortAsc] = useState<boolean>(true);

  // Filter available schools when a CRE is selected
  const availableEscolas = useMemo(() => {
    if (!selectedCre) return meta.escolas;
    return meta.escolas.filter(escola => meta.escolaCreMap[escola] === selectedCre);
  }, [meta, selectedCre]);

  // Filter available classes (Turmas) when a school is selected
  const availableTurmas = useMemo(() => {
    if (!selectedEscola) return meta.turmas;
    return meta.escolaTurmasMap[selectedEscola] || [];
  }, [meta, selectedEscola]);

  // Adjust school selection if it's no longer in the filtered list
  useEffect(() => {
    if (selectedEscola && !availableEscolas.includes(selectedEscola)) {
      setSelectedEscola("");
      setSelectedTurma("");
    }
  }, [availableEscolas, selectedEscola]);

  // Adjust class selection if it's no longer in the filtered list
  useEffect(() => {
    if (selectedTurma && !availableTurmas.includes(selectedTurma)) {
      setSelectedTurma("");
    }
  }, [availableTurmas, selectedTurma]);

  // Auto-fill CRE if a school is selected directly
  useEffect(() => {
    if (selectedEscola) {
      const cre = meta.escolaCreMap[selectedEscola];
      if (cre && cre !== selectedCre) {
        setSelectedCre(cre);
      }
    }
  }, [selectedEscola, meta, selectedCre]);

  // Filter students for the class (cross Escola + Turma + optional Ano)
  const classStudents = useMemo(() => {
    return students.filter(s => {
      if (selectedEscola && s.escola !== selectedEscola) return false;
      if (selectedCre && s.cre !== selectedCre) return false;
      if (selectedTurma && s.turma !== selectedTurma) return false;
      if (selectedAno && s.ano !== selectedAno) return false;
      return true;
    });
  }, [students, selectedEscola, selectedCre, selectedTurma, selectedAno]);

  // School comparison students
  const schoolStudents = useMemo(() => {
    if (!selectedEscola) return [];
    return students.filter(s => s.escola === selectedEscola);
  }, [students, selectedEscola]);

  // Network comparison students
  const smeStudents = useMemo(() => {
    return students;
  }, [students]);

  // Metrics
  const classMetrics = useMemo(() => calculateMetrics(classStudents), [classStudents]);
  const schoolMetrics = useMemo(() => calculateMetrics(schoolStudents), [schoolStudents]);
  const smeMetrics = useMemo(() => calculateMetrics(smeStudents), [smeStudents]);

  // Individual student performance averages
  const studentsWithAverages = useMemo(() => {
    return classStudents.map(s => {
      const vals = Object.values(s.percentuais).filter((v): v is number => v !== null);
      const avg = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
      return {
        ...s,
        overallAverage: avg
      };
    });
  }, [classStudents]);

  // Sorted student list
  const sortedStudents = useMemo(() => {
    const list = [...studentsWithAverages];
    list.sort((a, b) => {
      let comp = 0;
      if (studentSortField === "nome") {
        comp = a.nome.localeCompare(b.nome);
      } else if (studentSortField === "cpf") {
        comp = a.cpf.localeCompare(b.cpf);
      } else if (studentSortField === "presencaD1") {
        comp = (a.presencaD1 ? 1 : 0) - (b.presencaD1 ? 1 : 0);
      } else if (studentSortField === "presencaD2") {
        comp = (a.presencaD2 ? 1 : 0) - (b.presencaD2 ? 1 : 0);
      } else if (studentSortField === "average") {
        comp = a.overallAverage - b.overallAverage;
      }
      return studentSortAsc ? comp : -comp;
    });
    return list;
  }, [studentsWithAverages, studentSortField, studentSortAsc]);

  const toggleStudentSort = (field: SortField) => {
    if (studentSortField === field) {
      setStudentSortAsc(!studentSortAsc);
    } else {
      setStudentSortField(field);
      setStudentSortAsc(true);
    }
  };

  // Chart data comparing Class vs School vs City Network
  const comparisonChartData = useMemo(() => {
    if (!selectedEscola || !selectedTurma) return [];

    return Object.entries(classMetrics.acertos)
      .filter(([_, val]) => val !== null)
      .map(([key, val]) => ({
        subject: SUBJECT_NAMES[key] || key,
        "Esta Turma (%)": Number((val as any || 0).toFixed(1)),
        "Média da Escola (%)": Number(((schoolMetrics.acertos as any)[key] || 0).toFixed(1)),
        "Média da Rede (SME) (%)": Number(((smeMetrics.acertos as any)[key] || 0).toFixed(1))
      }));
  }, [selectedEscola, selectedTurma, classMetrics, schoolMetrics, smeMetrics]);

  return (
    <div className="flex flex-col gap-6" id="class-view-container">
      {/* Search filters row */}
      <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex flex-col md:flex-row items-stretch md:items-end justify-between gap-4">
        <div className="flex-1 grid grid-cols-1 sm:grid-cols-4 gap-4">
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
            placeholder="Digite para buscar escola..."
            options={availableEscolas}
            value={selectedEscola}
            onChange={setSelectedEscola}
            icon={<School className="w-4 h-4" />}
          />
          <SearchableSelect
            label="Agrupamento / Ano Final"
            placeholder="Todos os Anos"
            options={meta.anos}
            value={selectedAno}
            onChange={setSelectedAno}
            icon={<GraduationCap className="w-4 h-4" />}
          />
          <SearchableSelect
            label="Turma"
            placeholder={selectedEscola ? "Selecione a Turma" : "Busque por turma..."}
            options={availableTurmas}
            value={selectedTurma}
            onChange={setSelectedTurma}
            icon={<Users className="w-4 h-4" />}
          />
        </div>
      </div>

      {!selectedEscola || !selectedTurma ? (
        /* Unselected State Notice Card */
        <div className="bg-slate-50 border border-dashed border-slate-200 rounded-3xl p-16 text-center flex flex-col items-center justify-center gap-4 text-slate-400">
          <div className="p-4 bg-white rounded-2xl shadow-sm text-slate-500">
            <Users className="w-12 h-12" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-800">Selecione Escola & Turma</h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto mt-1">
              Para analisar os indicadores pedagógicos e de participação detalhados a nível de turma, selecione a Unidade Escolar e em seguida a Turma nos filtros acima.
            </p>
          </div>
        </div>
      ) : (
        /* Selected Class Dashboard view */
        <div className="contents">
          {/* Header & General Stats block */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Header info card */}
            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4 col-span-1 sm:col-span-2 lg:col-span-1 bg-gradient-to-br from-white to-slate-50">
              <div className="p-3.5 bg-slate-900 rounded-2xl text-white">
                <Users className="w-6 h-6" />
              </div>
              <div className="truncate">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Turma Selecionada</p>
                <h3 className="text-xl font-black text-slate-800 tracking-tight">
                  Turma {selectedTurma}
                </h3>
                <p className="text-xs text-slate-500 font-bold truncate max-w-[200px]" title={selectedEscola}>
                  {selectedEscola}
                </p>
              </div>
            </div>

            {/* expected students quantity */}
            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4">
              <div className="p-3.5 bg-slate-50 rounded-2xl text-slate-700">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Matrículas Previstas</p>
                <h3 className="text-2xl font-black text-slate-800 tracking-tight">{classMetrics.totalPrevisto}</h3>
                <p className="text-xs text-slate-400 font-medium">Estudantes matriculados na turma</p>
              </div>
            </div>

            {/* Day 1 and 2 Attendance Rate */}
            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4">
              <div className="p-3.5 bg-indigo-50 rounded-2xl text-indigo-600">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="flex-1">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Frequência da Turma</p>
                <div className="flex justify-between items-baseline mt-1">
                  <span className="text-sm text-slate-500">1º Dia: <strong className="text-indigo-600">{classMetrics.participacaoD1.toFixed(1)}%</strong></span>
                  <span className="text-sm text-slate-500">2º Dia: <strong className="text-cyan-600">{classMetrics.participacaoD2.toFixed(1)}%</strong></span>
                </div>
                <div className="h-1.5 w-full bg-slate-100 rounded-full mt-2 overflow-hidden flex">
                  <div className="bg-indigo-500 h-full" style={{ width: `${classMetrics.participacaoD1}%` }} />
                  <div className="bg-cyan-500 h-full" style={{ width: `${classMetrics.participacaoD2}%` }} />
                </div>
              </div>
            </div>

            {/* Average Success Rate of Class */}
            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4">
              <div className="p-3.5 bg-emerald-50 rounded-2xl text-emerald-600">
                <Award className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Média de Acertos</p>
                <h3 className="text-2xl font-black text-emerald-600 tracking-tight">
                  {(Object.values(classMetrics.acertos).filter((v): v is number => v !== null).reduce((a, b) => a + b, 0) / 
                    Object.values(classMetrics.acertos).filter((v): v is number => v !== null).length).toFixed(1)}%
                </h3>
                <p className="text-xs text-slate-400 font-medium">Média geral da turma</p>
              </div>
            </div>
          </div>

          {/* Performance Comparison Chart */}
          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-slate-600" />
              <h3 className="text-base font-bold text-slate-800">Desempenho Pedagógico Comparado</h3>
            </div>
            <p className="text-xs text-slate-500 -mt-2">
              Comparativo de percentual médio de acertos nesta turma em relação à média geral da Unidade Escolar e à rede (SME).
            </p>

            <div className="h-72 w-full mt-2">
              {comparisonChartData.length === 0 ? (
                <div className="flex items-center justify-center h-full text-slate-400 text-sm">
                  Dados de comparação indisponíveis.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={comparisonChartData} margin={{ top: 25, right: 10, left: -20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="subject" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 110]} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                    <Bar dataKey="Esta Turma (%)" fill="#0f172a" radius={[4, 4, 0, 0]}>
                      <LabelList 
                        dataKey="Esta Turma (%)" 
                        position="top" 
                        formatter={(val: any) => `${val}%`} 
                        style={{ fill: '#0f172a', fontSize: 9, fontWeight: '700' }} 
                      />
                    </Bar>
                    <Bar dataKey="Média da Escola (%)" fill="#6366f1" radius={[4, 4, 0, 0]}>
                      <LabelList 
                        dataKey="Média da Escola (%)" 
                        position="top" 
                        formatter={(val: any) => `${val}%`} 
                        style={{ fill: '#4f46e5', fontSize: 9, fontWeight: '700' }} 
                      />
                    </Bar>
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
              )}
            </div>
          </div>

          {/* Student Roster Table */}
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 overflow-hidden flex flex-col gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-800">Boletim Consolidado da Turma</h3>
              <p className="text-xs text-slate-500">
                Lista de todos os estudantes matriculados nesta turma. Faltas contam como acertos = 0. Clique nos cabeçalhos para ordenar.
              </p>
            </div>

            <div className="overflow-x-auto border border-slate-100 rounded-2xl">
              <table className="w-full text-left text-sm text-slate-600 border-collapse">
                <thead className="bg-slate-50 text-slate-700 text-xs font-bold uppercase tracking-wider">
                  <tr>
                    <th 
                      onClick={() => toggleStudentSort("nome")}
                      className="px-6 py-4 cursor-pointer hover:bg-slate-100 transition-colors"
                    >
                      Estudante {studentSortField === "nome" ? (studentSortAsc ? "▲" : "▼") : ""}
                    </th>
                    <th 
                      onClick={() => toggleStudentSort("cpf")}
                      className="px-6 py-4 cursor-pointer hover:bg-slate-100 transition-colors text-center"
                    >
                      CPF {studentSortField === "cpf" ? (studentSortAsc ? "▲" : "▼") : ""}
                    </th>
                    <th 
                      onClick={() => toggleStudentSort("presencaD1")}
                      className="px-6 py-4 cursor-pointer hover:bg-slate-100 transition-colors text-center"
                    >
                      Pres. 1º Dia {studentSortField === "presencaD1" ? (studentSortAsc ? "▲" : "▼") : ""}
                    </th>
                    <th 
                      onClick={() => toggleStudentSort("presencaD2")}
                      className="px-6 py-4 cursor-pointer hover:bg-slate-100 transition-colors text-center"
                    >
                      Pres. 2º Dia {studentSortField === "presencaD2" ? (studentSortAsc ? "▲" : "▼") : ""}
                    </th>
                    {/* Render subject headers dynamically */}
                    {Object.keys(SUBJECT_NAMES).map((subKey) => {
                      // Hide ER if selectedAno is set and doesn't contain "6"
                      if (subKey === "ER" && selectedAno && !selectedAno.includes("6")) return null;
                      return (
                        <th key={subKey} className="px-4 py-4 text-center font-bold">
                          {subKey}
                        </th>
                      );
                    })}
                    <th 
                      onClick={() => toggleStudentSort("average")}
                      className="px-6 py-4 cursor-pointer hover:bg-slate-100 transition-colors text-right"
                    >
                      Média Geral {studentSortField === "average" ? (studentSortAsc ? "▲" : "▼") : ""}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-xs">
                  {sortedStudents.map((student, index) => {
                    return (
                      <tr key={index} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-6 py-4 font-bold text-slate-800 text-sm">
                          {student.nome}
                        </td>
                        <td className="px-6 py-4 text-center text-slate-500 font-mono">
                          {student.cpf || "Sem CPF"}
                        </td>
                        <td className="px-6 py-4 text-center">
                          {student.presencaD1 ? (
                            <span className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-full px-2 py-0.5 font-bold">
                              <Check className="w-3 h-3" /> Presente
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 bg-red-50 text-red-700 border border-red-100 rounded-full px-2 py-0.5 font-bold">
                              <X className="w-3 h-3" /> Ausente
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-center">
                          {student.presencaD2 ? (
                            <span className="inline-flex items-center gap-1 bg-cyan-50 text-cyan-700 border border-cyan-100 rounded-full px-2 py-0.5 font-bold">
                              <Check className="w-3 h-3" /> Presente
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 bg-red-50 text-red-700 border border-red-100 rounded-full px-2 py-0.5 font-bold">
                              <X className="w-3 h-3" /> Ausente
                            </span>
                          )}
                        </td>
                        {/* Render subject cell values */}
                        {Object.keys(SUBJECT_NAMES).map((subKey) => {
                          if (subKey === "ER" && selectedAno && !selectedAno.includes("6")) return null;
                          const score = student.acertos[subKey as keyof typeof student.acertos];
                          const percent = student.percentuais[subKey as keyof typeof student.percentuais];
                          
                          if (score === null) {
                            return (
                              <td key={subKey} className="px-4 py-4 text-center text-slate-300">
                                -
                              </td>
                            );
                          }

                          let textClass = "text-emerald-600 font-bold";
                          if (percent < 50) textClass = "text-red-500 font-bold";
                          else if (percent < 70) textClass = "text-amber-500 font-bold";

                          return (
                            <td key={subKey} className="px-4 py-4 text-center">
                              <span className={textClass}>{score} acertos</span>
                              <span className="text-[10px] text-slate-400 block font-normal">{percent}%</span>
                            </td>
                          );
                        })}
                        <td className="px-6 py-4 text-right">
                          <span className="inline-flex items-center gap-1.5 bg-slate-100 text-slate-800 rounded-full py-1 px-2.5 font-black text-xs">
                            {student.overallAverage.toFixed(1)}%
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Attendance warning note */}
            <div className="flex items-center gap-2 text-slate-500 bg-slate-50 p-4 rounded-2xl border border-slate-100 text-xs">
              <AlertCircle className="w-4 h-4 text-slate-400 shrink-0" />
              <span>
                Nota: Conforme regramento de negócio, alunos marcados como <strong>Ausente</strong> em qualquer um dos dias têm seus respectivos acertos contados como <strong>0</strong> nos cálculos pedagógicos das disciplinas correspondentes.
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
