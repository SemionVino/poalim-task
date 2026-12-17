import { useEffect, useRef, useState } from 'react';
import type { DepositDetails, User } from '../shared/types';
import { api, errorText } from './api';
import { day, moment, money, refText, STATUS, StatusBadge } from './labels';

const EVENT: Record<string, string> = {
  ACCEPTED: 'נקלטה מהקובץ',
  STARTED: 'העיבוד התחיל',
  AT_OR_ABOVE_THRESHOLD: 'הסכום הגיע לסף לבדיקה',
  BELOW_THRESHOLD: 'הסכום נמוך מהסף',
  CURRENCY_NOT_IN_RULE: 'הסף אינו חל על המטבע',
  SIMULATED_CORE_TIMEOUT: 'מערכת הליבה לא הגיבה (כשל מדומה)',
  PROCESSING_ERROR: 'שגיאה פנימית בעיבוד',
};

interface Props {
  id: string;
  user: User;
  /** Changes whenever the list is refreshed, so the details stay in step with it. */
  refresh: number;
  onChange: () => void;
  onClose: () => void;
}

export function DepositPanel({ id, user, refresh, onChange, onClose }: Props) {
  const [deposit, setDeposit] = useState<DepositDetails | null>(null);
  const [loadError, setLoadError] = useState('');
  const [retryError, setRetryError] = useState('');
  const error = retryError || loadError;
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let stale = false;
    api.deposit(id).then(
      (d) => {
        if (stale) return;
        setDeposit(d);
        setLoadError('');
      },
      (err) => {
        if (!stale) setLoadError(errorText(err));
      },
    );
    return () => {
      stale = true;
    };
  }, [id, refresh]);

  // The card can open below the fold. Once its content is in, bring as much of it into view as fits.
  const card = useRef<HTMLElement>(null);
  const loaded = deposit !== null;
  useEffect(() => {
    if (loaded) card.current?.scrollIntoView({ block: 'nearest' });
  }, [loaded]);

  async function retry(afterAttempt: number) {
    setBusy(true);
    setRetryError('');
    try {
      await api.retry(id, afterAttempt);
      onChange();
    } catch (err) {
      setRetryError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const canRetry = deposit?.status === 'FAILED' && !deposit.queued && user.role === 'banker';
  return (
    <section ref={card} className="card" aria-label={`פרטי הפקדה ${id}`}>
      <div className="bar">
        <h2>הפקדה <bdi>{id}</bdi></h2>
        {deposit && <StatusBadge status={deposit.status} queued={deposit.queued} />}
        {canRetry && (
          <button className="primary" disabled={busy} onClick={() => retry(deposit.attempts.at(-1)!.attemptNo)}>
            {busy ? 'שולח…' : 'ניסיון חוזר'}
          </button>
        )}
        <button className="quiet" onClick={onClose}>סגירה</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {!deposit && !error && <p className="loading">טוען…</p>}
      {deposit && (
        <>
          {deposit.decision && (
            <p className={`decision ${deposit.status.toLowerCase()}`}>
              {deposit.decision.reasonText}
              {deposit.decision.policy && <> לפי <bdi className="ref">{refText(deposit.decision.policy)}</bdi></>}
            </p>
          )}
          <dl className="facts">
            <div><dt>סכום</dt><dd><bdi>{money(deposit.amount)} {deposit.currency}</bdi></dd></div>
            <div><dt>לקוח</dt><dd><bdi>{deposit.customerId}</bdi></dd></div>
            <div><dt>סניף</dt><dd><bdi>{deposit.branchId}</bdi></dd></div>
            <div><dt>התקבלה</dt><dd><bdi>{day(deposit.receivedDate)}</bdi></dd></div>
            <div><dt>אצווה</dt><dd><bdi>{deposit.batchId}</bdi></dd></div>
            <div><dt>ניסיונות</dt><dd>{deposit.attempts.length}</dd></div>
          </dl>
          <h3>היסטוריית סטטוסים</h3>
          <ol className="history">
            {deposit.events.map((e, i) => (
              <li key={i}>
                <span className={`badge ${e.toStatus.toLowerCase()}`}>{STATUS[e.toStatus]}</span>
                <span>{EVENT[e.result] ?? e.result}{e.attemptNo && ` · ניסיון ${e.attemptNo}`}</span>
                <span className="meta">{e.userName} · <bdi>{moment(e.createdAt)}</bdi></span>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
