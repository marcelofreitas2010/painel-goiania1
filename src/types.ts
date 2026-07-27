export interface Student {
  cpf: string;
  nome: string;
  escola: string;
  turma: string;
  cre: string;
  ano: string;
  presencaD1: boolean;
  presencaD2: boolean;
  acertos: {
    HIST: number;
    ING: number;
    EDFIS: number;
    ER: number | null;
    GEO: number;
    CIEN: number;
    ARTE: number;
  };
  percentuais: {
    HIST: number;
    ING: number;
    EDFIS: number;
    ER: number | null;
    GEO: number;
    CIEN: number;
    ARTE: number;
  };
  respostasD1?: number[];
  respostasD2?: number[];
}

export interface MetaData {
  cres: string[];
  escolas: string[];
  anos: string[];
  turmas: string[];
  escolaCreMap: Record<string, string>;
  escolaTurmasMap: Record<string, string[]>;
}

export interface DashboardResponse {
  data: {
    students: Student[];
    meta: MetaData;
  } | null;
  lastUpdated: string | null;
  error: string | null;
  loading: boolean;
}
