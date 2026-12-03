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
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 my-4">
      <div className="rounded-2xl bg-[#11141E] text-white border border-white/10 shadow-xs px-4 sm:px-6 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Left: Clean Tag & Copy */}
        <div className="flex items-center gap-3 min-w-0 flex-1 flex-wrap sm:flex-nowrap">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 text-xs font-semibold shrink-0 border border-emerald-400/25">
            <Store className="w-3.5 h-3.5" />
            <span>E-Store</span>
          </span>

          <div className="flex items-center gap-2 min-w-0 flex-1 truncate text-xs sm:text-sm">
            <span className="font-semibold text-white truncate">
              Got an Online Store in Sri Lanka?{' '}
              <span className="text-emerald-400 font-bold">
                Sell &amp; Showcase Direct
              </span>
            </span>
            <span className="hidden xl:inline text-xs text-gray-400 truncate">
              · Direct checkout &amp; WhatsApp orders across all 25 districts
            </span>
          </div>
        </div>

        {/* Right: Actions (Opens in new tab) */}
        <div className="flex items-center gap-2 shrink-0">
          <a
            href="/estores"
            target="_blank"
            rel="noopener noreferrer"
            title="Explore Sri Lankan E-Stores in New Tab"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-2xs transition-colors cursor-pointer no-underline whitespace-nowrap"
          >
            <Store className="w-3.5 h-3.5" />
            <span>Explore E-Stores ↗</span>
            <ArrowRight className="w-3 h-3" />
          </a>

          <a
            href="/estore-register"
            target="_blank"
            rel="noopener noreferrer"
            title="Register your Sri Lankan online store in New Tab"
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-xs border border-white/15 transition-colors cursor-pointer no-underline whitespace-nowrap"
          >
            <PlusCircle className="w-3.5 h-3.5 text-emerald-400" />
            <span>+ Register ↗</span>
          </a>
        </div>
      </div>
    </section>
  );
};
