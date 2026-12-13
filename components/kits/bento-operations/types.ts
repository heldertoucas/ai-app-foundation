import type {
  SpreadsheetColumnDef,
  SpreadsheetRowData,
} from "@/components/dashboard/spreadsheet-grid";

export type BentoViewId =
  | "overview"
  | "catalog"
  | "queue"
  | "people"
  | "forms"
  | "data";

export type BentoScheme = "indigo" | "violet" | "teal" | "coral" | "graphite";
export type BentoColorsMode = "1" | "2" | "3";
export type BentoAmbientMode = "none" | "soft" | "strong";
export type BentoSymbolsMode = "on" | "off";
export type BentoHighlightsMode = "visible" | "hidden";

export interface BentoAppearanceState {
  scheme: BentoScheme;
  colors: BentoColorsMode;
  ambient: BentoAmbientMode;
  symbols: BentoSymbolsMode;
  highlights: BentoHighlightsMode;
}

export interface KpiBarItem {
  label: string;
  pct: number;
  detail: string;
}

export interface KpiSlide {
  id: string;
  title: string;
  value: string;
  delta: string;
  caption: string;
  bars: KpiBarItem[];
}

export interface BacklogItem {
  id: string;
  title: string;
  owner: string;
  urgency: "Alta" | "Média" | "Normal";
  done: boolean;
}

export interface LiveSpotlight {
  code: string;
  title: string;
  room: string;
  accessPin: string;
  present: number;
  capacity: number;
  progress: number;
  timeWindow: string;
}

export interface ScheduleSlot {
  id: string;
  time: string;
  title: string;
  room: string;
  status: string;
}

export interface OperationalRow {
  id: string;
  person: string;
  initials: string;
  code: string;
  unit: string;
  program: string;
  status: "Ativo" | "Em atenção" | "Concluído" | "Pendente";
  progress: number;
}

export type AttendanceMark = "P" | "F" | "J";

export interface CatalogParticipant {
  id: string;
  name: string;
  marks: AttendanceMark[];
}

export interface CatalogSession {
  id: string;
  date: string;
  topic: string;
  summary: string;
}

export interface DossierItem {
  id: string;
  label: string;
  state: "Validado" | "Por registar";
}

export interface CatalogProgram {
  id: string;
  code: string;
  title: string;
  status: "Em curso" | "Planeada" | "Concluída";
  unit: string;
  enrolled: number;
  sessionsCount: number;
  completion: number;
  participants: CatalogParticipant[];
  sessions: CatalogSession[];
  dossier: DossierItem[];
}

export interface QueueItem {
  id: string;
  entity: string;
  code: string;
  category: string;
  priority: 1 | 2 | 3;
  score: number;
  status: "Por validar" | "Em análise" | "Pronto" | "Aprovado" | "Arquivado";
  unit: string;
  submitted: string;
  taxId: string;
  contact: string;
  missing: string[];
  diagnostic: string;
}

export interface TimelineEntry {
  id: string;
  date: string;
  kind: "Validação" | "Comunicação" | "Edição";
  text: string;
}

export interface PersonRecord {
  id: string;
  name: string;
  initials: string;
  sector: string;
  unit: string;
  status: "Ativo" | "Em atenção" | "Concluído" | "Pendente";
  compliance: "Completa" | "Em falta";
  email: string;
  phone: string;
  taxId: string;
  channel: string;
  stageIndex: number;
  timeline: TimelineEntry[];
}

export interface DuplicateCandidate {
  id: string;
  name: string;
  email: string;
  unit: string;
  updated: string;
}

export interface DuplicatePair {
  left: DuplicateCandidate;
  right: DuplicateCandidate;
}

export interface CommunicationTemplate {
  id: string;
  name: string;
  trigger: string;
  channel: string;
  subject: string;
  body: string;
}

export interface StagingItem {
  id: string;
  name: string;
  detail: string;
}

export interface StagingGroup {
  id: string;
  anchor: string;
  count: number;
  severity: "Crítico" | "Atenção" | "Aviso";
  items: StagingItem[];
}

export interface DomainDataset {
  id: string;
  label: string;
  count: number;
  subtitle: string;
  columns: SpreadsheetColumnDef[];
  rows: SpreadsheetRowData[];
}

export interface BentoSeedData {
  kpiSlides: KpiSlide[];
  backlog: BacklogItem[];
  spotlight: LiveSpotlight;
  schedule: ScheduleSlot[];
  operationalRows: OperationalRow[];
  catalogPrograms: CatalogProgram[];
  queueItems: QueueItem[];
  people: PersonRecord[];
  duplicatePair: DuplicatePair;
  templates: CommunicationTemplate[];
  stagingGroups: StagingGroup[];
  domains: DomainDataset[];
}

export function maskSecret(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "—";
  if (trimmed.length <= 5) return "•••••";
  return `••••••${trimmed.slice(-3)}`;
}

export function getStatusPillClass(status: string): string {
  switch (status) {
    case "Ativo":
    case "Em curso":
    case "A decorrer":
    case "Aprovado":
    case "Operacional":
      return "du-bento-pill du-bento-pill-strong";
    case "Concluído":
    case "Concluída":
    case "Pronto":
    case "Validado":
    case "Completa":
      return "du-bento-pill du-bento-pill-extra";
    case "Em atenção":
    case "Em análise":
    case "Atenção":
    case "Confirmada":
    case "Alta":
      return "du-bento-pill du-bento-pill-attention";
    case "Crítico":
    case "Em falta":
    case "Por registar":
      return "du-bento-pill du-bento-pill-danger";
    default:
      return "du-bento-pill du-bento-pill-neutral";
  }
}

export function getStatusSymbol(status: string): string {
  switch (status) {
    case "Ativo":
    case "Em curso":
    case "A decorrer":
    case "Aprovado":
      return "●";
    case "Concluído":
    case "Concluída":
    case "Pronto":
    case "Validado":
    case "Completa":
      return "✓";
    case "Em atenção":
    case "Em análise":
    case "Atenção":
    case "Alta":
      return "▲";
    case "Crítico":
    case "Em falta":
    case "Por registar":
      return "◆";
    default:
      return "○";
  }
}
