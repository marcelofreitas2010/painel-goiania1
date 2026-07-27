import React, { useState, useEffect } from "react";
import { Student, MetaData } from "./types";
import SmeView from "./components/SmeView";
import CreView from "./components/CreView";
import SchoolCompareView from "./components/SchoolCompareView";
import SchoolView from "./components/SchoolView";
import ClassCompareView from "./components/ClassCompareView";
import ClassView from "./components/ClassView";
import StudentView from "./components/StudentView";
import QuestionResultsView from "./components/QuestionResultsView";
import QuestionSkillsView from "./components/QuestionSkillsView";
import SkillsAccuracyView from "./components/SkillsAccuracyView";
import { RefreshCw, LayoutDashboard, School, Users, User, AlertCircle, Database, Sparkles, SlidersHorizontal, BarChart3 } from "lucide-react";

import localSkillsData from "./skills_data.json";

type TabId = "sme" | "cre_view" | "school_compare" | "school" | "class_compare" | "class" | "student" | "question_results" | "question_skills" | "skills_accuracy";

function generateMockStudents(): Student[] {
  const cres = ["CRE Central", "CRE Norte", "CRE Sul", "CRE Leste", "CRE Oeste"];
  const mockStudents: Student[] = [];
  let idCounter = 1;

  cres.forEach((cre) => {
    for (let s = 1; s <= 3; s++) {
      const schoolName = `Escola Municipal ${cre.replace("CRE ", "")} ${s}`;
      ["5º Ano A", "5º Ano B", "9º Ano A"].forEach((className) => {
        for (let st = 1; st <= 15; st++) {
          const answers: Record<string, boolean> = {};
          for (let q = 1; q <= 20; q++) {
            answers[`q${q}`] = Math.random() > 0.35;
          }

          mockStudents.push({
            id: `STD-${idCounter.toString().padStart(4, "0")}`,
            name: `Aluno ${idCounter}`,
            cre,
            school: schoolName,
            classGroup: className,
            shift: "Matutino",
            answers,
            skills: localSkillsData as any
          } as unknown as Student);
          idCounter++;
        }
      });
    }
  });

  return mockStudents;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>("sme");
  const [students, setStudents] = useState<Student[]>([]);
  const [meta, setMeta] = useState<MetaData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const loadData = () => {
    setLoading(true);
    let parsedStudents: Student[] = [];
    const raw: any = localSkillsData;

    if (raw && Array.isArray(raw.students) && raw.students.length > 0) {
      parsedStudents = raw.students;
    } else if (raw && raw.data && Array.isArray(raw.data.students)) {
      parsedStudents = raw.data.students;
    } else {
      parsedStudents = generateMockStudents();
    }

    setStudents(parsedStudents);
    setMeta({
      totalStudents: parsedStudents.length,
      lastSync: new Date().toLocaleDateString("pt-BR")
    } as MetaData);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const tabList = [
    { id: "sme", label: "Visão Geral (SME)", icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: "cre_view", label: "Visão por Regional (CRE)", icon: <SlidersHorizontal className="w-4 h-4" /> },
    { id: "school_compare", label: "Comparativo de Escolas", icon: <SlidersHorizontal className="w-4 h-4" /> },
    { id: "school", label: "Visão por Escola", icon: <School className="w-4 h-4" /> },
    { id: "class_compare", label: "Comparativo de Turmas", icon: <SlidersHorizontal className="w-4 h-4" /> },
    { id: "class", label: "Visão por Turma", icon: <Users className="w-4 h-4" /> },
    { id: "student", label: "Boletim do Aluno", icon: <User className="w-4 h-4" /> },
    { id: "question_results", label: "Resultados por questão", icon: <BarChart3 className="w-4 h-4" /> },
    { id: "question_skills", label: "Acertos por questão/habilidade", icon: <BarChart3 className="w-4 h-4" /> },
    { id: "skills_accuracy", label: "Acertos por habilidade", icon: <BarChart3 className="w-4 h-4" /> }
  ] as const;

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-4 text-slate-500">
        <RefreshCw className="w-8 h-8 animate-spin text-slate-800" />
        <h3 className="font-bold text-slate-800 text-lg">Carregando Indicadores...</h3>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-100 sticky top-0 z-40 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-slate-900 rounded-2xl flex items-center justify-center text-white font-extrabold text-lg shadow-sm">
              G
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-base font-black tracking-tight text-slate-800">
                  Avaliação de Percurso
                </h1>
                <span className="bg-slate-100 text-slate-600 text-[10px] font-extrabold px-1.5 py-0.5 rounded-md">
                  1º Semestre 2026
                </span>
              </div>
              <p className="text-xs text-slate-400 font-bold">
                Secretaria Municipal de Educação • Goiânia
              </p>
            </div>
          </div>
          <button
            onClick={loadData}
            className="inline-flex items-center gap-2 px-4 h-11 rounded-xl text-sm font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Recarregar</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
        <div className="flex border-b border-slate-200 overflow-x-auto gap-2 no-scrollbar">
          {tabList.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 pb-4 px-4 text-sm font-bold border-b-2 whitespace-nowrap transition-all ${
                  isActive ? "border-slate-900 text-slate-900" : "border-transparent text-slate-400 hover:text-slate-600"
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-6">
          {meta && students.length > 0 ? (
            <div>
              {activeTab === "sme" && <SmeView students={students} meta={meta} />}
              {activeTab === "cre_view" && <CreView students={students} meta={meta} />}
              {activeTab === "school_compare" && <SchoolCompareView students={students} meta={meta} />}
              {activeTab === "school" && <SchoolView students={students} meta={meta} />}
              {activeTab === "class_compare" && <ClassCompareView students={students} meta={meta} />}
              {activeTab === "class" && <ClassView students={students} meta={meta} />}
              {activeTab === "student" && <StudentView students={students} meta={meta} />}
              {activeTab === "question_results" && <QuestionResultsView students={students} meta={meta} />}
              {activeTab === "question_skills" && <QuestionSkillsView students={students} meta={meta} />}
              {activeTab === "skills_accuracy" && <SkillsAccuracyView students={students} meta={meta} />}
            </div>
          ) : (
            <div className="bg-white border border-slate-100 p-16 rounded-3xl text-center flex flex-col items-center justify-center gap-4 text-slate-400">
              <Database className="w-12 h-12" />
              <h3 className="text-lg font-bold text-slate-800">Sem dados para exibir</h3>
            </div>
          )}
        </div>
      </main>

      <footer className="bg-white border-t border-slate-100 py-6 mt-12 text-center text-xs text-slate-400 font-semibold uppercase tracking-wider">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <span>Painel da Avaliação de Percurso • Goiânia 2026</span>
          <span className="flex items-center gap-1 text-slate-500">
            <Sparkles className="w-3.5 h-3.5 text-slate-400" /> Rede Municipal de Ensino de Goiânia
          </span>
        </div>
      </footer>
    </div>
  );
}
