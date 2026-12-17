import React, { useState } from 'react';
import { Calendar, momentLocalizer, Views } from 'react-big-calendar';
import moment from 'moment';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import * as Lucide from 'lucide-react';

const localizer = momentLocalizer(moment);

export interface LogisticsEvent {
  id: string;
  title: string; // Nopol/Driver
  material: string; // Beras Premium dll
  tons: number;
  start: Date;
  end: Date;
}

interface TradingCalendarProps {
  state?: any;
  setState?: React.Dispatch<React.SetStateAction<any>>;
}

function parseEvents(raw: any[]): LogisticsEvent[] {
  return raw.map((ev: any) => ({
    ...ev,
    start: new Date(ev.start),
    end: new Date(ev.end),
  }));
}

const CalendarEvent: React.FC<{ event: LogisticsEvent }> = ({ event }) => (
  <div className="p-1">
    <div className="font-bold text-xs truncate">{event.title}</div>
    <div className="text-[10px] truncate opacity-90">
      {event.material} ({event.tons} Ton)
    </div>
  </div>
);

const CALENDAR_COMPONENTS = {
  event: CalendarEvent,
};

export default function TradingCalendar({ state, setState }: TradingCalendarProps) {
  const [events, setEvents] = useState<LogisticsEvent[]>(() => {
    if (Array.isArray(state?.logisticsEvents) && state.logisticsEvents.length > 0) {
      return parseEvents(state.logisticsEvents);
    }
    try {
      const saved = localStorage.getItem('rf_logistics_events');
      if (saved) {
        return parseEvents(JSON.parse(saved));
      }
    } catch {
      // ignore corrupted storage
    }
    return [
      {
        id: '1',
        title: 'B 1234 CD / Budi',
        material: 'Beras Premium',
        tons: 10,
        start: new Date(),
        end: new Date(),
      },
    ];
  });

  React.useEffect(() => {
    if (Array.isArray(state?.logisticsEvents) && state.logisticsEvents.length > 0) {
      setEvents(parseEvents(state.logisticsEvents));
    }
  }, [state?.logisticsEvents]);
  const [showModal, setShowModal] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());

  const [nopol, setNopol] = useState('');
  const [driver, setDriver] = useState('');
  const [material, setMaterial] = useState('Beras Premium');
  const [tons, setTons] = useState(0);

  const handleSelectSlot = (slotInfo: { start: Date; end: Date }) => {
    setSelectedDate(slotInfo.start);
    setShowModal(true);
  };

  const handleSaveEvent = () => {
    if (!nopol || !driver || tons <= 0) return alert('Lengkapi data pengiriman!');

    const newEvent: LogisticsEvent = {
      id: Date.now().toString(),
      title: `${nopol.toUpperCase()} / ${driver}`,
      material,
      tons,
      start: selectedDate,
      end: selectedDate,
    };

    const nextEvents = [...events, newEvent];
    setEvents(nextEvents);
    const serialized = nextEvents.map((ev) => ({
      ...ev,
      start: ev.start instanceof Date ? ev.start.toISOString() : ev.start,
      end: ev.end instanceof Date ? ev.end.toISOString() : ev.end,
    }));
    try {
      localStorage.setItem('rf_logistics_events', JSON.stringify(serialized));
    } catch {
      // Ignore storage write errors
    }
    if (setState) {
      setState((prev: any) => ({ ...prev, logisticsEvents: serialized }));
    }
    setShowModal(false);

    setNopol('');
    setDriver('');
    setTons(0);
    setMaterial('Beras Premium');
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-lg border border-neutral-border dark:border-slate-800 shadow-sm overflow-hidden flex flex-col h-[640px] w-full relative">
      <div className="px-6 py-4 border-b border-neutral-border dark:border-slate-800 bg-neutral-50/70 dark:bg-slate-800/40 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Lucide.CalendarDays className="w-5 h-5 text-brand-700 dark:text-brand-400" />
            Jadwal Pengiriman (Logistics)
          </h3>
          <p className="text-caption text-subtext-color dark:text-slate-400 mt-0.5">
            Kelola jadwal muat dan bongkar armada pengiriman.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setSelectedDate(new Date());
            setShowModal(true);
          }}
          className="bg-brand-800 hover:bg-brand-900 text-white px-4 py-2 rounded-md font-bold text-caption-bold transition-colors flex items-center gap-1.5 shadow-sm"
        >
          <Lucide.Plus className="w-4 h-4" /> Tambah Jadwal
        </button>
      </div>

      <div className="flex-1 p-5 overflow-x-auto overflow-y-hidden custom-scrollbar">
        <div className="h-full min-w-[700px] calendar-wrapper">
          <Calendar
            localizer={localizer}
            events={events}
            startAccessor="start"
            endAccessor="end"
            views={[Views.MONTH, Views.AGENDA]}
            defaultView={Views.MONTH}
            selectable
            onSelectSlot={handleSelectSlot}
            components={CALENDAR_COMPONENTS}
            className="font-sans"
          />
        </div>
      </div>

      <style>{`
        .calendar-wrapper .rbc-calendar { border-radius: 10px; overflow: hidden; border: 1px solid #e2e8f0; background: #ffffff; color: #0f172a; }
        .calendar-wrapper .rbc-header { padding: 10px; font-weight: 700; color: #475569; background-color: #f8fafc; border-bottom: 1px solid #e2e8f0; text-transform: uppercase; letter-spacing: 0.06em; font-size: 11px; }
        .calendar-wrapper .rbc-month-view { border: none; }
        .calendar-wrapper .rbc-day-bg + .rbc-day-bg { border-left: 1px solid #f1f5f9; }
        .calendar-wrapper .rbc-month-row + .rbc-month-row { border-top: 1px solid #f1f5f9; }
        .calendar-wrapper .rbc-event { background-color: #065f46; border: none; border-radius: 6px; font-family: 'Plus Jakarta Sans', sans-serif; transition: background-color 0.15s; }
        .calendar-wrapper .rbc-event:hover { background-color: #064e3b; }
        .calendar-wrapper .rbc-today { background-color: #ecfdf5; }
        .calendar-wrapper .rbc-toolbar { margin-bottom: 12px; gap: 8px; }
        .calendar-wrapper .rbc-toolbar button { border-radius: 8px; font-weight: 600; color: #475569; border-color: #e2e8f0; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 13px; }
        .calendar-wrapper .rbc-toolbar button.rbc-active { background-color: #065f46; color: white; border-color: #065f46; }
        .calendar-wrapper .rbc-toolbar button:hover:not(.rbc-active) { background-color: #f1f5f9; }

        .dark .calendar-wrapper .rbc-calendar { border-color: #1e293b; background: #0f172a; color: #e2e8f0; }
        .dark .calendar-wrapper .rbc-header { color: #94a3b8; background-color: #1e293b; border-bottom-color: #334155; border-left-color: #334155; }
        .dark .calendar-wrapper .rbc-day-bg + .rbc-day-bg { border-left-color: #1e293b; }
        .dark .calendar-wrapper .rbc-month-row + .rbc-month-row { border-top-color: #1e293b; }
        .dark .calendar-wrapper .rbc-off-range-bg { background-color: #0b1220; }
        .dark .calendar-wrapper .rbc-off-range { color: #475569; }
        .dark .calendar-wrapper .rbc-today { background-color: rgba(6, 95, 70, 0.25); }
        .dark .calendar-wrapper .rbc-toolbar-label { color: #f8fafc; font-weight: 700; }
        .dark .calendar-wrapper .rbc-toolbar button { color: #cbd5e1; background-color: #1e293b; border-color: #334155; }
        .dark .calendar-wrapper .rbc-toolbar button.rbc-active { background-color: #059669; color: #ffffff; border-color: #059669; }
        .dark .calendar-wrapper .rbc-toolbar button:hover:not(.rbc-active) { background-color: #334155; color: #ffffff; }
        .dark .calendar-wrapper .rbc-agenda-view table.rbc-agenda-table { border-color: #1e293b; color: #e2e8f0; }
        .dark .calendar-wrapper .rbc-agenda-view table.rbc-agenda-table thead > tr > th,
        .dark .calendar-wrapper .rbc-agenda-view table.rbc-agenda-table tbody > tr > td { border-color: #1e293b; }
      `}</style>

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-900 border border-neutral-border dark:border-slate-800 rounded-lg p-6 w-full max-w-md shadow-lg animate-fade-up">
            <div className="flex justify-between items-center mb-5">
              <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white">
                Buat Jadwal Pengiriman
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
              >
                <Lucide.X className="w-5 h-5" />
              </button>
            </div>

            <div className="mb-5 px-4 py-3 bg-brand-50 dark:bg-brand-900/30 text-brand-800 dark:text-brand-300 rounded-md border border-brand-200 dark:border-brand-800 flex items-center gap-2.5 text-body-bold">
              <Lucide.Calendar className="w-4 h-4 text-brand-600 dark:text-brand-400" />
              <span>{moment(selectedDate).format('dddd, DD MMMM YYYY')}</span>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                    Plat Nopol
                  </label>
                  <input
                    value={nopol}
                    onChange={(e) => setNopol(e.target.value)}
                    placeholder="B 1234 CD"
                    className="w-full h-11 px-3 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-bold uppercase text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                    Nama Supir
                  </label>
                  <input
                    value={driver}
                    onChange={(e) => setDriver(e.target.value)}
                    placeholder="Budi"
                    className="w-full h-11 px-3 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-semibold text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Barang (Material)
                </label>
                <select
                  value={material}
                  onChange={(e) => setMaterial(e.target.value)}
                  className="w-full h-11 px-3 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-semibold text-slate-900 dark:text-white"
                >
                  <option value="Beras Premium">Beras Premium</option>
                  <option value="Beras Medium">Beras Medium</option>
                  <option value="Beras Patah (Broken)">Beras Patah (Broken)</option>
                  <option value="Menir">Menir</option>
                  <option value="Katul">Katul</option>
                </select>
              </div>

              <div>
                <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Jumlah (Ton)
                </label>
                <input
                  type="number"
                  value={tons || ''}
                  onChange={(e) => setTons(Number(e.target.value))}
                  placeholder="10"
                  className="w-full h-11 px-3 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-mono font-bold tabular-nums text-brand-700 dark:text-brand-400"
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="flex-1 h-11 bg-neutral-100 hover:bg-neutral-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold rounded-md transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveEvent}
                className="flex-1 h-11 bg-brand-800 hover:bg-brand-900 text-white font-bold rounded-md shadow-sm transition-colors"
              >
                Simpan Jadwal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
