import React from 'react';
import {
  BedDouble,
  Wrench,
  Briefcase,
  TrendingUp,
  Droplets,
  CakeSlice,
  ArrowRight,
} from 'lucide-react';
import { LifeHubSectionId } from '../types';

export interface LifeHubQuickStripProps {
  onOpenSection: (section: LifeHubSectionId) => void;
  containerClassName?: string;
}

interface QuickHubTile {
  id: LifeHubSectionId;
  title: string;
  subtitle: string;
  cta: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
}

const QUICK_HUB_TILES: QuickHubTile[] = [
  {
    id: 'boardings',
    title: 'Boarding & Roommates',
    subtitle: 'Campus hostels, annexes & shared rooms',
    cta: 'Find stays',
    icon: BedDouble,
    accentClass: 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300',
  },
  {
    id: 'services',
    title: 'Skilled Services',
    subtitle: 'Electricians, plumbers, AC & tutors',
    cta: 'Hire pros',
    icon: Wrench,
    accentClass: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300',
  },
  {
    id: 'jobs',
    title: 'SL & Foreign Jobs',
    subtitle: 'Local, remote IT & verified overseas',
    cta: 'Browse roles',
    icon: Briefcase,
    accentClass: 'bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300',
  },
  {
    id: 'rates',
    title: 'Daily SL Rates',
    subtitle: 'Fuel, 22K gold pavan, FX & market',
    cta: 'Check rates',
    icon: TrendingUp,
    accentClass: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  },
  {
    id: 'alerts',
    title: 'Lost & Found · Blood',
    subtitle: 'Urgent hospital donors & lost NICs',
    cta: 'Open board',
    icon: Droplets,
    accentClass: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300',
  },
  {
    id: 'catering',
    title: 'Bakers & Catering',
    subtitle: 'Custom cakes, kavum, halal & decor',
    cta: 'Explore menus',
    icon: CakeSlice,
    accentClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  },
];

export const LifeHubQuickStrip: React.FC<LifeHubQuickStripProps> = ({
  onOpenSection,
  containerClassName = 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 my-6 sm:my-8',
}) => {
  return (
    <section
      aria-label="Sri Lanka Daily Services and Community Hubs"
      className={containerClassName}
    >
      <div className="bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-3xl p-4 sm:p-6 shadow-xs transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-4 sm:mb-5">
          <div>
            <p className="text-xs font-semibold text-[#FF5A36]">
              Sri Lanka Everyday Hubs
            </p>
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-gray-900 dark:text-white [text-wrap:balance]">
              Boardings, Skilled Trades, Jobs, Daily Rates, Blood & Catering
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onOpenSection('boardings')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF5A36] hover:text-[#E04826] transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap shrink-0"
          >
            <span>Open Full Sri Lanka Hub</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {QUICK_HUB_TILES.map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.id}
                type="button"
                onClick={() => onOpenSection(tile.id)}
                className="group flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-gray-200/80 dark:border-white/10 bg-[#F9FAFB] dark:bg-[#191D2B] hover:border-[#FF5A36] dark:hover:border-[#FF5A36] hover:bg-white dark:hover:bg-[#1E2334] text-left transition-all cursor-pointer active:scale-[0.99]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${tile.accentClass}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-gray-900 dark:text-white truncate group-hover:text-[#FF5A36] transition-colors">
                      {tile.title}
                    </div>
                    <div className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">
                      {tile.subtitle}
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 group-hover:text-[#FF5A36] whitespace-nowrap shrink-0 flex items-center gap-1">
                  <span>{tile.cta}</span>
                  <ArrowRight className="w-3 h-3" />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
