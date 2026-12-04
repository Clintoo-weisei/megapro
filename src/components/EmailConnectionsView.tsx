import { useState } from 'react';
import { motion } from 'motion/react';
import { RefreshCw, Send, Search, MailCheck, AlertCircle, CheckCircle2, Mail } from 'lucide-react';
import { CategoryHomepage } from './CategoryHomepage.tsx';
import { GoogleSignInButton } from './GoogleSignInButton.tsx';
import { StatusLabel } from './StatusLabel.tsx';
import { ConfirmDialog } from './ConfirmDialog.tsx';
import { apiFetch } from '../lib/apiClient.ts';
import { DISPLAY_COLORS } from '../lib/displayStyles.ts';
import type { EmailConnection, GmailMessageSummary } from '../types/megamanager.ts';

interface EmailConnectionsViewProps {
  connections: EmailConnection[];
  googleAccessToken: string | null;
  userEmail: string;
  onReconnectGoogle: () => Promise<string | null>;
  onCreateConnection: (email: string) => Promise<void>;
  onUpdateConnection: (id: string, updates: Partial<EmailConnection>) => Promise<void>;
  onNotify: (title: string, description: string, type: 'success' | 'error' | 'info' | 'warning') => void;
}

export function EmailConnectionsView({
  connections,
  googleAccessToken,
  userEmail,
  onReconnectGoogle,
  onCreateConnection,
  onUpdateConnection,
  onNotify,
}: EmailConnectionsViewProps) {
  const [searchQuery, setSearchQuery] = useState('confirm OR verify OR registration');
  const [messages, setMessages] = useState<GmailMessageSummary[]>([]);
  const [scanning, setScanning] = useState(false);
  const [selectedMsg, setSelectedMsg] = useState<GmailMessageSummary | null>(null);

  // Send Notification Form + Mandatory Confirmation Dialog
  const [sendTo, setSendTo] = useState('');
  const [sendSubject, setSendSubject] = useState('MegaManager — Advertiser Verification & Status Update');
  const [sendBody, setSendBody] = useState(
    'Hello,\n\nYour authorized advertiser account status has been reviewed in MegaManager. Please confirm receipt of your onboarding verification notice.\n\nRegards,\nMegaManager Operations'
  );
  const [confirmSendOpen, setConfirmSendOpen] = useState(false);
  const [sending, setSending] = useState(false);

  const healthyCount = connections.filter((c) => c.connectionHealth === 'HEALTHY').length;
  const totalConfirmations = connections.reduce((acc, c) => acc + (c.confirmationMessageCount || 0), 0);

  const handleAuthorizeGmail = async () => {
    try {
      const authorizedEmail = await onReconnectGoogle();
      const targetEmail = (authorizedEmail || userEmail || '').trim();
      if (!targetEmail) return;
      const existing = connections.find((c) => c.email.toLowerCase() === targetEmail.toLowerCase());
      if (existing) {
        await onUpdateConnection(existing.id, {
          connectionHealth: 'HEALTHY',
          verificationStatus: 'CONFIRMED',
          lastCheckedAt: new Date().toISOString(),
        });
      } else {
        await onCreateConnection(targetEmail);
      }
    } catch {
      // Toast already shown by handleReconnectGmail
    }
  };

  const handleScanInbox = async () => {
    if (!googleAccessToken) {
      onNotify(
        'Gmail Session Needed',
        'Please click "Choose Gmail Account" to authorize live Gmail API access for this session.',
        'warning'
      );
      return;
    }

    setScanning(true);
    try {
      const data = await apiFetch<{ messages: GmailMessageSummary[] }>(
        `/api/gmail/messages?q=${encodeURIComponent(searchQuery)}`,
        { includeGoogleAccessToken: true }
      );
      setMessages(data.messages || []);
      const confirmCount = (data.messages || []).filter((m) => m.isConfirmationCandidate).length;

      const existingConn = connections.find((c) => c.email.toLowerCase() === userEmail.toLowerCase());
      if (existingConn) {
        await onUpdateConnection(existingConn.id, {
          connectionHealth: 'HEALTHY',
          verificationStatus: confirmCount > 0 ? 'CONFIRMED' : existingConn.verificationStatus,
          confirmationMessageCount: confirmCount,
          lastCheckedAt: new Date().toISOString(),
        });
      }
      onNotify(
        'Inbox Scanned',
        `Retrieved ${data.messages?.length || 0} messages (${confirmCount} confirmation candidate(s)).`,
        'success'
      );
    } catch (err) {
      onNotify('Gmail Scan Failed', err instanceof Error ? err.message : 'Unable to scan Gmail', 'error');
    } finally {
      setScanning(false);
    }
  };

  const handleSendConfirmed = async () => {
    setSending(true);
    try {
      await apiFetch('/api/gmail/send', {
        method: 'POST',
        includeGoogleAccessToken: true,
        body: JSON.stringify({
          to: sendTo.trim(),
          subject: sendSubject.trim(),
          body: sendBody.trim(),
        }),
      });
      setConfirmSendOpen(false);
      setSendTo('');
      onNotify('Notification Sent', `Administrative notification sent via Gmail to ${sendTo}.`, 'success');
    } catch (err) {
      onNotify('Send Failed', err instanceof Error ? err.message : 'Failed to send email', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <CategoryHomepage
        kicker="Messaging · Gmail OAuth"
        title="Email Connections & Verification Inbox"
        description="Connect any authorized Google Workspace or Gmail account using Google's account chooser, scan for registration confirmation emails, and send administrator-confirmed notices."
        icon={Mail}
        stats={[
          {
            label: 'Connected Accounts',
            value: connections.length,
            hint: 'Authorized addresses',
          },
          {
            label: 'Healthy Connections',
            value: healthyCount,
            hint: 'Active sync records',
            tone: healthyCount > 0 ? 'emerald' : 'default',
          },
          {
            label: 'Confirmation Matches',
            value: totalConfirmations,
            hint: 'Scanned verification emails',
            tone: 'blue',
          },
          {
            label: 'Browser OAuth Session',
            value: googleAccessToken ? 'Connected' : 'Pending',
            hint: googleAccessToken ? userEmail : 'Click Authorize Gmail',
            tone: googleAccessToken ? 'emerald' : 'amber',
          },
        ]}
        actions={[
          {
            label: scanning ? 'Scanning...' : 'Scan Gmail Inbox',
            icon: RefreshCw,
            onClick: () => void handleScanInbox(),
            disabled: scanning,
          },
          {
            label: googleAccessToken ? 'Switch / Refresh Gmail Account' : 'Choose Gmail Account',
            icon: MailCheck,
            onClick: () => void handleAuthorizeGmail(),
            variant: 'primary',
          },
        ]}
        steps={[
          {
            step: '01',
            title: 'User-Chosen OAuth',
            description: 'Google account picker always prompts you to select any authorized Gmail account — no personal default is forced.',
          },
          {
            step: '02',
            title: 'Read-Only Scan',
            description: 'Queries your connected inbox via official Gmail REST API (`gmail.readonly`) for confirmation matches.',
          },
          {
            step: '03',
            title: 'Explicit Send Gate',
            description: 'Outbound notices require explicit administrator confirmation and keep tokens strictly in memory.',
          },
        ]}
      />

      {/* OAuth Connection Health Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Active Gmail Authorization Status
            </h2>
            {googleAccessToken ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  Connected as <span className={DISPLAY_COLORS.email}>{userEmail}</span>
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>Authorize a Gmail account to enable live inbox scanning</span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Connect existing authorized Gmail accounts only. Bulk automated Gmail registration is strictly disabled.
            Tokens remain in browser memory only and are never saved in localStorage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <GoogleSignInButton
            onClick={() => void handleAuthorizeGmail()}
            label={googleAccessToken ? 'Switch or Refresh Gmail' : 'Authorize with Google'}
          />
        </div>
      </div>

      {/* Connected Accounts Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Connected Email Accounts ({connections.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="px-4 py-3">Authorized Email</th>
                <th className="px-4 py-3">Environment</th>
                <th className="px-4 py-3">Connection Health</th>
                <th className="px-4 py-3">Verification Status</th>
                <th className="px-4 py-3 text-right">Confirmation Messages</th>
                <th className="px-4 py-3">Last Checked</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {connections.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                    No Gmail connections registered yet. Use Authorize with Google above to connect your chosen inbox.
                  </td>
                </tr>
              ) : (
                connections.map((conn) => (
                  <tr key={conn.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className={`px-4 py-3 ${DISPLAY_COLORS.email}`}>{conn.email}</td>
                    <td className={`px-4 py-3 text-xs ${DISPLAY_COLORS.action}`}>
                      {conn.environment}
                    </td>
                    <td className="px-4 py-3">
                      <StatusLabel status={conn.connectionHealth} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusLabel status={conn.verificationStatus} />
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {conn.confirmationMessageCount}
                    </td>
                    <td className={`px-4 py-3 text-xs ${DISPLAY_COLORS.timestamp}`}>
                      {conn.lastCheckedAt ? new Date(conn.lastCheckedAt).toLocaleString() : 'Never'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Gmail Scanner & Notification Sender */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Scanner */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Check Registration Confirmation Messages
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Queries connected Gmail inbox via official Gmail REST API (`gmail.readonly`)
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <motion.button
              type="button"
              whileTap={{ scale: 0.985 }}
              onClick={handleScanInbox}
              disabled={scanning}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${scanning ? 'animate-spin' : ''}`} />
              <span>{scanning ? 'Scanning...' : 'Scan Gmail'}</span>
            </motion.button>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg max-h-80 overflow-y-auto">
            {messages.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                Click &quot;Scan Gmail&quot; with an active Google session to inspect recent confirmation messages.
              </div>
            ) : (
              messages.map((msg) => (
                <button
                  key={msg.id}
                  type="button"
                  onClick={() => setSelectedMsg(msg)}
                  className="w-full text-left p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors space-y-1 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-sm truncate ${DISPLAY_COLORS.category}`}>
                      {msg.subject}
                    </span>
                    {msg.isConfirmationCandidate && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                        <MailCheck className="w-3.5 h-3.5" />
                        <span>Confirmation Match</span>
                      </span>
                    )}
                  </div>
                  <p className={`text-xs truncate ${DISPLAY_COLORS.email}`}>{msg.from}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{msg.snippet}</p>
                </button>
              ))
            )}
          </div>

          {selectedMsg && (
            <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs space-y-1.5">
              <div className="flex justify-between gap-2">
                <strong className="text-slate-900 dark:text-slate-100">{selectedMsg.subject}</strong>
                <button
                  type="button"
                  onClick={() => setSelectedMsg(null)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  Close
                </button>
              </div>
              <p className="text-slate-500 dark:text-slate-400">From: {selectedMsg.from}</p>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{selectedMsg.snippet}</p>
            </div>
          )}
        </div>

        {/* Send Permitted Administrative Notification */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Send Permitted Administrative Notification
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Sends an administrative message from your authorized Gmail account (`gmail.send`) after explicit confirmation.
            </p>
          </div>

          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Recipient Email</span>
              <input
                type="email"
                value={sendTo}
                onChange={(e) => setSendTo(e.target.value)}
                placeholder="advertiser@example.com"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Subject</span>
              <input
                type="text"
                value={sendSubject}
                onChange={(e) => setSendSubject(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Message Body</span>
              <textarea
                rows={4}
                value={sendBody}
                onChange={(e) => setSendBody(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>
            <div className="flex justify-end">
              <motion.button
                type="button"
                whileTap={{ scale: 0.985 }}
                onClick={() => {
                  if (!googleAccessToken) {
                    onNotify('Gmail Session Needed', 'Authorize a Gmail account first.', 'warning');
                    return;
                  }
                  if (!sendTo.trim() || !sendTo.includes('@')) {
                    onNotify('Invalid Recipient', 'Enter a valid recipient email address.', 'warning');
                    return;
                  }
                  setConfirmSendOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>Send Notification</span>
              </motion.button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmSendOpen}
        title="Send Email via Connected Gmail?"
        description={`Confirm sending "${sendSubject}" to ${sendTo} using your authorized Gmail account (${userEmail})?`}
        confirmLabel="Confirm & Send"
        busy={sending}
        onCancel={() => setConfirmSendOpen(false)}
        onConfirm={handleSendConfirmed}
      />
    </div>
  );
}
