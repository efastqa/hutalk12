import React, { useState, useEffect, useRef } from 'react';
import {
  Bell,
  BellRing,
  CheckCheck,
  Trash2,
  X,
  Search,
  CheckCircle2,
  AlertCircle,
  Send,
  ExternalLink,
} from 'lucide-react';
import {
  AppNotification,
  NotificationPrefs,
  SavedSearchAlert,
  NOTIFICATIONS_UPDATED_EVENT,
  isPushSupported,
  getNotificationPermission,
  requestPushPermission,
  getNotificationPrefs,
  saveNotificationPrefs,
  getSavedSearches,
  removeSavedSearch,
  getNotifications,
  addNotification,
  markNotificationRead,
  markAllNotificationsRead,
  clearNotifications,
  sendBrowserPush,
} from '../services/notifications';
import { formatModernTimeAgo } from '../utils/timeUtils';

interface NotificationCenterProps {
  onOpenListingById?: (listingId: string) => void;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({ onOpenListingById }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<'alerts' | 'searches'>('alerts');
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermission()
  );
  const [prefs, setPrefs] = useState<NotificationPrefs>(() => getNotificationPrefs());
  const [savedSearches, setSavedSearches] = useState<SavedSearchAlert[]>(() => getSavedSearches());
  const [notifications, setNotifications] = useState<AppNotification[]>(() => getNotifications());
  const [statusMessage, setStatusMessage] = useState('');
  const [isRequesting, setIsRequesting] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const syncFromStorage = () => {
    setPermission(getNotificationPermission());
    setPrefs(getNotificationPrefs());
    setSavedSearches(getSavedSearches());
    setNotifications(getNotifications());
  };

  useEffect(() => {
    const onUpdated = () => syncFromStorage();
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, onUpdated);
    window.addEventListener('storage', onUpdated);
    return () => {
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, onUpdated);
      window.removeEventListener('storage', onUpdated);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleEnablePush = async () => {
    setIsRequesting(true);
    setStatusMessage('');
    try {
      const result = await requestPushPermission();
      setPermission(result);
      if (result === 'granted') {
        setStatusMessage('Push alerts enabled on this device.');
        await sendBrowserPush('HUTA.lk Alerts Enabled', 'You will now get instant alerts for saved searches and ad approvals.', {
          tag: 'huta-welcome',
        });
      } else if (result === 'denied') {
        setStatusMessage('Notifications are blocked in your browser settings.');
      } else if (result === 'unsupported') {
        setStatusMessage('This browser does not support push notifications.');
      }
    } finally {
      setIsRequesting(false);
    }
  };

  const handleTogglePref = (key: 'savedSearchAlerts' | 'adApprovals') => {
    const next: NotificationPrefs = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    saveNotificationPrefs(next);
  };

  const handleSendTestAlert = async () => {
    setStatusMessage('');
    const title = 'HUTA.lk Test Alert';
    const body = 'Your saved search and ad approval notifications are working.';
    addNotification({ title, body, type: 'system' });
    const pushed = await sendBrowserPush(title, body, { tag: 'huta-test' });
    if (pushed) {
      setStatusMessage('Test alert sent to your inbox and device.');
    } else if (permission === 'granted') {
      setStatusMessage('Added to your inbox. Check browser notification settings if no banner appeared.');
    } else {
      setStatusMessage('Added to your inbox. Enable push alerts above for device popups.');
    }
  };

  const handleNotificationClick = (item: AppNotification) => {
    markNotificationRead(item.id);
    if (item.listingId && onOpenListingById) {
      onOpenListingById(item.listingId);
      setIsOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        id="nav-notifications-btn"
        onClick={() => {
          syncFromStorage();
          setIsOpen((prev) => !prev);
        }}
        className="relative p-2 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
        aria-label="Notifications and Saved Search Alerts"
        title="Notifications & Saved Searches"
      >
        {permission === 'granted' ? (
          <BellRing className="w-4 h-4 text-[#FF5A36]" />
        ) : (
          <Bell className="w-4 h-4" />
        )}
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#FF5A36] text-white text-[10px] font-extrabold flex items-center justify-center leading-none shadow-xs">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="fixed sm:absolute right-3 left-3 sm:left-auto sm:right-0 top-16 sm:top-full sm:mt-2 sm:w-[360px] max-h-[80vh] flex flex-col rounded-2xl bg-white dark:bg-[#141722] border border-gray-200 dark:border-white/10 shadow-2xl z-50 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-white/10">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#FF5A36]" />
              <h3 className="text-sm font-extrabold text-gray-900 dark:text-white">
                Alerts & Notifications
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer"
              aria-label="Close notifications"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Push Permission Bar */}
          <div className="px-4 py-3 bg-gray-50/90 dark:bg-[#1B1F2E]/80 border-b border-gray-100 dark:border-white/10 space-y-2.5">
            {!isPushSupported() ? (
              <div className="flex items-center gap-2 text-[11px] text-gray-600 dark:text-gray-300">
                <AlertCircle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>In-app alerts are active. Browser push is not supported on this device.</span>
              </div>
            ) : permission === 'granted' ? (
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Push Alerts Active
                </span>
                <button
                  type="button"
                  onClick={handleSendTestAlert}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-[#141722] border border-gray-200 dark:border-white/10 text-[11px] font-bold text-gray-700 dark:text-gray-200 hover:border-[#FF5A36]/50 cursor-pointer"
                >
                  <Send className="w-3 h-3 text-[#FF5A36]" />
                  Send Test Alert
                </button>
              </div>
            ) : permission === 'denied' ? (
              <div className="space-y-1.5">
                <div className="flex items-start gap-2 text-[11px] text-red-600 dark:text-red-400">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>Push alerts are blocked in your browser. Enable them in site settings for instant popups.</span>
                </div>
                <button
                  type="button"
                  onClick={handleSendTestAlert}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-[#141722] border border-gray-200 dark:border-white/10 text-[11px] font-bold text-gray-700 dark:text-gray-200 hover:border-[#FF5A36]/50 cursor-pointer"
                >
                  <Send className="w-3 h-3 text-[#FF5A36]" />
                  Send In-App Test Alert
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] text-gray-600 dark:text-gray-300 leading-snug">
                  Get instant alerts for saved searches & ad approvals.
                </div>
                <button
                  type="button"
                  disabled={isRequesting}
                  onClick={handleEnablePush}
                  className="px-3 py-1.5 rounded-xl bg-[#FF5A36] hover:bg-[#E04826] text-white text-[11px] font-bold shrink-0 cursor-pointer disabled:opacity-60 shadow-xs"
                >
                  {isRequesting ? 'Enabling...' : 'Enable Push'}
                </button>
              </div>
            )}

            {/* Quick Preference Toggles */}
            <div className="flex items-center gap-3 pt-0.5 text-[11px] font-semibold text-gray-700 dark:text-gray-300">
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={prefs.savedSearchAlerts}
                  onChange={() => handleTogglePref('savedSearchAlerts')}
                  className="accent-[#FF5A36] rounded cursor-pointer"
                />
                <span>Saved Search Matches</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={prefs.adApprovals}
                  onChange={() => handleTogglePref('adApprovals')}
                  className="accent-[#FF5A36] rounded cursor-pointer"
                />
                <span>Ad Approvals</span>
              </label>
            </div>

            {statusMessage && (
              <p className="text-[11px] font-semibold text-[#FF5A36]">{statusMessage}</p>
            )}
          </div>

          {/* Tabs */}
          <div className="flex items-center border-b border-gray-100 dark:border-white/10 px-2 pt-1.5 gap-1">
            <button
              type="button"
              onClick={() => setActiveSection('alerts')}
              className={`flex-1 py-2 text-xs font-bold rounded-t-xl transition-colors cursor-pointer ${
                activeSection === 'alerts'
                  ? 'text-[#FF5A36] border-b-2 border-[#FF5A36]'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
              }`}
            >
              Recent Alerts ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('searches')}
              className={`flex-1 py-2 text-xs font-bold rounded-t-xl transition-colors cursor-pointer ${
                activeSection === 'searches'
                  ? 'text-[#FF5A36] border-b-2 border-[#FF5A36]'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
              }`}
            >
              Saved Searches ({savedSearches.length})
            </button>
          </div>

          {/* Body */}
          <div className="overflow-y-auto flex-1 max-h-[340px]">
            {activeSection === 'alerts' ? (
              notifications.length === 0 ? (
                <div className="py-10 px-4 text-center space-y-2">
                  <Bell className="w-8 h-8 text-gray-300 dark:text-gray-600 mx-auto" />
                  <p className="text-xs font-bold text-gray-700 dark:text-gray-300">No alerts yet</p>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">
                    Save any search to get notified when matching ads go live.
                  </p>
                  <button
                    type="button"
                    onClick={handleSendTestAlert}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/15 text-[11px] font-bold text-gray-800 dark:text-gray-200 cursor-pointer mt-1"
                  >
                    <Send className="w-3 h-3 text-[#FF5A36]" />
                    Send Test Alert
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-gray-100 dark:divide-white/5">
                  {notifications.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNotificationClick(item)}
                      className={`w-full text-left px-4 py-3 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors cursor-pointer flex items-start gap-2.5 ${
                        item.read ? 'opacity-75' : 'bg-[#FF5A36]/[0.04] dark:bg-[#FF5A36]/[0.08]'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                          item.read ? 'bg-gray-300 dark:bg-gray-600' : 'bg-[#FF5A36]'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-bold text-gray-900 dark:text-white leading-snug">
                            {item.title}
                          </p>
                          {item.listingId && (
                            <ExternalLink className="w-3 h-3 text-gray-400 shrink-0 mt-0.5" />
                          )}
                        </div>
                        <p className="text-[11px] text-gray-600 dark:text-gray-300 mt-0.5 line-clamp-2">
                          {item.body}
                        </p>
                        <p className="text-[10px] text-gray-400 mt-1">
                          {formatModernTimeAgo(item.createdAt)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )
            ) : savedSearches.length === 0 ? (
              <div className="py-10 px-4 text-center space-y-2">
                <Search className="w-8 h-8 text-gray-300 dark:text-gray-600 mx-auto" />
                <p className="text-xs font-bold text-gray-700 dark:text-gray-300">No saved searches</p>
                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                  Tap "Save Search" above the marketplace listings to track categories, districts, or keywords.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-white/5">
                {savedSearches.map((s) => (
                  <div
                    key={s.id}
                    className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-gray-50 dark:hover:bg-white/5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                        {s.searchTerm ? `"${s.searchTerm}"` : s.category === 'All' ? 'All Ads' : s.category}
                      </p>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                        {s.category} · {s.district}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeSavedSearch(s.id)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer shrink-0"
                      title="Remove saved search"
                      aria-label="Remove saved search"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer actions for Recent Alerts */}
          {activeSection === 'alerts' && notifications.length > 0 && (
            <div className="px-4 py-2 border-t border-gray-100 dark:border-white/10 bg-gray-50/70 dark:bg-[#1B1F2E]/50 flex items-center justify-between text-[11px] font-bold">
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="inline-flex items-center gap-1 text-gray-700 dark:text-gray-300 hover:text-[#FF5A36] cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
              <button
                type="button"
                onClick={clearNotifications}
                className="inline-flex items-center gap-1 text-gray-500 hover:text-red-600 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
