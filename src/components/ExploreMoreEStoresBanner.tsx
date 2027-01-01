import React from 'react';
import {
  Store,
  ArrowRight,
  PlusCircle,
} from 'lucide-react';
import { EStore } from '../types';

interface ExploreMoreEStoresBannerProps {
  stores: EStore[];
  onExploreEStores: () => void;
  onRegisterStore?: () => void;
  onOpenStore: (store: EStore) => void;
}

export function formatLKR(amount: number): string {
  return 'Rs ' + Number(amount).toLocaleString('en-LK');
}

export const ExploreMoreEStoresBanner: React.FC<ExploreMoreEStoresBannerProps> = () => {
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 my-6">
      <div className="rounded-2xl bg-gradient-to-r from-[#0F172A] via-[#111827] to-[#064E3B] border border-emerald-500/20 px-5 sm:px-7 py-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-lg">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0 ring-1 ring-emerald-400/30">
            <Store className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-white tracking-tight">
              Run an online store in Sri Lanka?
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 mt-0.5 truncate">
              Open a storefront with direct checkout &amp; WhatsApp orders across all 25 districts.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <a
            href="/estores"
            target="_blank"
            rel="noopener noreferrer"
            title="Explore Sri Lankan E-Stores in New Tab"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer no-underline whitespace-nowrap"
          >
            <span>Explore E-Stores</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </a>

          <a
            href="/estore-register"
            target="_blank"
            rel="noopener noreferrer"
            title="Register your Sri Lankan online store in New Tab"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white ring-1 ring-white/15 font-semibold text-xs transition-colors cursor-pointer no-underline whitespace-nowrap"
          >
            <PlusCircle className="w-3.5 h-3.5 text-emerald-300" />
            <span>Register store</span>
          </a>
        </div>
      </div>
    </section>
  );
};
