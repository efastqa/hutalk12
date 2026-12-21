import React, { useState, useEffect, useCallback } from 'react';
import {
  MessageCircle,
  CheckCircle2,
  XCircle,
  AlertCircle,
  RefreshCw,
  Send,
  Copy,
  Check,
  Webhook,
  ShieldCheck,
  Inbox,
  FileText,
  Clock,
  Loader2,
} from 'lucide-react';
import { api } from '../services/api';
import { WhatsAppCloudStatus } from '../types';
import { formatModernTimeAgo } from '../utils/timeUtils';

interface AdminWhatsAppCloudProps {
  onToast?: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const AdminWhatsAppCloud: React.FC<AdminWhatsAppCloudProps> = ({ onToast }) => {
  const [status, setStatus] = useState<WhatsAppCloudStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Test dispatch form
  const [testPhone, setTestPhone] = useState('');
  const [testType, setTestType] = useState<'template' | 'text'>('template');
  const [templateName, setTemplateName] = useState('hello_world');
  const [languageCode, setLanguageCode] = useState('en_US');
  const [testMessage, setTestMessage] = useState(
    'Hello from HUTA.lk! Your WhatsApp Business Cloud API integration is live.'
  );
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);

  const [activeLogTab, setActiveLogTab] = useState<'outbound' | 'inbound'>('outbound');
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  const webhookCallbackUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${status?.webhookPath || '/api/webhooks/whatsapp'}`
      : 'https://www.huta.lk/api/webhooks/whatsapp';

  const loadStatus = useCallback(async (showSpinner = false) => {
    if (showSpinner) setIsRefreshing(true);
    setLoadError('');
    try {
      const data = await api.getWhatsAppStatus();
      setStatus(data);
    } catch (err: any) {
      setLoadError(err?.message || 'Unable to load WhatsApp Business Cloud API status.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadStatus(false);
  }, [loadStatus]);

  const handleCopyWebhook = async () => {
    try {
      await navigator.clipboard.writeText(webhookCallbackUrl);
      setCopiedWebhook(true);
      onToast?.('Webhook callback URL copied!', 'success');
      window.setTimeout(() => setCopiedWebhook(false), 2000);
    } catch {
      onToast?.('Could not copy URL automatically.', 'error');
    }
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testPhone.trim()) {
      setTestResult({ ok: false, text: 'Enter a recipient WhatsApp phone number (e.g. 0771234567 or 94771234567).' });
      return;
    }

    setIsSendingTest(true);
    setTestResult(null);
    try {
      const res = await api.testWhatsAppCloud({
        phone: testPhone.trim(),
        type: testType,
        templateName: testType === 'template' ? templateName.trim() : undefined,
        languageCode: testType === 'template' ? languageCode.trim() : undefined,
        message: testType === 'text' ? testMessage.trim() : undefined,
      });
      setTestResult({ ok: true, text: res.details || 'Message accepted by Meta Cloud API.' });
      onToast?.('WhatsApp test message sent!', 'success');
      await loadStatus(false);
    } catch (err: any) {
      const msg = err?.message || 'Failed to send WhatsApp test message.';
      setTestResult({ ok: false, text: msg });
      onToast?.(msg, 'error');
      await loadStatus(false);
    } finally {
      setIsSendingTest(false);
    }
  };

  const renderStatusBadge = (st: string) => {
    switch (st) {
      case 'read':
        return 'bg-sky-100 text-sky-800 border-sky-200';
      case 'delivered':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'sent':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'failed':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-amber-100 text-amber-800 border-amber-200';
    }
  };

  if (isLoading) {
    return (
      <div className="py-12 flex items-center justify-center gap-2 text-sm font-semibold text-gray-500">
        <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
        <span>Loading WhatsApp Business Cloud API status...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-r from-emerald-50 via-teal-50/60 to-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#25D366] text-white flex items-center justify-center shadow-sm shrink-0">
            <MessageCircle className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base sm:text-lg font-extrabold text-gray-900">
                WhatsApp Business Cloud API
              </h3>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                  status?.configured
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                    : 'bg-amber-100 text-amber-800 border-amber-200'
                }`}
              >
                {status?.configured ? (
                  <>
                    <CheckCircle2 className="w-3 h-3" />
                    Connected ({status.graphApiVersion})
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-3 h-3" />
                    Setup Required
                  </>
                )}
              </span>
            </div>
            <p className="text-xs text-gray-600 mt-1">
              Official Meta Cloud API integration for automated ad-approval alerts, buyer inquiry pings, and verified delivery/inbound webhooks.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => loadStatus(true)}
          disabled={isRefreshing}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-gray-200 hover:border-emerald-400 text-xs font-bold text-gray-700 cursor-pointer shrink-0 disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          Refresh Status
        </button>
      </div>

      {loadError && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 flex items-start gap-2 text-xs text-red-700 font-semibold">
          <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{loadError}</span>
        </div>
      )}

      {/* Configuration Checklist & Webhook Callback */}
      {status && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-gray-200 bg-white p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-gray-900">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Server Secrets Checklist</span>
            </div>
            <div className="space-y-2 text-xs">
              {[
                {
                  label: 'WHATSAPP_CLOUD_ACCESS_TOKEN & PHONE_NUMBER_ID',
                  ok: status.configured,
                  note: status.phoneNumberIdMasked ? `Phone ID ${status.phoneNumberIdMasked}` : 'Not set',
                },
                {
                  label: 'WHATSAPP_WEBHOOK_VERIFY_TOKEN',
                  ok: status.webhookVerifyTokenSet,
                  note: status.webhookVerifyTokenSet ? 'Ready for Meta challenge' : 'Not set',
                },
                {
                  label: 'WHATSAPP_APP_SECRET',
                  ok: status.appSecretSet,
                  note: status.appSecretSet ? 'Signature checks active' : 'Not set',
                },
                {
                  label: 'WHATSAPP_BUSINESS_ACCOUNT_ID (Optional)',
                  ok: status.businessAccountIdSet,
                  note: status.businessAccountIdSet ? 'Configured' : 'Optional',
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-gray-50 border border-gray-100"
                >
                  <span className="font-mono text-[11px] font-semibold text-gray-800 truncate">
                    {item.label}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[10px] font-bold shrink-0 px-2 py-0.5 rounded-full ${
                      item.ok ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200 text-gray-600'
                    }`}
                  >
                    {item.ok ? <CheckCircle2 className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                    {item.note}
                  </span>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-gray-500">
              Add these values in your server environment secrets panel. Credentials are never exposed to browsers.
            </p>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-gray-900">
              <Webhook className="w-4 h-4 text-emerald-600" />
              <span>Meta Webhook Endpoint</span>
            </div>
            <p className="text-xs text-gray-600">
              Paste this Callback URL into your Meta Developer App under <strong>WhatsApp → Configuration → Webhook</strong>, enter your matching Verify Token, and subscribe to <strong>messages</strong>.
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={webhookCallbackUrl}
                className="flex-1 px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 text-xs font-mono text-gray-800 outline-none"
              />
              <button
                type="button"
                onClick={handleCopyWebhook}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-bold cursor-pointer shrink-0"
              >
                {copiedWebhook ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedWebhook ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
              {[
                { label: 'Total', value: status.stats.total, cls: 'text-gray-900' },
                { label: 'Sent', value: status.stats.sent, cls: 'text-green-700' },
                { label: 'Delivered', value: status.stats.delivered, cls: 'text-emerald-700' },
                { label: 'Read', value: status.stats.read, cls: 'text-sky-700' },
                { label: 'Failed', value: status.stats.failed, cls: 'text-red-700' },
                { label: 'Inbound', value: status.stats.inbound, cls: 'text-indigo-700' },
              ].map((s) => (
                <div key={s.label} className="rounded-xl bg-gray-50 border border-gray-100 p-2 text-center">
                  <div className={`text-base font-black ${s.cls}`}>{s.value}</div>
                  <div className="text-[10px] font-bold text-gray-500 uppercase">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Test Message Sender */}
      <form
        onSubmit={handleSendTest}
        className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 space-y-4"
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h4 className="text-sm font-extrabold text-gray-900">Send Test WhatsApp Message</h4>
            <p className="text-xs text-gray-500">
              Use an approved template (like Meta&apos;s built-in <code>hello_world</code>) for first-time messages outside the 24-hour customer window.
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-gray-100 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setTestType('template')}
              className={`px-3 py-1 rounded-lg cursor-pointer transition-colors ${
                testType === 'template' ? 'bg-white text-gray-900 shadow-2xs' : 'text-gray-500'
              }`}
            >
              Template
            </button>
            <button
              type="button"
              onClick={() => setTestType('text')}
              className={`px-3 py-1 rounded-lg cursor-pointer transition-colors ${
                testType === 'text' ? 'bg-white text-gray-900 shadow-2xs' : 'text-gray-500'
              }`}
            >
              Direct Text
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
              Recipient Number
            </label>
            <input
              type="text"
              value={testPhone}
              onChange={(e) => setTestPhone(e.target.value)}
              placeholder="0771234567 or 94771234567"
              className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-emerald-500 outline-none"
            />
          </div>

          {testType === 'template' ? (
            <>
              <div>
                <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                  Template Name
                </label>
                <input
                  type="text"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  placeholder="hello_world"
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs font-mono focus:border-emerald-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                  Language Code
                </label>
                <input
                  type="text"
                  value={languageCode}
                  onChange={(e) => setLanguageCode(e.target.value)}
                  placeholder="en_US"
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs font-mono focus:border-emerald-500 outline-none"
                />
              </div>
            </>
          ) : (
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                Message Text
              </label>
              <input
                type="text"
                value={testMessage}
                onChange={(e) => setTestMessage(e.target.value)}
                placeholder="Type your test WhatsApp message..."
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-emerald-500 outline-none"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex-1 min-w-[200px]">
            {testResult && (
              <div
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border ${
                  testResult.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}
              >
                {testResult.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{testResult.text}</span>
              </div>
            )}
          </div>
          <button
            type="submit"
            disabled={isSendingTest}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#25D366] hover:bg-[#1DA851] text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-60"
          >
            {isSendingTest ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>{isSendingTest ? 'Sending...' : 'Send via Cloud API'}</span>
          </button>
        </div>
      </form>

      {/* Outbound Logs & Inbound Webhook Messages */}
      <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
        <div className="flex items-center gap-1 px-4 pt-3 border-b border-gray-100">
          <button
            type="button"
            onClick={() => setActiveLogTab('outbound')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-t-xl cursor-pointer ${
              activeLogTab === 'outbound'
                ? 'text-emerald-700 border-b-2 border-emerald-600'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Outbound Delivery Logs ({status?.recentLogs.length || 0})
          </button>
          <button
            type="button"
            onClick={() => setActiveLogTab('inbound')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-t-xl cursor-pointer ${
              activeLogTab === 'inbound'
                ? 'text-emerald-700 border-b-2 border-emerald-600'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            <Inbox className="w-3.5 h-3.5" />
            Inbound Webhook Replies ({status?.inboundMessages.length || 0})
          </button>
        </div>

        <div className="p-4 max-h-[340px] overflow-y-auto">
          {activeLogTab === 'outbound' ? (
            !status || status.recentLogs.length === 0 ? (
              <p className="text-xs text-gray-500 text-center py-8">
                No WhatsApp Cloud API messages sent yet. Send a test message above to verify connectivity.
              </p>
            ) : (
              <div className="space-y-2.5">
                {status.recentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-gray-100 bg-gray-50/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-gray-900 tabular-nums">
                          +{log.internationalPhone}
                        </span>
                        <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${renderStatusBadge(log.status)}`}>
                          {log.status}
                        </span>
                        <span className="text-[10px] font-semibold text-gray-500 bg-white border border-gray-200 px-1.5 py-0.5 rounded">
                          {log.purpose}
                        </span>
                      </div>
                      <p className="text-xs text-gray-700 mt-1 truncate">{log.preview}</p>
                      <p className="text-[11px] text-gray-500 mt-0.5">{log.details}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10px] text-gray-400 shrink-0">
                      <Clock className="w-3 h-3" />
                      {formatModernTimeAgo(log.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            )
          ) : !status || status.inboundMessages.length === 0 ? (
            <p className="text-xs text-gray-500 text-center py-8">
              No inbound WhatsApp messages received yet. Once your Meta webhook is connected, incoming customer replies appear here.
            </p>
          ) : (
            <div className="space-y-2.5">
              {status.inboundMessages.map((msg) => (
                <div
                  key={msg.id}
                  className="rounded-xl border border-gray-100 bg-gray-50/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-gray-900">
                        {msg.profileName ? `${msg.profileName} (+${msg.from})` : `+${msg.from}`}
                      </span>
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800">
                        {msg.type}
                      </span>
                    </div>
                    <p className="text-xs text-gray-700 mt-1">{msg.text}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10px] text-gray-400 shrink-0">
                    <Clock className="w-3 h-3" />
                    {formatModernTimeAgo(msg.timestamp)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
