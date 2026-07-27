import { useState, useEffect } from "react";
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
import { motion, AnimatePresence } from "motion/react";

type TabId = "sme" | "cre_view" | "school_compare" | "school" | "class_compare" | "class" | "student" | "question_results" | "question_skills" | "skills_accuracy";

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>("sme");
  const [students, setStudents] = useState<Student[]>([]);
  const [meta, setMeta] = useState<MetaData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  // Fetch initial data
  const loadData = async (forceRefresh = false) => {
    try {
      if (forceRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      
      const response = await fetch(`/api/dashboard-data${forceRefresh ? "?refresh=true" : ""}`);
      if (!response.ok) {
        throw new Error(`Failed to load data: ${response.statusText}`);
      }
      
      const json = await response.json();
      
      if (json.data) {
        setStudents(json.data.students);
        setMeta(json.data.meta);
        setLastUpdated(json.lastUpdated);
        setError(json.error || null); // Capture warnings (e.g. offline fallback warnings)
      } else {
        throw new Error(json.error || "Formato de dados recebidos é inválido");
      }
    } catch (err: any) {
      console.error("Error loading dashboard data:", err);
      setError(err.message || String(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Request manual update from sheet
  const handleSync = async () => {
    try {
      setRefreshing(true);
      setError(null);
      
      const response = await fetch("/api/refresh", { method: "POST" });
      const json = await response.json();
      
      if (json.success) {
        await loadData(); // Reload freshly cached data
      } else {
        throw new Error(json.error || "Erro ao forçar atualização na planilha");
      }
    } catch (err: any) {
      console.error("Sync failed:", err);
      setError(`Erro na Sincronização: ${err.message || String(err)}. Exibindo cópia local.`);
      setRefreshing(false);
    }
  };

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
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
          className="p-3 bg-white rounded-2xl shadow-md border border-slate-100 text-slate-800"
        >
          <RefreshCw className="w-8 h-8" />
        </motion.div>
        <div className="text-center">
          <h3 className="font-bold text-slate-800 text-lg">Carregando Indicadores...</h3>
          <p className="text-sm text-slate-400 mt-1 max-w-xs px-4">
            Baixando planilhas base e processando dados pedagógicos da rede municipal de Goiânia.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      
      {/* Top Main Navigation Header */}
      <header className="bg-white border-b border-slate-100 sticky top-0 z-40 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          
          {/* Logo & Branding */}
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

          {/* Sincronização / Updates panel */}
          <div className="flex items-center gap-3">
            {lastUpdated && (
              <div className="hidden md:flex flex-col items-end text-right">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Última Sincronização</span>
                <span className="text-xs text-slate-600 font-extrabold">{lastUpdated}</span>
              </div>
            )}
            
            <button
              onClick={handleSync}
              disabled={refreshing}
              className={`inline-flex items-center gap-2 px-4 h-11 rounded-xl text-sm font-bold shadow-xs border transition-all
                ${refreshing
                  ? "bg-slate-50 border-slate-100 text-slate-400 cursor-not-allowed"
                  : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 hover:text-slate-900 focus:outline-none"
                }`}
            >
              <RefreshCw className={`w-4 h-4 shrink-0 ${refreshing ? "animate-spin" : ""}`} />
              <span>{refreshing ? "Sincronizando..." : "Sincronizar Planilha"}</span>
            </button>
          </div>

        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
        
        {/* Connection status warning banner */}
        {error && (
          <div className="bg-amber-50 border border-amber-100 p-4 rounded-2xl flex items-start gap-3 shadow-xs">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <h4 className="text-sm font-extrabold text-amber-800">Alerta de Sincronização</h4>
              <p className="text-xs text-amber-700 mt-1 leading-relaxed">
                {error}
              </p>
            </div>
            <button
              onClick={handleSync}
              className="text-xs font-black text-amber-800 hover:underline bg-white border border-amber-200 rounded-lg py-1 px-2.5 shadow-xs shrink-0"
            >
              Sincronizar Novamente
            </button>
          </div>
        )}

        {/* Dynamic navigation tabs selection */}
        <div className="flex border-b border-slate-200 overflow-x-auto gap-2 no-scrollbar scroll-smooth">
          {tabList.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 pb-4 px-4 text-sm font-bold border-b-2 whitespace-nowrap transition-all focus:outline-none relative
                  ${isActive
                    ? "border-slate-900 text-slate-900"
                    : "border-transparent text-slate-400 hover:text-slate-600"
                  }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {isActive && (
                  <motion.div
                    layoutId="active-tab-indicator"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-900"
                    transition={{ duration: 0.2 }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* View container with animation */}
        <div className="flex flex-col gap-6" id="dashboard-view-stage">
          {meta && students.length > 0 ? (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="focus:outline-none"
              >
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
              </motion.div>
            </AnimatePresence>
          ) : (
            /* Missing state if both arrays are empty */
            <div className="bg-white border border-slate-100 shadow-sm p-16 rounded-3xl text-center flex flex-col items-center justify-center gap-4 text-slate-400">
              <div className="p-4 bg-slate-50 rounded-2xl">
                <Database className="w-12 h-12" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-800">Sem dados para exibir</h3>
                <p className="text-sm text-slate-500 max-w-sm mx-auto mt-1">
                  Nenhum registro foi processado ou a base está vazia. Clique no botão de sincronização para tentar carregar os dados.
                </p>
              </div>
              <button
                onClick={handleSync}
                className="mt-2 bg-slate-900 text-white rounded-xl py-2 px-5 text-sm font-bold hover:bg-slate-800 shadow-sm transition-colors"
              >
                Carregar Base
              </button>
            </div>
          )}
        </div>

      </main>

      {/* Footer information */}
      <footer className="bg-white border-t border-slate-100 py-6 mt-12 text-center text-xs text-slate-400 font-semibold uppercase tracking-wider">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span>
            Painel da Avaliação de Percurso • Goiânia 2026
          </span>
          <span className="flex items-center gap-1 text-slate-500">
            <Sparkles className="w-3.5 h-3.5 text-slate-400" /> Rede Municipal de Ensino de Goiânia
          </span>
        </div>
      </footer>
      
    </div>
  );
}
