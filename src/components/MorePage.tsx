import React from 'react';
import { motion } from 'motion/react';
import { User, ViewTab, LifeHubSectionId } from '../types';
import {
  User as UserIcon,
  Shield,
  KeyRound,
  LogOut,
  LayoutGrid,
  Sparkles,
  Heart,
  MessageCircle,
  MessageSquare,
  PlusCircle,
  Phone,
  HelpCircle,
  FileText,
  ShieldCheck,
  ChevronRight,
  UserCheck,
  Lock,
  Compass,
  ArrowLeft,
  Smartphone,
  Download,
  Sun,
  Store,
  Mail,
  MessageSquarePlus,
  BedDouble,
  Wrench,
  Briefcase,
  TrendingUp,
  Droplets,
  CakeSlice,
} from 'lucide-react';
import { DeviceSettingsPanel } from './DeviceSettingsPanel';
import { ThemeToggle } from './ThemeToggle';
import hotNewsIconImg from '../assets/images/hot_news_sri_lanka_icon_1794684230454.jpg';
import donateIcon3D from '../assets/images/donate_icon_3d_1794949597682.jpg';

interface MorePageProps {
  currentUser: User | null;
  isAdminLoggedIn: boolean;
  favoritesCount: number;
  onSelectTab: (tab: ViewTab) => void;
  onOpenUserAuth: () => void;
  onOpenAdminLogin: () => void;
  onOpenPostAd: () => void;
  onOpenAppStore?: () => void;
  onOpenChat: () => void;
  onChangePassword: () => void;
  onLogoutUser: () => void;
  onLogoutAdmin: () => void;
  onBackToHome: () => void;
  onOpenLifeHub?: (section?: LifeHubSectionId) => void;
  onToast?: (msg: string, type?: 'success' | 'info' | 'error') => void;
  onOpenPolicy?: (tab?: 'terms' | 'privacy' | 'cookies') => void;
}

export const MorePage: React.FC<MorePageProps> = ({
  currentUser,
  isAdminLoggedIn,
  favoritesCount,
  onSelectTab,
  onOpenUserAuth,
  onOpenAdminLogin,
  onOpenPostAd,
  onOpenAppStore,
  onOpenChat,
  onChangePassword,
  onLogoutUser,
  onLogoutAdmin,
  onBackToHome,
  onOpenLifeHub,
  onToast,
  onOpenPolicy,
}) => {
  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0C10] text-[#181920] dark:text-[#F8FAFC] pb-32 animate-in fade-in duration-200 transition-colors duration-200">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-white dark:bg-[#0C0E14] text-gray-900 dark:text-white shadow-xs border-b border-gray-200 dark:border-[#22242F] transition-colors">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToHome}
              className="p-1.5 -ml-2 rounded-xl text-gray-800 dark:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-6 h-6 stroke-[2.5]" />
            </button>
            <h1 className="font-extrabold text-lg sm:text-xl tracking-tight">More Options</h1>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle variant="compact" id="more-header-theme-toggle" />
            <span className="text-gray-300 dark:text-[#2D2F39]">|</span>
            <span className="text-xs text-[#FF5A36] font-bold">HUTA.LK</span>
          </div>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Quick Actions Panel */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="bg-white dark:bg-[#181920] border border-gray-200 dark:border-[#2D2F39] rounded-3xl p-5 sm:p-6 shadow-md dark:shadow-xl relative overflow-hidden transition-colors"
        >
          {/* Subtle ambient accent glow */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-[#FF5A36]/5 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col gap-3.5">
            {/* Top row: [Login / Register] [🟢 💬] [🛡️ Admin] */}
            <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
              {/* 1. Login / Register button */}
              {currentUser ? (
                <button
                  type="button"
                  id="more-panel-user-btn"
                  onClick={() => onSelectTab('user_dashboard')}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gray-50 dark:bg-[#22242E] hover:bg-gray-100 dark:hover:bg-[#2A2D3A] active:scale-95 text-gray-900 dark:text-white font-medium text-sm border border-gray-200 dark:border-[#333644] transition-all shadow-sm cursor-pointer group"
                >
                  <div className="w-5 h-5 rounded-full bg-[#FF5A36]/20 text-[#FF5A36] flex items-center justify-center font-bold text-xs">
                    {((currentUser.fullname || currentUser.username || (currentUser as any).name || 'User').trim().charAt(0) || 'U').toUpperCase()}
                  </div>
                  <span className="font-semibold text-gray-900 dark:text-white max-w-[130px] truncate">
                    {currentUser.fullname || currentUser.username}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  id="more-panel-login-btn"
                  onClick={onOpenUserAuth}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gray-50 dark:bg-[#22242E] hover:bg-gray-100 dark:hover:bg-[#2A2D3A] active:scale-95 text-gray-900 dark:text-white font-medium text-sm border border-gray-200 dark:border-[#333644] transition-all shadow-sm cursor-pointer group"
                >
                  <UserIcon className="w-4 h-4 text-[#FF5A36] group-hover:scale-110 transition-transform" />
                  <span className="font-semibold text-gray-900 dark:text-white">Login / Register</span>
                </button>
              )}

              {/* 2. Real-time Live Chat Button */}
              <button
                type="button"
                id="more-panel-chat-btn"
                onClick={onOpenChat}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gray-50 dark:bg-[#22242E] hover:bg-gray-100 dark:hover:bg-[#2A2D3A] active:scale-95 text-gray-900 dark:text-white font-medium text-sm border border-gray-200 dark:border-[#333644] transition-all shadow-sm cursor-pointer group"
                title="Open Real-time Live Chat"
              >
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                </span>
                <MessageSquare className="w-4 h-4 text-[#FF5A36] group-hover:scale-110 transition-transform" />
              </button>

              {/* 3. Administrator Portal Button (Only visible if Admin is already logged in) */}
              {isAdminLoggedIn && (
                <button
                  type="button"
                  id="more-panel-admin-btn"
                  onClick={() => onSelectTab('admin_dashboard')}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl font-medium text-sm border bg-emerald-950/40 border-emerald-500/40 text-emerald-400 hover:bg-emerald-900/40 transition-all shadow-sm cursor-pointer group"
                >
                  <Shield className="w-4 h-4 text-emerald-400 transition-transform group-hover:scale-110" />
                  <span className="font-semibold">Admin Panel</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                </button>
              )}
            </div>

            {/* Bottom row: [⊕ Post Ad] */}
            <div className="pt-0.5">
              <button
                type="button"
                id="more-panel-post-ad-btn"
                onClick={onOpenPostAd}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF5A36] hover:bg-[#E04826] active:scale-95 text-white font-extrabold text-sm shadow-[0_4px_16px_rgba(255,90,54,0.35)] hover:shadow-[0_6px_20px_rgba(255,90,54,0.5)] transition-all cursor-pointer"
              >
                <PlusCircle className="w-4 h-4 text-white stroke-[2.5]" />
                <span>Post Ad</span>
              </button>
            </div>
          </div>
        </motion.div>

        {/* Mobile App Download Card (Google Play & App Store) */}
        {onOpenAppStore && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
            className="bg-gradient-to-br from-[#12141A] via-[#1B1D25] to-[#12141A] text-white rounded-3xl p-5 sm:p-6 border border-[#2D2F39] shadow-xl relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-48 h-48 bg-[#FF5A36]/15 rounded-full blur-2xl pointer-events-none" />
            <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-[#FF5A36] text-white flex items-center justify-center font-black text-xl shadow-lg shadow-[#FF5A36]/30 shrink-0">
                  <Smartphone className="w-6 h-6" />
                </div>
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-bold uppercase tracking-wider text-[#FF5A36] mb-1">
                    <Sparkles className="w-2.5 h-2.5" />
                    Mobile App Ready
                  </div>
                  <h3 className="font-black text-base sm:text-lg text-white">
                    HUTA on Google Play & App Store
                  </h3>
                  <p className="text-xs text-gray-300 mt-0.5 max-w-md leading-relaxed">
                    Install directly to your home screen or download Google Play (.aab) and Apple App Store packages.
                  </p>
                </div>
              </div>

              <button
                type="button"
                id="more-open-app-store-btn"
                onClick={onOpenAppStore}
                className="shrink-0 flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF5A36] hover:bg-[#E04826] active:scale-95 text-white font-extrabold text-xs shadow-md transition-all cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Get App / Instructions</span>
              </button>
            </div>
          </motion.div>
        )}

        {/* 1. Account Status Card */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-100 shadow-sm"
        >
          {currentUser ? (
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-[#FF5A36]/15 text-[#FF5A36] flex items-center justify-center font-black text-xl shadow-inner">
                  {((currentUser.fullname || currentUser.username || (currentUser as any).name || 'User').trim().charAt(0) || 'U').toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-extrabold text-gray-900 text-base sm:text-lg">
                      {currentUser.fullname || currentUser.username}
                    </h2>
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                      <UserCheck className="w-3 h-3" />
                      Member
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">{currentUser.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onLogoutUser}
                className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-gray-100 text-gray-400 flex items-center justify-center font-bold">
                  <UserIcon className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="font-extrabold text-gray-900 text-base">Guest Visitor</h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Sign in to post ads, manage listings & chat with buyers
                  </p>
                </div>
              </div>
              <button
                type="button"
                id="more-member-login-btn"
                onClick={onOpenUserAuth}
                className="px-5 py-2.5 bg-[#FF5A36] hover:bg-[#E04826] text-white rounded-xl text-xs sm:text-sm font-bold shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <UserIcon className="w-4 h-4" />
                <span>Member Sign In / Register</span>
              </button>
            </div>
          )}
        </motion.div>

        {/* 2. ALL LOGINS SECTION (Requested by User: "inside more all login need to add") */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#FF5A36]" />
            <h3 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              Logins & Security Access
            </h3>
          </div>

          <div className="bg-white dark:bg-[#151822] rounded-3xl border border-gray-100 dark:border-[#252836] shadow-sm overflow-hidden divide-y divide-gray-100 dark:divide-[#252836]">
            {/* Member Login Item */}
            <button
              type="button"
              id="more-menu-member-login"
              onClick={onOpenUserAuth}
              className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-gray-50/80 dark:hover:bg-[#1C1F2B] transition-colors group cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-[#FF5A36] flex items-center justify-center group-hover:scale-105 transition-transform">
                  <UserIcon className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-900 dark:text-white group-hover:text-[#FF5A36] transition-colors">
                    {currentUser ? 'Member Account Profile' : 'Member Login & Register'}
                  </p>
                  <p className="text-xs text-gray-400 dark:text-gray-500">
                    {currentUser
                      ? `Logged in as @${currentUser.username}`
                      : 'Access your ads, favorites, and seller inquiries'}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-400 group-hover:translate-x-0.5 transition-transform" />
            </button>

            {/* Admin Controls - ONLY visible when Admin is logged in with password */}
            {isAdminLoggedIn && (
              <>
                <button
                  type="button"
                  id="more-menu-admin-dashboard"
                  onClick={() => onSelectTab('admin_dashboard')}
                  className="w-full px-5 py-4 flex items-center justify-between text-left bg-emerald-50/50 dark:bg-emerald-950/20 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors group cursor-pointer"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                      <LayoutGrid className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-emerald-900 dark:text-emerald-300">
                          Open Admin Control Dashboard
                        </p>
                        <span className="text-[10px] font-bold bg-emerald-200 dark:bg-emerald-800 text-emerald-900 dark:text-emerald-100 px-2 py-0.5 rounded-full">
                          Active
                        </span>
                      </div>
                      <p className="text-xs text-emerald-700 dark:text-emerald-400">
                        Edit all ad details, approve pending ads, feature listings, or delete items
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                </button>

                <button
                  type="button"
                  id="more-menu-change-admin-pass"
                  onClick={() => onSelectTab('admin_dashboard')}
                  className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-gray-50/80 dark:hover:bg-[#1C1F2B] transition-colors group cursor-pointer"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 flex items-center justify-center">
                      <Lock className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-gray-900 dark:text-white group-hover:text-[#FF5A36] transition-colors">
                        Change Admin Master Password
                      </p>
                      <p className="text-xs text-gray-400 dark:text-gray-500">
                        Update administrator credentials inside dashboard
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-400" />
                </button>
              </>
            )}

            {/* Member Password Change */}
            {currentUser && (
              <button
                type="button"
                id="more-menu-change-member-pass"
                onClick={onChangePassword}
                className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-gray-50/80 dark:hover:bg-[#1C1F2B] transition-colors group cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-gray-900 dark:text-white group-hover:text-[#FF5A36] transition-colors">
                      Change Member Password
                    </p>
                    <p className="text-xs text-gray-400 dark:text-gray-500">
                      Update your account security password
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-400" />
              </button>
            )}
          </div>
        </section>

        {/* 3. Multi-Page Navigation Sections */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#FF5A36]" />
            <h3 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              Explore Multi-Pages
            </h3>
          </div>

          <div className="bg-white dark:bg-[#151822] rounded-3xl border border-gray-100 dark:border-[#252836] shadow-sm overflow-hidden divide-y divide-gray-100 dark:divide-[#252836]">
            {/* All Categories Page */}
            <button
              type="button"
              id="more-menu-all-categories"
              onClick={() => onSelectTab('categories')}
              className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-gray-50/80 dark:hover:bg-[#1C1F2B] transition-colors group cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#0A2540] dark:text-blue-300 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <LayoutGrid className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-900 dark:text-white group-hover:text-[#FF5A36] transition-colors">
                    All Categories & Services Directory
                  </p>
                  <p className="text-xs text-gray-400 dark:text-gray-500">
                    Classifieds, automotive, cleaning, AC repair & professional services
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-400" />
            </button>

            {/* Sri Lanka E-Stores Directory (Opens in new tab) */}
            <a
              href="?tab=estore"
              target="_blank"
              rel="noopener noreferrer"
              id="more-menu-estore"
              className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-gray-50/80 dark:hover:bg-[#1C1F2B] transition-colors group cursor-pointer no-underline"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <Store className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-gray-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                      Sri Lanka E-Stores and Online Merchant Marketplace
                    </p>
                    <span className="text-[10px] font-black bg-emerald-500 text-white px-1.5 py-0.2 rounded-full uppercase tracking-wider">
                      New ↗
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 dark:text-gray-500">
                    Direct web stores, online boutiques & brand catalogs across Sri Lanka
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-400" />
            </a>

            {/* Sri Lanka Hot News — Live Feed */}
            <button
              type="button"
              id="more-menu-hot-news"
              onClick={() => onSelectTab('hot_news')}
              className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-gray-50/80 dark:hover:bg-[#1C1F2B] transition-colors group cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[#F8F9FA] dark:bg-[#191E2C] dark:bg-[radial-gradient(circle_at_center,rgba(216,223,235,0.92)_0%,rgba(122,135,156,0.58)_58%,rgba(25,30,44,0.98)_100%)] border border-gray-200 dark:border-white/10 overflow-hidden shrink-0 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <img
                    src={hotNewsIconImg}
                    alt="Sri Lanka Hot News"
                    className="w-full h-full object-cover dark:mix-blend-multiply dark:contrast-[1.06] dark:brightness-[1.05]"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-gray-900 dark:text-white group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors">
                      Sri Lanka Hot News — Live Feed
                    </p>
                    <span className="inline-flex items-center gap-1 text-[10px] font-black text-rose-600 dark:text-rose-400 uppercase tracking-wider">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                      Live
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 dark:text-gray-500">
                    Real-time Sri Lankan breaking news, business, sports & tech headlines
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-400" />
            </button>

            {/* Donate Sri Lanka — Hospitals & Urgent Causes */}
            <button
              type="button"
              id="more-menu-donate"
              onClick={() => onSelectTab('donate')}
              className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-gray-50/80 dark:hover:bg-[#1C1F2B] transition-colors group cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[#F8F9FA] dark:bg-[#191E2C] dark:bg-[radial-gradient(circle_at_center,rgba(216,223,235,0.92)_0%,rgba(122,135,156,0.58)_58%,rgba(25,30,44,0.98)_100%)] border border-gray-200 dark:border-white/10 overflow-hidden shrink-0 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <img
                    src={donateIcon3D}
                    alt="Donate Sri Lanka Hospitals and Causes"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover dark:mix-blend-multiply dark:contrast-[1.06] dark:brightness-[1.05]"
                  />
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-900 dark:text-white group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors">
                    Donate Sri Lanka — Hospitals &amp; Urgent Causes
                  </p>
                  <p className="text-xs text-gray-400 dark:text-gray-500">
                    Direct support for Apeksha, LRH, blood banks, children’s homes &amp; relief
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-400" />
            </button>

            {/* Looking For — Buyer Request Board */}
            <button
              type="button"
              id="more-menu-buyer-requests"
              onClick={() => onSelectTab('buyer_requests')}
              className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-gray-50/80 dark:hover:bg-[#1C1F2B] transition-colors group cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-[#FF5A36] flex items-center justify-center group-hover:scale-105 transition-transform">
                  <MessageSquarePlus className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-900 dark:text-white group-hover:text-[#FF5A36] transition-colors">
                    Looking For — Buyer Request Board
                  </p>
                  <p className="text-xs text-gray-400 dark:text-gray-500">
                    Post what you need with a budget or respond with seller offers
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-400" />
            </button>

            {/* HUTA in Events Page */}
            <button
              type="button"
              id="more-menu-huta-in"
              onClick={() => onSelectTab('huta_in')}
              className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-gray-50/80 dark:hover:bg-[#1C1F2B] transition-colors group cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-[#FF5A36] flex items-center justify-center group-hover:scale-105 transition-transform font-black text-xs">
                  IN
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-900 dark:text-white group-hover:text-[#FF5A36] transition-colors">
                    HUTA in — Events & Happenings
                  </p>
                  <p className="text-xs text-gray-400 dark:text-gray-500">
                    Exhibitions, CardCon, auto shows, food festivals & concerts
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-400" />
            </button>

            {/* Sri Lanka Everyday Hubs */}
            {[
              {
                id: 'boardings' as LifeHubSectionId,
                title: 'Boarding, Hostels & Roommates Finder',
                desc: 'Campus zones, student hostels, annexes & verified shared rooms',
                icon: BedDouble,
                color: 'bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400',
              },
              {
                id: 'services' as LifeHubSectionId,
                title: 'Skilled Services & Trades Directory',
                desc: 'Electricians, plumbers, AC techs, mechanics & tutors by district',
                icon: Wrench,
                color: 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400',
              },
              {
                id: 'jobs' as LifeHubSectionId,
                title: 'Sri Lanka & Foreign Jobs Board',
                desc: 'Local, remote IT & verified overseas jobs with LKR salary ranges',
                icon: Briefcase,
                color: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400',
              },
              {
                id: 'rates' as LifeHubSectionId,
                title: 'Daily Sri Lanka Rates (Fuel, Gold & FX)',
                desc: '22K/24K Gold per Pavan, Fuel, LP Gas, LKR exchange & market staples',
                icon: TrendingUp,
                color: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400',
              },
              {
                id: 'community' as LifeHubSectionId,
                title: 'Lost & Found + Urgent Blood Donor Board',
                desc: 'District alerts for missing IDs/pets & hospital blood requests',
                icon: Droplets,
                color: 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400',
              },
              {
                id: 'bakers' as LifeHubSectionId,
                title: 'Home Bakers, Catering & Event Vendors',
                desc: 'Wedding caterers, cake makers, kavum/kokis, decor & sound rentals',
                icon: CakeSlice,
                color: 'bg-orange-50 dark:bg-orange-950/40 text-[#FF5A36]',
              },
            ].map((hub) => {
              const Icon = hub.icon;
              return (
                <button
                  key={hub.id}
                  type="button"
                  id={`more-menu-hub-${hub.id}`}
                  onClick={() => {
                    if (onOpenLifeHub) {
                      onOpenLifeHub(hub.id);
                    } else {
                      onSelectTab('life_hub');
                    }
                  }}
                  className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-gray-50/80 dark:hover:bg-[#1C1F2B] transition-colors group cursor-pointer"
                >
                  <div className="flex items-center gap-3.5">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center group-hover:scale-105 transition-transform ${hub.color}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-gray-900 dark:text-white group-hover:text-[#FF5A36] transition-colors">
                        {hub.title}
                      </p>
                      <p className="text-xs text-gray-400 dark:text-gray-500">
                        {hub.desc}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-400" />
                </button>
              );
            })}

            {/* User Dashboard */}
            <button
              type="button"
              id="more-menu-user-dashboard"
              onClick={() => {
                if (!currentUser) {
                  onOpenUserAuth();
                } else {
                  onSelectTab('user_dashboard');
                }
              }}
              className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-gray-50/80 dark:hover:bg-[#1C1F2B] transition-colors group cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-violet-50 dark:bg-violet-950/40 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                  <LayoutGrid className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-900 dark:text-white group-hover:text-[#FF5A36] transition-colors">
                    My Advertisements Dashboard
                  </p>
                  <p className="text-xs text-gray-400 dark:text-gray-500">
                    Manage active ads, view analytics & edit listings
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-400" />
            </button>

            {/* Saved Favorites */}
            <button
              type="button"
              id="more-menu-saved-favorites"
              onClick={() => onSelectTab('user_dashboard')}
              className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-gray-50/80 dark:hover:bg-[#1C1F2B] transition-colors group cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-500 flex items-center justify-center">
                  <Heart className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-900 dark:text-white group-hover:text-[#FF5A36] transition-colors">
                    Saved Favorites ({favoritesCount})
                  </p>
                  <p className="text-xs text-gray-400 dark:text-gray-500">
                    Bookmarked listings you want to revisit
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-400" />
            </button>

            {/* Live Chat */}
            <button
              type="button"
              id="more-menu-live-chat"
              onClick={onOpenChat}
              className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-gray-50/80 dark:hover:bg-[#1C1F2B] transition-colors group cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-900 dark:text-white group-hover:text-[#FF5A36] transition-colors">
                    Live Chat & Messages
                  </p>
                  <p className="text-xs text-gray-400 dark:text-gray-500">
                    Real-time conversations with buyers and sellers
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-400" />
            </button>

            {/* Post Ad Button */}
            <button
              type="button"
              id="more-menu-post-ad"
              onClick={onOpenPostAd}
              className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-gray-50/80 dark:hover:bg-[#1C1F2B] transition-colors group cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-orange-100 dark:bg-orange-950/50 text-[#FF5A36] flex items-center justify-center">
                  <PlusCircle className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#FF5A36]">
                    Post a Free Advertisement
                  </p>
                  <p className="text-xs text-gray-400 dark:text-gray-500">
                    List items, vehicles, properties or services
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#FF5A36]" />
            </button>
          </div>
        </section>

        {/* 4. Appearance & Theme (Light / Dark Mode) */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Sun className="w-4 h-4 text-amber-500" />
            <h3 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              Website Theme & Appearance
            </h3>
          </div>

          <div className="bg-white dark:bg-[#151822] rounded-3xl border border-gray-100 dark:border-[#252836] p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Sun className="w-5 h-5 fill-current" />
              </div>
              <div>
                <p className="text-sm font-bold text-gray-900 dark:text-white">
                  Light Mode & Dark Mode
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  Instant 1-tap theme switching across all devices
                </p>
              </div>
            </div>
            <ThemeToggle variant="segmented" id="more-page-theme-segmented" />
          </div>
        </section>

        {/* 4. Mobile, Tab & Web Page Settings */}
        <section className="space-y-3">
          <DeviceSettingsPanel onToast={onToast} />
        </section>

        {/* 5. Help & Support */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-gray-400" />
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">
              Help & Customer Support
            </h3>
          </div>

          <div className="bg-white dark:bg-[#151822] rounded-3xl border border-gray-100 dark:border-[#252836] shadow-sm overflow-hidden divide-y divide-gray-100 dark:divide-[#252836]">
            <a
              href="https://wa.me/94775260765"
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-4 flex items-center justify-between hover:bg-gray-50/80 dark:hover:bg-[#1C1F2B] transition-colors group cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shadow-xs">
                  <Phone className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-900 dark:text-white group-hover:text-emerald-600 transition-colors">
                    24/7 WhatsApp Support
                  </p>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">+94 77 526 0765 • Click to chat</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-400 group-hover:translate-x-0.5 transition-transform" />
            </a>

            <a
              href="tel:+94775260765"
              className="px-5 py-4 flex items-center justify-between hover:bg-gray-50/80 dark:hover:bg-[#1C1F2B] transition-colors group cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shadow-xs">
                  <Phone className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-900 dark:text-white group-hover:text-blue-600 transition-colors">
                    Direct Phone Hotline
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">+94 77 526 0765 • Tap to call</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-400 group-hover:translate-x-0.5 transition-transform" />
            </a>

            <a
              href="mailto:support@huta.lk"
              className="px-5 py-4 flex items-center justify-between hover:bg-gray-50/80 dark:hover:bg-[#1C1F2B] transition-colors group cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-[#FF5A36] flex items-center justify-center shadow-xs">
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-900 dark:text-white group-hover:text-[#FF5A36] transition-colors">
                    Official Support Email
                  </p>
                  <p className="text-xs text-[#FF5A36] font-medium">support@huta.lk • Inquiries, Safety & Disputes</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-400 group-hover:translate-x-0.5 transition-transform" />
            </a>

            <button
              type="button"
              onClick={() => onOpenPolicy?.('terms')}
              className="w-full px-5 py-4 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-white/5 transition-colors cursor-pointer text-left"
            >
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-gray-400" />
                <span>Terms of Service, Privacy & Cookie Policy</span>
              </div>
              <div className="flex items-center gap-1.5 text-gray-400">
                <span className="text-[11px]">Draft v1.0</span>
                <ChevronRight className="w-4 h-4" />
              </div>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
