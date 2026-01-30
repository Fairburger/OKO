
export interface Agent {
  login: string;
  name: string;
  planLunch: number; // seconds
  planBreak: number; // seconds
  planShift: number; // seconds
  legacyPeriods?: LegacyPeriod[];
}

export interface LegacyPeriod {
  id: string;
  from: string; // YYYY-MM-DD
  to: string;   // YYYY-MM-DD
  pShift: number; // seconds
  pLunch: number; // seconds
  pBreak: number; // seconds
}

export interface CuicRow {
  login: string;
  date: string;
  skill: string;
  sys: number; // seconds
  lunch: number;
  break: number;
  srv: number;
  outboundBase: number;
  outCount: number;
  rona: number;
  answered: number;
  workStatuses: { n: string; v: number }[];
  badStatuses: { n: string; v: number }[];
  master: boolean;
}

export interface DayGridItem {
  t: 'work' | 'lunch' | 'break' | 'bad';
  n: string;
  v: number;
  ignored?: boolean;
}

export interface AgentDayResult {
  id: string; // login_date
  login: string;
  name: string;
  date: string;
  inDb: boolean;
  sys: number;
  hours: number;
  planShift: number;
  planLunch: number;
  planBreak: number;
  grid: DayGridItem[];
  srvIn: number;
  srvOut: number;
  outboundBase: number;
  outCount: number;
  rona: number;
  answered: number;
  override?: DayOverride;
}

export interface DayOverride {
  active: boolean;
  pShift: number;
  pLu: number;
  pBr: number;
  adj: number; // minutes
}

export interface AppState {
  ops: Record<string, Agent>;
  raw: CuicRow[];
  overrides: Record<string, DayOverride>;
  ignored: Set<string>;
  selectedLogins: Set<string>;
  activeTab: 'base' | 'table' | 'dash';
  dateFrom: string;
  dateTo: string;
  search: string;
  showOnlyInDb: boolean;
}
