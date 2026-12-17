import { Fragment, useCallback, useEffect, useState } from 'react';
import { DEPOSIT_STATUSES, type BatchSummary, type DepositListItem, type DepositStatus, type User } from '../shared/types';
import { api, errorText } from './api';
import { Assistant } from './Assistant';
import { DepositPanel } from './DepositPanel';
import { day, moment, money, STATUS, StatusBadge } from './labels';

const REFRESH_MS = 1000;
const RETRY_MS = 5000; // after a failed refresh, for example while the server restarts
const depositsIn = (batch: BatchSummary) => Object.values(batch.statusCounts).reduce((sum, n) => sum + n, 0);

export function Deposits({ user }: { user: User }) {
  const [batches, setBatches] = useState<BatchSummary[] | null>(null);
  const [batchId, setBatchId] = useState<number>();
  const [status, setStatus] = useState<DepositStatus>();
  const [q, setQ] = useState('');
  const [deposits, setDeposits] = useState<DepositListItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>();
  const [refresh, setRefresh] = useState(0);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);
  const reload = useCallback(() => setRefresh((n) => n + 1), []);

  useEffect(() => {
    let stale = false; // a slower reply for an earlier filter must not overwrite a newer one
    let timer: number | undefined;
    Promise.all([api.batches(), api.deposits({ batchId, status, q })]).then(
      ([newBatches, newDeposits]) => {
        if (stale) return;
        setBatches(newBatches);
        setDeposits(newDeposits);
        setError('');
        if (newBatches.some((b) => b.openAttempts > 0)) timer = window.setTimeout(reload, REFRESH_MS);
      },
      (err) => {
        if (stale) return;
        setError(errorText(err));
        timer = window.setTimeout(reload, RETRY_MS);
      },
    );
    return () => {
      stale = true;
      window.clearTimeout(timer);
    };
  }, [batchId, status, q, refresh, reload]);

  if (!batches) return <p className="loading">{error || 'טוען…'}</p>;

  const withDeposits = batches.filter((b) => depositsIn(b) > 0);
  const shown = batchId ? withDeposits.filter((b) => b.id === batchId) : withDeposits;
  const count = (s: DepositStatus) => shown.reduce((sum, b) => sum + b.statusCounts[s], 0);
  // Processing starts for one batch. With a single batch there is nothing to choose.
  const target = shown.length === 1 ? shown[0] : undefined;
  // The start request only queues and returns at once, so the spinner also follows the queued work itself.
  const processing = starting || shown.some((b) => b.openAttempts > 0);

  async function start(id: number) {
    setStarting(true);
    setMessage('');
    try {
      const { queued, alreadyHandled } = await api.startBatch(id);
      setMessage(
        queued > 0
          ? `${queued} הפקדות נוספו לתור העיבוד.`
          : `לא נוספו הפקדות לתור: ${alreadyHandled} כבר נמצאות בטיפול או טופלו.`,
      );
      reload();
    } catch (err) {
      setMessage(errorText(err));
    } finally {
      setStarting(false);
    }
  }

  const retried = () => {
    setMessage('');
    reload();
  };

  const panel = selectedId && (
    <DepositPanel key={selectedId} id={selectedId} user={user} refresh={refresh} onChange={retried} onClose={() => setSelectedId(undefined)} />
  );
  // A filter or a retry can drop the open deposit from the list. Its card then stays open below the table.
  const inList = deposits.some((d) => d.depositId === selectedId);

  return (
    <div className="workspace">
      <div className="work">
        <section className="card">
          <div className="bar">
            <h1>הפקדות</h1>
            <select aria-label="אצווה" value={batchId ?? ''} onChange={(e) => setBatchId(Number(e.target.value) || undefined)}>
              <option value="">כל האצוות</option>
              {withDeposits.map((b) => (
                <option key={b.id} value={b.id}>{`אצווה ${b.id} · ${b.fileName} · ${moment(b.createdAt)}`}</option>
              ))}
            </select>
            {user.role === 'banker' && (
              <button
                className="primary"
                disabled={processing || !target || target.statusCounts.PENDING === 0}
                aria-busy={processing}
                title={target || withDeposits.length === 0 ? undefined : 'יש לבחור אצווה אחת'}
                onClick={() => target && start(target.id)}
              >
                {processing && <span className="spinner" aria-hidden="true" />}
                {processing ? 'בעיבוד…' : 'הפעלת עיבוד'}
              </button>
            )}
          </div>
          <p className="message" role="status">{message}</p>
          {error && <p className="error" role="alert">{error}</p>}

          <div className="filters">
            <div className="chips" role="group" aria-label="סינון לפי סטטוס">
              <button aria-pressed={!status} onClick={() => setStatus(undefined)}>הכול</button>
              {DEPOSIT_STATUSES.map((s) => (
                <button key={s} aria-pressed={status === s} onClick={() => setStatus(status === s ? undefined : s)}>
                  {STATUS[s]} <b>{count(s)}</b>
                </button>
              ))}
            </div>
            <input type="search" placeholder="חיפוש לפי מזהה" aria-label="חיפוש לפי מזהה" maxLength={100} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>

          <div className="scroll">
            <table className="pick">
              <thead>
                <tr><th>מזהה</th><th>לקוח</th><th>סניף</th><th className="num">סכום</th><th>התקבלה</th><th>סטטוס</th></tr>
              </thead>
              <tbody>
                {deposits.map((d) => (
                  <Fragment key={d.depositId}>
                    <tr aria-selected={d.depositId === selectedId} onClick={() => setSelectedId(d.depositId)}>
                      <td><button className="link"><bdi>{d.depositId}</bdi></button></td>
                      <td><bdi>{d.customerId}</bdi></td>
                      <td><bdi>{d.branchId}</bdi></td>
                      <td className="num"><bdi>{money(d.amount)} {d.currency}</bdi></td>
                      <td><bdi>{day(d.receivedDate)}</bdi></td>
                      <td><StatusBadge status={d.status} queued={d.queued} /></td>
                    </tr>
                    {d.depositId === selectedId && (
                      <tr className="detail"><td colSpan={6}>{panel}</td></tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          {deposits.length === 0 && (
            <p className="empty">
              {withDeposits.length === 0
                ? 'עדיין לא נקלטו הפקדות לסניף. משתמש התפעול מעלה את הקובץ.'
                : 'אין הפקדות שמתאימות לסינון.'}
            </p>
          )}
        </section>

        {!inList && panel}
      </div>
      <Assistant selectedId={selectedId} />
    </div>
  );
}
