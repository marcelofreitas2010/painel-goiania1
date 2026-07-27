import { useState, useMemo, useEffect } from "react";
import { Student, MetaData } from "../types";
import { calculateMetrics, SUBJECT_NAMES, SUBJECT_COLORS } from "../utils";
import SearchableSelect from "./SearchableSelect";
import { School, Users, CheckCircle2, Award, Calendar, Search, GraduationCap, User, CreditCard, Check, X, BookmarkCheck, TrendingUp, HelpCircle } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, LabelList, XAxis, YAxis, Tooltip, Legend, CartesianGrid, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from "recharts";
import { motion } from "motion/react";

interface StudentViewProps {
  students: Student[];
  meta: MetaData;
}

export default function StudentView({ students, meta }: StudentViewProps) {
  const [selectedCre, setSelectedCre] = useState<string>("");
  const [selectedEscola, setSelectedEscola] = useState<string>("");
  const [selectedAno, setSelectedAno] = useState<string>("");
  const [selectedTurma, setSelectedTurma] = useState<string>("");
  const [selectedStudentKey, setSelectedStudentKey] = useState<string>("");

  // Filters available schools based on CRE
  const availableEscolas = useMemo(() => {
    if (!selectedCre) return meta.escolas;
    return meta.escolas.filter(escola => meta.escolaCreMap[escola] === selectedCre);
  }, [meta, selectedCre]);

  // Filters available classes based on school
  const availableTurmas = useMemo(() => {
    if (!selectedEscola) return meta.turmas;
    return meta.escolaTurmasMap[selectedEscola] || [];
  }, [meta, selectedEscola]);

  // Filters students to match selected filters (for building the student search list)
  const filteredStudentsForSelection = useMemo(() => {
    return students.filter(s => {
      if (selectedCre && s.cre !== selectedCre) return false;
      if (selectedEscola && s.escola !== selectedEscola) return false;
      if (selectedAno && s.ano !== selectedAno) return false;
      if (selectedTurma && s.turma !== selectedTurma) return false;
      return true;
    });
  }, [students, selectedCre, selectedEscola, selectedAno, selectedTurma]);

  // Sort and build options list of students
  const studentSelectionOptions = useMemo(() => {
    const list = [...filteredStudentsForSelection];
    list.sort((a, b) => a.nome.localeCompare(b.nome));
    return list.map(s => {
      const key = s.cpf ? s.cpf : `${s.nome.toLowerCase().replace(/\s/g, "")}_${s.escola.toLowerCase().replace(/\s/g, "")}_${s.turma.toLowerCase().replace(/\s/g, "")}`;
      const label = s.cpf ? `${s.nome} (${s.cpf})` : `${s.nome} (${s.turma})`;
      return { key, label, ...s };
    });
  }, [filteredStudentsForSelection]);

  // Adjust selections dynamically
  useEffect(() => {
    if (selectedEscola && !availableEscolas.includes(selectedEscola)) {
      setSelectedEscola("");
      setSelectedTurma("");
    }
  }, [availableEscolas, selectedEscola]);

  useEffect(() => {
    if (selectedTurma && !availableTurmas.includes(selectedTurma)) {
      setSelectedTurma("");
    }
  }, [availableTurmas, selectedTurma]);

  // Find currently selected student object
  const currentStudent = useMemo(() => {
    if (!selectedStudentKey) return null;
    return students.find(s => {
      const key = s.cpf ? s.cpf : `${s.nome.toLowerCase().replace(/\s/g, "")}_${s.escola.toLowerCase().replace(/\s/g, "")}_${s.turma.toLowerCase().replace(/\s/g, "")}`;
      return key === selectedStudentKey;
    }) || null;
  }, [students, selectedStudentKey]);

  // Auto-align filter boxes when a student is selected directly
  useEffect(() => {
    if (currentStudent) {
      if (currentStudent.cre && currentStudent.cre !== selectedCre) setSelectedCre(currentStudent.cre);
      if (currentStudent.escola && currentStudent.escola !== selectedEscola) setSelectedEscola(currentStudent.escola);
      if (currentStudent.ano && currentStudent.ano !== selectedAno) setSelectedAno(currentStudent.ano);
      if (currentStudent.turma && currentStudent.turma !== selectedTurma) setSelectedTurma(currentStudent.turma);
    }
  }, [currentStudent]);

  // Adjust student selection if it is no longer in the filtered list
  useEffect(() => {
    if (selectedStudentKey && !studentSelectionOptions.some(opt => opt.key === selectedStudentKey)) {
      setSelectedStudentKey("");
    }
  }, [studentSelectionOptions, selectedStudentKey]);

  // Class / school averages for comparison
  const peerComparisonMetrics = useMemo(() => {
    if (!currentStudent) return null;

    // Filter class group
    const classGroup = students.filter(s => s.escola === currentStudent.escola && s.turma === currentStudent.turma);
    // Filter school group
    const schoolGroup = students.filter(s => s.escola === currentStudent.escola);
    // Filter city group
    const cityGroup = students.filter(s => s.ano === currentStudent.ano);

    return {
      classMetrics: calculateMetrics(classGroup),
      schoolMetrics: calculateMetrics(schoolGroup),
      cityMetrics: calculateMetrics(cityGroup)
    };
  }, [currentStudent, students]);

  // Comparison chart data
  const comparisonChartData = useMemo(() => {
    if (!currentStudent || !peerComparisonMetrics) return [];

    return Object.entries(currentStudent.percentuais)
      .filter(([_, val]) => val !== null)
      .map(([key, val]) => {
        const classAvg = (peerComparisonMetrics.classMetrics.acertos as any)[key] || 0;
        const schoolAvg = (peerComparisonMetrics.schoolMetrics.acertos as any)[key] || 0;
        const cityAvg = (peerComparisonMetrics.cityMetrics.acertos as any)[key] || 0;

        return {
          subject: SUBJECT_NAMES[key] || key,
          "Este Estudante (%)": Number((val as any || 0).toFixed(1)),
          "Média da Turma (%)": Number((classAvg || 0).toFixed(1)),
          "Média da Escola (%)": Number((schoolAvg || 0).toFixed(1)),
          "Média de Goiânia (%)": Number((cityAvg || 0).toFixed(1))
        };
      });
  }, [currentStudent, peerComparisonMetrics]);

  return (
    <div className="flex flex-col gap-6" id="student-view-container">
      {/* Filters Box */}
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
            placeholder="Selecione a Escola"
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
            placeholder="Todas as Turmas"
            options={availableTurmas}
            value={selectedTurma}
            onChange={setSelectedTurma}
            icon={<Users className="w-4 h-4" />}
          />
        </div>

        {/* Dedicated student search field */}
        <div className="border-t border-slate-100 pt-4 w-full">
          <SearchableSelect
            label="Estudante (Digite Nome ou CPF)"
            placeholder="Digite para buscar estudante..."
            options={studentSelectionOptions.map(opt => opt.label)}
            value={studentSelectionOptions.find(opt => opt.key === selectedStudentKey)?.label || ""}
            onChange={(selectedLabel) => {
              const matchedOption = studentSelectionOptions.find(opt => opt.label === selectedLabel);
              setSelectedStudentKey(matchedOption ? matchedOption.key : "");
            }}
            icon={<User className="w-4 h-4" />}
          />
        </div>
      </div>

      {!currentStudent ? (
        /* Unselected State Notice Card */
        <div className="bg-slate-50 border border-dashed border-slate-200 rounded-3xl p-16 text-center flex flex-col items-center justify-center gap-4 text-slate-400">
          <div className="p-4 bg-white rounded-2xl shadow-sm text-slate-500">
            <User className="w-12 h-12" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-800">Localize o Estudante</h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto mt-1">
              Filtre pela CRE, Escola e Turma, e em seguida selecione o estudante desejado no campo <strong>Estudante (Digite Nome ou CPF)</strong> para ver o Boletim Individual.
            </p>
          </div>
        </div>
      ) : (
        /* Selected Student Report Card view */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Student Profile Card (Left col) */}
          <div className="flex flex-col gap-6 lg:col-span-1">
            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-6 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-slate-100 to-transparent rounded-bl-full pointer-events-none" />
              
              <div className="flex items-center gap-4">
                <div className="p-4 bg-slate-900 text-white rounded-2xl">
                  <User className="w-7 h-7" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-800 tracking-tight leading-snug">
                    {currentStudent.nome}
                  </h3>
                  <div className="flex items-center gap-1.5 text-slate-400 text-xs font-semibold mt-1">
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>CPF: {currentStudent.cpf || "Não cadastrado"}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3.5 border-t border-b border-slate-100 py-5 text-sm font-semibold">
                <div className="flex justify-between">
                  <span className="text-slate-400">Regional (CRE):</span>
                  <span className="text-slate-800">{currentStudent.cre}</span>
                </div>
                <div className="flex justify-between items-start gap-4">
                  <span className="text-slate-400">Unidade Escolar:</span>
                  <span className="text-slate-800 text-right truncate max-w-[200px]" title={currentStudent.escola}>{currentStudent.escola}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Ano / Série:</span>
                  <span className="text-slate-800">{currentStudent.ano}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Turma:</span>
                  <span className="text-slate-800">Turma {currentStudent.turma}</span>
                </div>
              </div>

              {/* Attendance checklist indicators */}
              <div className="flex flex-col gap-3">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Frequência na Avaliação</h4>
                <div className="grid grid-cols-2 gap-3 mt-1">
                  <div className={`p-3 rounded-2xl border flex flex-col gap-1 ${
                    currentStudent.presencaD1 
                      ? "bg-indigo-50/50 border-indigo-100 text-indigo-700" 
                      : "bg-red-50/50 border-red-100 text-red-700"
                  }`}>
                    <span className="text-[10px] font-bold uppercase tracking-wider">1º Dia (HIST/ING/EDFIS)</span>
                    <div className="flex items-center gap-1 mt-0.5 text-sm font-extrabold">
                      {currentStudent.presencaD1 ? (
                        <><Check className="w-4 h-4" /> Presente</>
                      ) : (
                        <><X className="w-4 h-4" /> Ausente</>
                      )}
                    </div>
                  </div>

                  <div className={`p-3 rounded-2xl border flex flex-col gap-1 ${
                    currentStudent.presencaD2 
                      ? "bg-cyan-50/50 border-cyan-100 text-cyan-700" 
                      : "bg-red-50/50 border-red-100 text-red-700"
                  }`}>
                    <span className="text-[10px] font-bold uppercase tracking-wider">2º Dia (GEO/CIEN/ARTE)</span>
                    <div className="flex items-center gap-1 mt-0.5 text-sm font-extrabold">
                      {currentStudent.presencaD2 ? (
                        <><Check className="w-4 h-4" /> Presente</>
                      ) : (
                        <><X className="w-4 h-4" /> Ausente</>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Student Performance Details (Right cols) */}
          <div className="flex flex-col gap-6 lg:col-span-2">
            
            {/* Subject Breakdown cards */}
            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-5">
              <div className="flex items-center gap-2">
                <BookmarkCheck className="w-5 h-5 text-slate-700" />
                <h3 className="text-base font-bold text-slate-800">Boletim Individual de Acertos</h3>
              </div>
              <p className="text-xs text-slate-500 -mt-2">
                Resumo quantitativo de questões corretas em cada componente curricular avaliado (escala de 10 questões).
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-1">
                {Object.entries(currentStudent.percentuais)
                  .filter(([_, val]) => val !== null)
                  .map(([key, percent]) => {
                    const percentVal = percent as number;
                    const score = currentStudent.acertos[key as keyof typeof currentStudent.acertos] || 0;
                    const name = SUBJECT_NAMES[key] || key;
                    const color = SUBJECT_COLORS[key] || "#94a3b8";

                    let performanceColorClass = "bg-emerald-500";
                    let performanceBgClass = "bg-emerald-50 text-emerald-700 border-emerald-100";
                    if (percentVal < 50) {
                      performanceColorClass = "bg-red-500";
                      performanceBgClass = "bg-red-50 text-red-700 border-red-100";
                    } else if (percentVal < 70) {
                      performanceColorClass = "bg-amber-500";
                      performanceBgClass = "bg-amber-50 text-amber-700 border-amber-100";
                    }

                    return (
                      <div key={key} className="p-4 rounded-2xl border border-slate-100 flex flex-col gap-3 bg-slate-50/20">
                        <div className="flex justify-between items-start">
                          <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }} />
                            {name}
                          </span>
                          <span className={`text-[11px] font-black py-0.5 px-2 rounded-full border ${performanceBgClass}`}>
                            {percentVal}% acerto
                          </span>
                        </div>

                        <div className="flex items-end justify-between">
                          <div>
                            <span className="text-2xl font-black text-slate-800 tracking-tight">{score}</span>
                            <span className="text-slate-400 text-xs font-bold"> / 10 questões</span>
                          </div>
                          
                          {/* Radial metric bar representation */}
                          <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div className={`h-full ${performanceColorClass} rounded-full`} style={{ width: `${percent}%` }} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

            {/* Comparison Charts of student vs classmates, school, and Goiânia */}
            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-slate-700" />
                <h3 className="text-base font-bold text-slate-800">Análise Comparativa de Rendimento</h3>
              </div>
              <p className="text-xs text-slate-500 -mt-2">
                Análise comparativa do estudante com o rendimento médio de sua turma, sua escola e de toda a rede municipal de Goiânia (SME).
              </p>

              <div className="h-80 w-full mt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={comparisonChartData} margin={{ top: 25, right: 10, left: -20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="subject" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 110]} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                    <Bar dataKey="Este Estudante (%)" fill="#0f172a" radius={[4, 4, 0, 0]}>
                      <LabelList 
                        dataKey="Este Estudante (%)" 
                        position="top" 
                        formatter={(val: any) => `${val}%`} 
                        style={{ fill: '#0f172a', fontSize: 9, fontWeight: '700' }} 
                      />
                    </Bar>
                    <Bar dataKey="Média da Turma (%)" fill="#6366f1" radius={[4, 4, 0, 0]}>
                      <LabelList 
                        dataKey="Média da Turma (%)" 
                        position="top" 
                        formatter={(val: any) => `${val}%`} 
                        style={{ fill: '#4f46e5', fontSize: 9, fontWeight: '700' }} 
                      />
                    </Bar>
                    <Bar dataKey="Média da Escola (%)" fill="#94a3b8" radius={[4, 4, 0, 0]}>
                      <LabelList 
                        dataKey="Média da Escola (%)" 
                        position="top" 
                        formatter={(val: any) => `${val}%`} 
                        style={{ fill: '#475569', fontSize: 9, fontWeight: '700' }} 
                      />
                    </Bar>
                    <Bar dataKey="Média de Goiânia (%)" fill="#cbd5e1" radius={[4, 4, 0, 0]}>
                      <LabelList 
                        dataKey="Média de Goiânia (%)" 
                        position="top" 
                        formatter={(val: any) => `${val}%`} 
                        style={{ fill: '#64748b', fontSize: 9, fontWeight: '700' }} 
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
