
import React, { useState, useMemo } from 'react';
import { AppStoreProvider, useAppStore } from './store/AppStore';
import { Icons, COLORS, CFG } from './constants';
import { Dashboard } from './features/dashboard/Dashboard';
import { fmtTime, normalizeString, fmtDateDisplay } from './utils/formatters';
import { parseCuicData } from './parser/cuicParser';
import { Agent, AgentDayResult, DayGridItem } from './types';
import { parseSecs } from './utils/formatters';
import { AgentReportModal } from './features/base/AgentReportModal';
import { LegacyModal } from './features/base/LegacyModal';
import { EditDayModal } from './features/base/EditDayModal';
import { exportToExcelMatrix } from './utils/exportExcel';
import { FilterSpecialistsModal } from './features/base/FilterSpecialistsModal';
import { SettingsModal } from './features/base/SettingsModal';
import { DateRangePicker } from './components/DateRangePicker';

const NavItem: React.FC<{ active: boolean; label: string; icon: React.ReactNode; onClick: () => void }> = ({ active, label, icon, onClick }) => (
  <button 
    onClick={onClick}
    className={`flex items-center gap-2 px-6 py-3 text-sm font-semibold transition-all rounded-xl ${
      active ? 'bg-blue-50 text-blue-600 shadow-sm shadow-blue-100' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
    }`}
  >
    <span className={active ? 'text-blue-600' : 'text-slate-400'}>{icon}</span>
    {label}
  </button>
);

const StatusChip: React.FC<{ item: DayGridItem; onClick?: () => void }> = ({ item, onClick }) => {
  let colorClass = "bg-slate-100 text-slate-600";
  let canToggle = false;

  if (item.t === 'work') {
    colorClass = "bg-emerald-50 text-emerald-700 border-emerald-100";
  } else if (item.t === 'lunch' || item.t === 'break') {
    colorClass = "bg-amber-50 text-amber-700 border-amber-100";
  } else if (item.t === 'bad') {
    canToggle = true;
    colorClass = item.ignored 
      ? "bg-emerald-100 text-emerald-800 border-emerald-200 line-through opacity-70" 
      : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100 cursor-pointer";
  }

  return (
    <div 
      onClick={canToggle ? onClick : undefined}
      className={`flex flex-col p-3 rounded-xl border transition-all ${colorClass} ${canToggle ? 'active:scale-95 select-none' : ''}`}
    >
      <div className="flex justify-between items-start gap-2 mb-1">
        <span className="text-[9px] font-black uppercase tracking-widest truncate" title={item.n}>
          {item.n}
        </span>
        {item.ignored && <Icons.Eye />}
      </div>
      <div className="text-sm font-black tracking-tight">{fmtTime(item.v)}</div>
    </div>
  );
};

const ExpandableTableRow: React.FC<{ r: AgentDayResult, onEdit: (r: AgentDayResult) => void }> = ({ r, onEdit }) => {
  const [expanded, setExpanded] = useState(false);
  const { toggleIgnore } = useAppStore();

  const exceedanceLunch = r.grid.find(g => g.n === 'Обед (Превышение)');
  const exceedanceBreak = r.grid.find(g => g.n === 'Перерыв (Превышение)');
  
  const isOverriden = (r.override?.active === true) || (r.override?.adj !== 0 && r.override?.adj !== undefined);

  return (
    <>
      <tr 
        onClick={() => setExpanded(!expanded)}
        className={`border-b border-slate-50 hover:bg-slate-50/80 transition-colors group cursor-pointer ${expanded ? 'bg-blue-50/30' : ''}`}
      >
        <td className="px-6 py-4">
          <div className="flex items-center gap-3">
            <div className={`transition-transform duration-200 ${expanded ? 'rotate-90 text-blue-500' : 'text-slate-300'}`}>
              <Icons.ChevronRight />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <div className="font-semibold text-slate-900">{r.name}</div>
                {isOverriden && (
                  <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-[9px] font-black rounded uppercase tracking-tighter shadow-sm border border-blue-200">
                    Кастом
                  </span>
                )}
              </div>
              {!r.inDb && <div className="text-[10px] text-red-400 font-bold uppercase tracking-tight">Вне базы</div>}
            </div>
          </div>
        </td>
        <td className="px-6 py-4 text-slate-500 font-mono text-xs text-center">{fmtDateDisplay(r.date)}</td>
        <td className="px-6 py-4 text-center text-slate-400 font-medium">
          {(r.planShift / 3600).toFixed(2)}
        </td>
        <td className="px-6 py-4 text-center">
          <span className={`px-3 py-1 rounded-lg font-bold ${r.hours < (r.planShift / 3600) * 0.9 ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'}`}>
            {r.hours.toFixed(2)}
          </span>
        </td>
        <td className="px-6 py-4 text-right">
          <button 
            onClick={(e) => { e.stopPropagation(); onEdit(r); }}
            className={`p-1.5 rounded-lg transition-all ${isOverriden ? 'text-blue-600 bg-blue-50' : 'text-slate-300 hover:text-blue-600 hover:bg-slate-50 opacity-0 group-hover:opacity-100'}`}
          >
            <Icons.Settings />
          </button>
        </td>
      </tr>
      {expanded && (
        <tr className="bg-slate-50/20 border-b border-slate-100">
          <td colSpan={5} className="px-12 py-8">
            <div className="flex flex-wrap items-center gap-x-12 gap-y-4 mb-8 pb-8 border-b border-slate-100">
              <div className="flex flex-col">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Время в системе</span>
                <span className="text-xl font-black text-slate-900">{fmtTime(r.sys)}</span>
              </div>
              
              <div className="flex items-center gap-8">
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Превышение (Обед)</span>
                  <span className={`text-lg font-black ${exceedanceLunch && !exceedanceLunch.ignored ? 'text-rose-500' : 'text-slate-300'}`}>
                    {exceedanceLunch ? fmtTime(exceedanceLunch.v) : '0:00:00'}
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Превышение (Перерыв)</span>
                  <span className={`text-lg font-black ${exceedanceBreak && !exceedanceBreak.ignored ? 'text-rose-500' : 'text-slate-300'}`}>
                    {exceedanceBreak ? fmtTime(exceedanceBreak.v) : '0:00:00'}
                  </span>
                </div>
              </div>

              {isOverriden && (
                <div className="flex flex-col px-4 border-l border-blue-100">
                  <span className="text-[10px] font-bold text-blue-400 uppercase tracking-widest mb-1">Коррекция</span>
                  <span className="text-lg font-black text-blue-600">
                    {r.override?.adj && r.override.adj > 0 ? `+${r.override.adj}` : r.override?.adj} мин
                  </span>
                </div>
              )}

              <div className="flex items-center gap-6 ml-auto">
                <div className="flex flex-col items-end">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Звонки</span>
                  <div className="flex gap-3 font-black text-slate-700">
                    <span title="Принято" className="text-blue-600">{r.answered}</span>
                    <span className="text-slate-300">/</span>
                    <span title="Исходящие">{r.outCount}</span>
                    {r.rona > 0 && (
                      <>
                        <span className="text-slate-300">/</span>
                        <span title="RONA" className="text-rose-500">{r.rona}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {r.grid.map((item, idx) => (
                <StatusChip 
                  key={idx} 
                  item={item} 
                  onClick={() => toggleIgnore(`${r.login}_${r.date}::${item.n}`)} 
                />
              ))}
            </div>
          </td>
        </tr>
      )}
    </>
  );
};

const AppContent: React.FC = () => {
  const { 
    activeTab, setTab, search, setSearch, reset, raw, ops, setOps, setRaw, 
    processedData, dateFrom, dateTo, setDates, selectedLogins, showOnlyInDb 
  } = useAppStore();
  
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [showLegacy, setShowLegacy] = useState<Agent | null>(null);
  const [editingDay, setEditingDay] = useState<AgentDayResult | null>(null);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [sortKey, setSortKey] = useState<keyof AgentDayResult>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  
  const dateBoundaries = useMemo(() => {
    if (raw.length === 0) return { min: '', max: '' };
    const dates = raw.map(r => r.date).filter(Boolean).sort();
    return { min: dates[0], max: dates[dates.length - 1] };
  }, [raw]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, type: 'names' | 'cuic') => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const bstr = evt.target?.result;
      const wb = (window as any).XLSX.read(bstr, { type: 'binary' });
      const wsname = wb.SheetNames[0];
      const ws = wb.Sheets[wsname];
      const data = (window as any).XLSX.utils.sheet_to_json(ws, { header: 1 }) as any[][];

      if (type === 'names') {
        const headerRow = data.find((r: any) => 
          Array.isArray(r) && r.some(cell => normalizeString(String(cell || '')) === normalizeString(CFG.NAMES_COLS.LOGIN))
        );

        if (!headerRow) return alert('Файл имен не распознан. Не найдена колонка "' + CFG.NAMES_COLS.LOGIN + '"');
        
        const headNormalized = headerRow.map(c => normalizeString(String(c || '')));
        const findIdx = (name: string) => headNormalized.indexOf(normalizeString(name));

        const idx = { 
          l: findIdx(CFG.NAMES_COLS.LOGIN), 
          n: findIdx(CFG.NAMES_COLS.NAME), 
          lu: findIdx(CFG.NAMES_COLS.LUNCH), 
          br: findIdx(CFG.NAMES_COLS.BREAK), 
          p: findIdx(CFG.NAMES_COLS.PLAN) 
        };
        
        const newOps: Record<string, Agent> = {};
        data.slice(data.indexOf(headerRow) + 1).forEach((r: any) => {
          if (!Array.isArray(r)) return;
          const l = String(r[idx.l] || '').trim().toLowerCase();
          if (l) {
            newOps[l] = { 
              login: l, 
              name: String(r[idx.n] || l).trim(), 
              planLunch: parseSecs(r[idx.lu]), 
              planBreak: parseSecs(r[idx.br]), 
              planShift: parseSecs(r[idx.p]) 
            };
          }
        });
        
        if (Object.keys(newOps).length === 0) {
          alert('Данные не загружены. Проверьте формат файла.');
        } else {
          setOps(newOps);
        }
      } else {
        const cuic = parseCuicData(data);
        setRaw(cuic);
        setTab('table');
      }
    };
    reader.readAsBinaryString(file);
    e.target.value = '';
  };

  const sortedAndFilteredData = useMemo(() => {
    return processedData
      .filter(r => {
        if (showOnlyInDb && !r.inDb) return false;
        if (dateFrom && r.date < dateFrom) return false;
        if (dateTo && r.date > dateTo) return false;
        if (selectedLogins.size > 0 && !selectedLogins.has(r.login)) return false;
        
        if (search) {
          const s = search.toLowerCase();
          return r.name.toLowerCase().includes(s) || r.login.toLowerCase().includes(s);
        }
        return true;
      })
      .sort((a: any, b: any) => {
        const valA = a[sortKey];
        const valB = b[sortKey];
        if (valA < valB) return sortDir === 'asc' ? -1 : 1;
        if (valA > valB) return sortDir === 'asc' ? 1 : -1;
        return 0;
      });
  }, [processedData, showOnlyInDb, dateFrom, dateTo, search, sortKey, sortDir, selectedLogins]);

  const toggleSort = (key: keyof AgentDayResult) => {
    if (sortKey === key) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const handleExport = () => {
    exportToExcelMatrix(sortedAndFilteredData, ops, dateFrom, dateTo);
  };

  const funnelActive = selectedLogins.size > 0;

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="h-20 bg-white border-b border-slate-200 px-8 flex items-center justify-between shrink-0 z-30 shadow-sm relative">
        <div className="flex items-center gap-3 shrink-0">
          <div className="p-2 bg-blue-600 rounded-xl text-white shadow-lg shadow-blue-200">
            <Icons.Eye />
          </div>
          <div className="hidden sm:block">
            <h1 className="text-xl font-black tracking-tight leading-none">ОКО <span className="text-blue-600">3.10b</span></h1>
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
              <span className="animate-bounce">🚚</span>
              <span>переезжаем на react</span>
            </div>
          </div>
        </div>

        <nav className="flex items-center gap-2 bg-slate-50 p-1.5 rounded-2xl border border-slate-100 mx-4">
          <NavItem active={activeTab === 'base'} label="База" icon={<Icons.Users />} onClick={() => setTab('base')} />
          <NavItem active={activeTab === 'table'} label="Табель" icon={<Icons.Calendar />} onClick={() => setTab('table')} />
          <NavItem active={activeTab === 'dash'} label="Дашборд" icon={<Icons.Layout />} onClick={() => setTab('dash')} />
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          {raw.length > 0 && (
            <div className="mr-2">
              <DateRangePicker 
                from={dateFrom} 
                to={dateTo} 
                min={dateBoundaries.min} 
                max={dateBoundaries.max}
                onChange={setDates}
              />
            </div>
          )}

          <div className="relative flex items-center gap-2">
            <div className="relative group">
              <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500 transition-colors pointer-events-none">
                <Icons.Search />
              </div>
              <input 
                className="pl-11 pr-4 py-2.5 bg-slate-100 border-none rounded-xl text-sm w-48 md:w-64 focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all outline-none font-medium"
                placeholder="Поиск..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <button 
              onClick={() => setShowFilterModal(true)}
              className={`p-2.5 rounded-xl border transition-all relative ${funnelActive ? 'bg-blue-600 border-blue-600 text-white shadow-md' : 'bg-white border-slate-200 text-slate-400 hover:border-blue-300 hover:text-blue-600'}`}
              title="Фильтр: выбор специалистов"
            >
              <Icons.Filter />
              {funnelActive && (
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white text-[10px] font-black rounded-full flex items-center justify-center border-2 border-white">
                  {selectedLogins.size}
                </span>
              )}
            </button>
          </div>
          
          {raw.length > 0 && (
            <button 
              onClick={handleExport}
              className="p-2.5 bg-emerald-50 text-emerald-600 border border-emerald-100 hover:bg-emerald-600 hover:text-white transition-all rounded-xl shadow-sm shadow-emerald-50" 
              title="Экспорт матрицы в Excel"
            >
              <Icons.Download />
            </button>
          )}

          {/* New Settings Button */}
          <button 
             onClick={() => setShowSettings(true)}
             className="p-2.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all rounded-xl border border-transparent hover:border-slate-200"
             title="Настройки"
          >
             <Icons.Sliders />
          </button>
        </div>
      </header>

      {/* Main Viewport */}
      <main className="flex-1 overflow-hidden relative">
        {raw.length === 0 ? (
          <div className="h-full flex items-center justify-center p-8">
            <div className="max-w-md w-full text-center space-y-8 animate-in zoom-in-95 duration-500">
              <div className="space-y-2">
                <h2 className="text-3xl font-black text-slate-900 tracking-tight">Добро пожаловать</h2>
                <p className="text-slate-500 font-medium">Загрузите файлы для формирования отчета</p>
              </div>

              <div className="grid gap-4">
                <label className={`group p-6 rounded-3xl border-2 border-dashed transition-all cursor-pointer flex items-center gap-6 ${Object.keys(ops).length > 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-white border-slate-200 hover:border-blue-300'}`}>
                  <div className={`p-4 rounded-2xl shadow-sm ${Object.keys(ops).length > 0 ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-400 group-hover:bg-blue-500 group-hover:text-white transition-colors'}`}>
                    <Icons.Users />
                  </div>
                  <div className="text-left flex-1">
                    <div className="font-bold text-slate-900">База специалистов</div>
                    <div className="text-xs text-slate-500">{Object.keys(ops).length > 0 ? `Сотрудники загружены (${Object.keys(ops).length})` : 'Выберите ИМЕНА.xlsx'}</div>
                  </div>
                  <input type="file" className="hidden" accept=".xlsx" onChange={(e) => handleFileUpload(e, 'names')} />
                </label>

                <label className={`group p-6 rounded-3xl border-2 border-dashed transition-all cursor-pointer flex items-center gap-6 ${Object.keys(ops).length > 0 ? 'bg-white border-slate-200 hover:border-blue-300' : 'opacity-50 pointer-events-none'}`}>
                  <div className="p-4 bg-slate-100 text-slate-400 rounded-2xl shadow-sm group-hover:bg-blue-500 group-hover:text-white transition-colors">
                    <Icons.Database />
                  </div>
                  <div className="text-left flex-1">
                    <div className="font-bold text-slate-900">Выгрузка CUIC</div>
                    <div className="text-xs text-slate-500">Выберите отчет из Cisco (xlsx)</div>
                  </div>
                  <input type="file" className="hidden" accept=".xlsx" onChange={(e) => handleFileUpload(e, 'cuic')} />
                </label>
              </div>
            </div>
          </div>
        ) : (
          <div className="h-full overflow-y-auto custom-scrollbar">
            {activeTab === 'dash' && <Dashboard />}
            
            {activeTab === 'table' && (
              <div className="p-8 space-y-4">
                <div className="flex items-center justify-between sticky top-0 bg-slate-50/90 backdrop-blur-sm py-2 z-20">
                  {/* Cleaned up header controls, removed inline 'In DB' toggle */}
                  <div className="p-2">
                     {/* Placeholder for left-aligned controls if needed */}
                  </div>
                  
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    Показано: {sortedAndFilteredData.length} смен
                  </div>
                </div>

                <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
                  <table className="w-full text-left text-sm border-separate border-spacing-0">
                    <thead className="bg-slate-50/80 border-b border-slate-100 text-slate-500 sticky top-0 z-10 backdrop-blur-lg">
                      <tr>
                        <th className="px-6 py-4 font-bold uppercase text-[10px] tracking-widest border-b border-slate-100 cursor-pointer hover:text-blue-600 transition-colors" onClick={() => toggleSort('name')}>
                          <div className="flex items-center gap-2">
                            Сотрудник {sortKey === 'name' && (sortDir === 'asc' ? '↑' : '↓')}
                          </div>
                        </th>
                        <th className="px-6 py-4 font-bold uppercase text-[10px] tracking-widest border-b border-slate-100 cursor-pointer hover:text-blue-600 transition-colors" onClick={() => toggleSort('date')}>
                          <div className="flex items-center gap-2 text-center justify-center">
                            Дата {sortKey === 'date' && (sortDir === 'asc' ? '↑' : '↓')}
                          </div>
                        </th>
                        <th className="px-6 py-4 font-bold uppercase text-[10px] tracking-widest text-center border-b border-slate-100 cursor-pointer hover:text-blue-600 transition-colors" onClick={() => toggleSort('planShift')}>
                          <div className="flex items-center gap-2 justify-center">
                            План (ч) {sortKey === 'planShift' && (sortDir === 'asc' ? '↑' : '↓')}
                          </div>
                        </th>
                        <th className="px-6 py-4 font-bold uppercase text-[10px] tracking-widest text-center border-b border-slate-100 cursor-pointer hover:text-blue-600 transition-colors" onClick={() => toggleSort('hours')}>
                          <div className="flex items-center gap-2 justify-center">
                            Факт (ч) {sortKey === 'hours' && (sortDir === 'asc' ? '↑' : '↓')}
                          </div>
                        </th>
                        <th className="px-6 py-4 font-bold uppercase text-[10px] tracking-widest text-right border-b border-slate-100">Действия</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedAndFilteredData.map((r: any) => (
                        <ExpandableTableRow key={r.id} r={r} onEdit={setEditingDay} />
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === 'base' && (
              <div className="p-8">
                <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
                  <table className="w-full text-left text-sm border-separate border-spacing-0">
                    <thead className="bg-slate-50/80 border-b border-slate-100 text-slate-500 sticky top-0 z-10 backdrop-blur-lg">
                      <tr>
                        <th className="px-6 py-4 font-bold uppercase text-[10px] tracking-widest border-b border-slate-100">Специалист</th>
                        <th className="px-6 py-4 font-bold uppercase text-[10px] tracking-widest text-center border-b border-slate-100">Логин</th>
                        <th className="px-6 py-4 font-bold uppercase text-[10px] tracking-widest text-center border-b border-slate-100">План смены</th>
                        <th className="px-6 py-4 font-bold uppercase text-[10px] tracking-widest text-center border-b border-slate-100">План обед</th>
                        <th className="px-6 py-4 font-bold uppercase text-[10px] tracking-widest text-center border-b border-slate-100">План перерыв</th>
                        <th className="px-6 py-4 font-bold uppercase text-[10px] tracking-widest text-right border-b border-slate-100">LEGACY</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.values(ops)
                        .filter(o => {
                          const nameMatches = !search || o.name.toLowerCase().includes(search.toLowerCase()) || o.login.toLowerCase().includes(search.toLowerCase());
                          const selectedMatches = selectedLogins.size === 0 || selectedLogins.has(o.login);
                          return nameMatches && selectedMatches;
                        })
                        .map(o => (
                        <tr key={o.login} className="border-b border-slate-50 hover:bg-slate-50/80 transition-colors group">
                          <td className="px-6 py-4">
                            <button onClick={() => setSelectedAgent(o)} className="font-bold text-slate-900 hover:text-blue-600 transition-colors text-left">
                              {o.name}
                            </button>
                          </td>
                          <td className="px-6 py-4 text-center font-mono text-[11px] text-slate-400 font-bold uppercase">
                            {o.login}
                          </td>
                          <td className="px-6 py-4 text-center text-slate-600 font-medium">
                            {fmtTime(o.planShift)}
                          </td>
                          <td className="px-6 py-4 text-center text-slate-500 font-medium">
                            {fmtTime(o.planLunch)}
                          </td>
                          <td className="px-6 py-4 text-center text-slate-500 font-medium">
                            {fmtTime(o.planBreak)}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <button 
                              className={`p-2 rounded-xl transition-all ${o.legacyPeriods?.length ? 'text-blue-600 bg-blue-50' : 'text-slate-300 hover:text-blue-600 hover:bg-slate-100'}`} 
                              onClick={() => setShowLegacy(o)}
                              title="Настройка исторических периодов"
                            >
                              <Icons.History />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Modals */}
      {selectedAgent && <AgentReportModal agent={selectedAgent} onClose={() => setSelectedAgent(null)} />}
      {showLegacy && <LegacyModal agent={showLegacy} onClose={() => setShowLegacy(null)} />}
      {editingDay && <EditDayModal result={editingDay} onClose={() => setEditingDay(null)} />}
      {showFilterModal && <FilterSpecialistsModal onClose={() => setShowFilterModal(false)} />}
      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
    </div>
  );
};

const App: React.FC = () => {
  return (
    <AppStoreProvider>
      <AppContent />
    </AppStoreProvider>
  );
};

export default App;
