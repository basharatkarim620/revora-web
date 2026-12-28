import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Copy,
  Upload,
  Wallet as WalletIcon,
  Clock,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import type {
  WalletDeposit,
  WalletLedgerEntry,
  WalletSettings,
  WalletWithdrawal,
} from '../types/database';
import {
  formatAC,
  formatDateTime,
  formatINR,
  formatINRFromPaise,
  getErrorMessage,
  getSafeImageUrl,
  sanitizeFileName,
} from '../lib/format';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState, ErrorBanner } from '../components/EmptyState';
import { PageLoader } from '../components/LoadingSkeleton';

type WalletTab = 'ledger' | 'deposits' | 'withdrawals';

export function WalletPage() {
  const { user, wallet, profile, loading: authLoading, refreshWallet, refreshProfile } = useAuth();
  const [settings, setSettings] = useState<WalletSettings | null>(null);
  const [ledger, setLedger] = useState<WalletLedgerEntry[]>([]);
  const [deposits, setDeposits] = useState<WalletDeposit[]>([]);
  const [withdrawals, setWithdrawals] = useState<WalletWithdrawal[]>([]);
  const [tab, setTab] = useState<WalletTab>('ledger');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);

  // Deposit modal state
  const [depositOpen, setDepositOpen] = useState(false);
  const [depAmount, setDepAmount] = useState('');
  const [depUtr, setDepUtr] = useState('');
  const [depPayerUpi, setDepPayerUpi] = useState('');
  const [depFile, setDepFile] = useState<File | null>(null);
  const [depSubmitting, setDepSubmitting] = useState(false);
  const [depError, setDepError] = useState('');

  // Withdrawal modal state
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [wthAmount, setWthAmount] = useState('');
  const [wthUpi, setWthUpi] = useState('');
  const [wthSubmitting, setWthSubmitting] = useState(false);
  const [wthError, setWthError] = useState('');

  const loadWalletData = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [settingsRes, ledgerRes, depRes, wthRes] = await Promise.all([
        supabase.from('wallet_settings').select('*').eq('id', 'default').maybeSingle(),
        supabase
          .from('wallet_ledger')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(50),
        supabase
          .from('wallet_deposits')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(30),
        supabase
          .from('wallet_withdrawals')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(30),
      ]);

      if (!settingsRes.error && settingsRes.data) {
        setSettings(settingsRes.data as WalletSettings);
      }
      if (ledgerRes.error) throw ledgerRes.error;
      setLedger((ledgerRes.data || []) as WalletLedgerEntry[]);
      setDeposits((depRes.data || []) as WalletDeposit[]);
      setWithdrawals((wthRes.data || []) as WalletWithdrawal[]);
      await Promise.all([refreshWallet(), refreshProfile()]);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load wallet details.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id, refreshWallet, refreshProfile]);

  useEffect(() => {
    if (!authLoading) void loadWalletData();
  }, [authLoading, loadWalletData]);

  const copyUpi = async () => {
    if (!settings?.admin_upi_id) return;
    try {
      await navigator.clipboard.writeText(settings.admin_upi_id);
      setCopiedUpi(true);
      window.setTimeout(() => setCopiedUpi(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleDepositSubmit = async () => {
    if (!user?.id) return;
    const rupees = Number(depAmount);
    const cleanUtr = depUtr.trim().toUpperCase();
    const minInr = settings?.min_deposit_inr ?? 10;
    const maxInr = settings?.max_deposit_inr ?? 5000;

    if (!Number.isInteger(rupees) || rupees < minInr || rupees > maxInr) {
      setDepError(`Enter a whole INR amount between ₹${minInr} and ₹${maxInr}.`);
      return;
    }
    if (!/^[A-Z0-9]{8,30}$/.test(cleanUtr)) {
      setDepError('Enter a valid 8–30 character alphanumeric UTR / reference number.');
      return;
    }
    if (!depFile) {
      setDepError('Upload your UPI payment screenshot for verification.');
      return;
    }

    setDepSubmitting(true);
    setDepError('');
    try {
      // Upload strictly inside <user-UUID>/ folder per deposit-screenshots RLS policy
      const safeName = sanitizeFileName(depFile.name);
      const storagePath = `${user.id}/${Date.now()}_${safeName}`;
      const { error: uploadErr } = await supabase.storage
        .from('deposit-screenshots')
        .upload(storagePath, depFile, {
          contentType: depFile.type || 'image/jpeg',
          upsert: false,
        });

      if (uploadErr) {
        setDepError(`Screenshot upload failed: ${uploadErr.message}`);
        return;
      }

      const { error: rpcErr } = await supabase.rpc('submit_manual_deposit', {
        p_amount_inr_paise: rupees * 100,
        p_utr_number: cleanUtr,
        p_payer_upi_id: depPayerUpi.trim(),
        p_screenshot_uri: storagePath,
        p_idempotency_key: `dep_${user.id}_${cleanUtr}`,
      });

      if (rpcErr) {
        setDepError(rpcErr.message);
        return;
      }

      setDepositOpen(false);
      setDepAmount('');
      setDepUtr('');
      setDepPayerUpi('');
      setDepFile(null);
      setNotice('Deposit request submitted. Verification typically completes shortly.');
      setTab('deposits');
      await loadWalletData();
    } catch (err) {
      setDepError(getErrorMessage(err, 'Failed to submit deposit request.'));
    } finally {
      setDepSubmitting(false);
    }
  };

  const handleWithdrawSubmit = async () => {
    if (!user?.id) return;
    const coins = Number(wthAmount);
    const cleanUpi = wthUpi.trim();
    const minAc = settings?.min_withdrawal_ac ?? 20;
    const maxAc = settings?.max_withdrawal_ac ?? 50000;
    const available = wallet?.available_balance ?? profile?.wallet_balance ?? 0;

    if (!Number.isInteger(coins) || coins < minAc || coins > maxAc) {
      setWthError(`Enter a whole AC amount between ${minAc} AC and ${maxAc} AC.`);
      return;
    }
    if (coins > available) {
      setWthError(`Insufficient balance. Available: ${formatAC(available)}.`);
      return;
    }
    if (!/^[A-Za-z0-9._-]{2,}@[A-Za-z][A-Za-z0-9._-]{1,}$/.test(cleanUpi)) {
      setWthError('Enter a valid UPI ID (example: player@okaxis).');
      return;
    }

    setWthSubmitting(true);
    setWthError('');
    try {
      const idempotencyKey = `wth_${user.id}_${Date.now()}`;
      const { error: rpcErr } = await supabase.rpc('request_withdrawal', {
        p_coin_amount: coins,
        p_upi_id: cleanUpi,
        p_idempotency_key: idempotencyKey,
      });

      if (rpcErr) {
        setWthError(rpcErr.message);
        return;
      }

      setWithdrawOpen(false);
      setWthAmount('');
      setWthUpi('');
      setNotice('Withdrawal requested. Amount is locked in pending balance until paid via UPI.');
      setTab('withdrawals');
      await loadWalletData();
    } catch (err) {
      setWthError(getErrorMessage(err, 'Failed to request withdrawal.'));
    } finally {
      setWthSubmitting(false);
    }
  };

  if (authLoading || loading) return <PageLoader />;

  if (!user) {
    return (
      <div className="max-w-shell mx-auto px-4 sm:px-6 py-12">
        <EmptyState
          icon={WalletIcon}
          title="Sign in to view your wallet"
          description="Manage your AC balance, submit UPI deposits, request withdrawals, and review your ledger synced with the Revora Android app."
          action={
            <Link to="/login" className="revora-btn-primary">
              Sign in
            </Link>
          }
        />
      </div>
    );
  }

  const available = wallet?.available_balance ?? profile?.wallet_balance ?? 0;
  const pending = wallet?.pending_balance ?? 0;
  const conversionRate = settings?.conversion_rate ?? 1;

  return (
    <div className="max-w-shell mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Wallet</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            1 AC = {formatINR(1 / Math.max(1, conversionRate))} INR · Synced with your Revora Android account.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={settings ? !settings.is_deposit_enabled : false}
            onClick={() => {
              setDepError('');
              setNotice('');
              setDepositOpen(true);
            }}
            className="revora-btn-primary"
          >
            <ArrowDownLeft className="w-4 h-4" />
            Add AC
          </button>
          <button
            type="button"
            disabled={settings ? !settings.is_withdrawal_enabled : false}
            onClick={() => {
              setWthError('');
              setNotice('');
              setWithdrawOpen(true);
            }}
            className="revora-btn-secondary"
          >
            <ArrowUpRight className="w-4 h-4" />
            Withdraw
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void loadWalletData()} />}
      {notice && (
        <div className="flex items-center gap-2.5 px-4 py-3 rounded-control bg-status-success/10 border border-status-success/25 text-sm text-ink">
          <CheckCircle2 className="w-4 h-4 text-status-success shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Balance Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="revora-card p-5">
          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span>Available Balance</span>
            <WalletIcon className="w-4 h-4" />
          </div>
          <div className="mt-2 text-3xl font-semibold text-ink tabular-nums">
            {formatAC(available)}
          </div>
          <p className="mt-1 text-xs text-ink-secondary tabular-nums">
            ≈ {formatINR(available / Math.max(1, conversionRate))} INR
          </p>
        </div>
        <div className="revora-card p-5">
          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span>Pending Balance</span>
            <Clock className="w-4 h-4" />
          </div>
          <div className="mt-2 text-3xl font-semibold text-ink tabular-nums">
            {formatAC(pending)}
          </div>
          <p className="mt-1 text-xs text-ink-secondary">
            Locked for withdrawals currently being processed
          </p>
        </div>
      </div>

      {/* History Tabs */}
      <div>
        <div className="flex items-center gap-1 border-b border-line mb-4">
          {(
            [
              { id: 'ledger', label: `Ledger (${ledger.length})` },
              { id: 'deposits', label: `Deposits (${deposits.length})` },
              { id: 'withdrawals', label: `Withdrawals (${withdrawals.length})` },
            ] as { id: WalletTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
                tab === t.id
                  ? 'border-accent text-ink'
                  : 'border-transparent text-ink-secondary hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'ledger' && (
          ledger.length === 0 ? (
            <EmptyState
              icon={WalletIcon}
              title="No transactions yet"
              description="Tournament entries, rewards, deposits, and withdrawals will be logged here."
            />
          ) : (
            <div className="revora-card overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-line text-[11px] uppercase tracking-wider text-ink-muted">
                    <th className="px-4 py-3 font-medium">Description</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium text-right">Amount</th>
                    <th className="px-4 py-3 font-medium text-right">After</th>
                    <th className="px-4 py-3 font-medium text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {ledger.map((row) => {
                    const isCredit = row.direction === 'CREDIT';
                    return (
                      <tr key={row.id} className="hover:bg-elevated/40">
                        <td className="px-4 py-3 text-ink max-w-xs">
                          <div className="truncate">{row.description || row.transaction_type}</div>
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-secondary whitespace-nowrap">
                          {row.transaction_type.replace(/_/g, ' ')}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-medium tabular-nums whitespace-nowrap ${
                            isCredit ? 'text-status-success' : 'text-ink'
                          }`}
                        >
                          {isCredit ? '+' : '−'}
                          {formatAC(row.amount)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-ink-secondary whitespace-nowrap">
                          {formatAC(row.balance_after)}
                        </td>
                        <td className="px-4 py-3 text-right text-xs text-ink-muted whitespace-nowrap">
                          {formatDateTime(row.created_at)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}

        {tab === 'deposits' && (
          deposits.length === 0 ? (
            <EmptyState
              icon={ArrowDownLeft}
              title="No deposit requests"
              description="Submitted UPI deposits and their verification status appear here."
            />
          ) : (
            <div className="revora-card divide-y divide-line">
              {deposits.map((d) => (
                <div key={d.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-ink tabular-nums">
                        {formatINRFromPaise(d.amount_inr_paise)} ({formatAC(d.coin_amount)})
                      </span>
                      <StatusBadge status={d.status} />
                    </div>
                    <p className="mt-1 text-xs text-ink-muted font-mono">
                      UTR: {d.utr_number}
                      {d.rejection_reason ? ` · ${d.rejection_reason}` : ''}
                    </p>
                  </div>
                  <span className="text-xs text-ink-muted">{formatDateTime(d.created_at)}</span>
                </div>
              ))}
            </div>
          )
        )}

        {tab === 'withdrawals' && (
          withdrawals.length === 0 ? (
            <EmptyState
              icon={ArrowUpRight}
              title="No withdrawal requests"
              description="Track your UPI payouts and payout reference numbers here."
            />
          ) : (
            <div className="revora-card divide-y divide-line">
              {withdrawals.map((w) => (
                <div key={w.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-ink tabular-nums">
                        {formatAC(w.coin_amount)} ({formatINRFromPaise(w.amount_inr_paise)})
                      </span>
                      <StatusBadge status={w.status} />
                    </div>
                    <p className="mt-1 text-xs text-ink-muted">
                      UPI: <span className="font-mono">{w.upi_id}</span>
                      {w.payout_reference ? ` · Ref: ${w.payout_reference}` : ''}
                      {w.rejection_reason ? ` · ${w.rejection_reason}` : ''}
                    </p>
                  </div>
                  <span className="text-xs text-ink-muted">{formatDateTime(w.created_at)}</span>
                </div>
              ))}
            </div>
          )
        )}
      </div>

      {/* Deposit Modal */}
      <ConfirmDialog
        open={depositOpen}
        title="Add AC via UPI"
        description={
          settings?.deposit_instructions ||
          'Send INR via UPI and submit the 12-digit UTR with your payment screenshot.'
        }
        confirmLabel="Submit Deposit"
        loading={depSubmitting}
        onConfirm={() => void handleDepositSubmit()}
        onCancel={() => !depSubmitting && setDepositOpen(false)}
      >
        <div className="space-y-3">
          {depError && <ErrorBanner message={depError} />}

          {settings && (
            <div className="bg-canvas border border-line rounded-control p-3.5 space-y-3">
              {settings.admin_qr_code_url && (
                <div className="flex justify-center">
                  <img
                    src={getSafeImageUrl(settings.admin_qr_code_url) || settings.admin_qr_code_url}
                    alt="Revora UPI payment QR code"
                    className="w-40 h-40 object-contain rounded-control bg-white p-1.5"
                  />
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] text-ink-muted">
                    {settings.admin_payee_name || 'Revora Official'}
                  </div>
                  <div className="text-xs font-mono text-ink truncate">
                    {settings.admin_upi_id}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void copyUpi()}
                  className="revora-btn-secondary py-1.5 px-2.5 text-xs shrink-0"
                >
                  {copiedUpi ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-status-success" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedUpi ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="dep-amount" className="revora-label">
                Amount (INR) *
              </label>
              <input
                id="dep-amount"
                type="number"
                inputMode="numeric"
                min={settings?.min_deposit_inr ?? 10}
                max={settings?.max_deposit_inr ?? 5000}
                step={1}
                value={depAmount}
                onChange={(e) => setDepAmount(e.target.value)}
                placeholder={`₹${settings?.min_deposit_inr ?? 10}–₹${settings?.max_deposit_inr ?? 5000}`}
                className="revora-input tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="dep-utr" className="revora-label">
                UTR / Ref Number *
              </label>
              <input
                id="dep-utr"
                type="text"
                value={depUtr}
                onChange={(e) => setDepUtr(e.target.value.toUpperCase())}
                placeholder="12-digit UTR"
                maxLength={30}
                className="revora-input font-mono uppercase"
              />
            </div>
          </div>

          <div>
            <label htmlFor="dep-payer-upi" className="revora-label">
              Your UPI ID (optional)
            </label>
            <input
              id="dep-payer-upi"
              type="text"
              value={depPayerUpi}
              onChange={(e) => setDepPayerUpi(e.target.value)}
              placeholder="name@okaxis"
              className="revora-input font-mono"
            />
          </div>

          <div>
            <label htmlFor="dep-file" className="revora-label">
              Payment Screenshot *
            </label>
            <label
              htmlFor="dep-file"
              className="flex items-center justify-center gap-2 px-3.5 py-2.5 bg-canvas border border-dashed border-line-strong hover:border-accent rounded-control cursor-pointer text-xs text-ink-secondary transition-colors"
            >
              <Upload className="w-4 h-4" />
              <span className="truncate">
                {depFile ? depFile.name : 'Choose screenshot (PNG, JPG, WebP)'}
              </span>
              <input
                id="dep-file"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => setDepFile(e.target.files?.[0] || null)}
                className="sr-only"
              />
            </label>
          </div>
        </div>
      </ConfirmDialog>

      {/* Withdrawal Modal */}
      <ConfirmDialog
        open={withdrawOpen}
        title="Withdraw AC to UPI"
        description={
          settings?.withdrawal_instructions ||
          'Withdrawals are processed within 2–24 hours via UPI.'
        }
        confirmLabel="Request Withdrawal"
        loading={wthSubmitting}
        onConfirm={() => void handleWithdrawSubmit()}
        onCancel={() => !wthSubmitting && setWithdrawOpen(false)}
      >
        <div className="space-y-3">
          {wthError && <ErrorBanner message={wthError} />}
          <div className="text-xs text-ink-secondary flex items-center justify-between">
            <span>Available to withdraw</span>
            <span className="font-medium text-ink tabular-nums">{formatAC(available)}</span>
          </div>
          <div>
            <label htmlFor="wth-amount" className="revora-label">
              AC Amount *
            </label>
            <input
              id="wth-amount"
              type="number"
              inputMode="numeric"
              min={settings?.min_withdrawal_ac ?? 20}
              max={settings?.max_withdrawal_ac ?? 50000}
              step={1}
              value={wthAmount}
              onChange={(e) => setWthAmount(e.target.value)}
              placeholder={`Min ${settings?.min_withdrawal_ac ?? 20} AC`}
              className="revora-input tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="wth-upi" className="revora-label">
              Destination UPI ID *
            </label>
            <input
              id="wth-upi"
              type="text"
              value={wthUpi}
              onChange={(e) => setWthUpi(e.target.value)}
              placeholder="player@okaxis"
              className="revora-input font-mono"
            />
          </div>
        </div>
      </ConfirmDialog>
    </div>
  );
}
