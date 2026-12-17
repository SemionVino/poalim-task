import { useState, type FormEvent } from 'react';
import { ROW_OUTCOMES, type BatchRow, type BatchSummary } from '../shared/types';
import { api, errorText } from './api';
import { OUTCOME } from './labels';

export function Intake() {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<{ batch: BatchSummary; rows: BatchRow[] } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function upload(event: FormEvent) {
    event.preventDefault();
    if (!file) return;
    setBusy(true);
    setError('');
    setResult(null);
    try {
      setResult(await api.batch((await api.upload(file)).id));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <section className="card">
        <h1>קליטת הפקדות</h1>
        <form className="upload" onSubmit={upload}>
          <label>
            <span>קובץ Excel עם הגיליון <bdi>Deposits</bdi></span>
            <input type="file" accept=".xlsx"
              // Forgetting the previous choice lets the user pick the same file again after correcting it.
              onClick={(e) => { e.currentTarget.value = ''; setFile(null); }}
              onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
          <button className="primary" disabled={!file || busy}>{busy ? 'קולט…' : 'קליטת הקובץ'}</button>
        </form>
        {error && <p className="error" role="alert">{error}</p>}
      </section>

      {result && (
        <section className="card">
          <h2>
            אצווה <bdi>{result.batch.id}</bdi> · <bdi>{result.batch.fileName}</bdi>
          </h2>
          <dl className="counts">
            {ROW_OUTCOMES.map((outcome) => (
              <div key={outcome} className={outcome.toLowerCase()}>
                <dt>{OUTCOME[outcome]}</dt>
                <dd>{result.batch.counts[outcome]}</dd>
              </div>
            ))}
          </dl>
          {result.batch.counts.ACCEPTED > 0 && (
            <p className="hint">ההפקדות שנקלטו ממתינות. בנקאי הסניף מפעיל את העיבוד במסך שלו.</p>
          )}
          <div className="scroll">
            <table>
              <thead>
                <tr><th>שורה</th><th>הפקדה</th><th>סניף</th><th>תוצאה</th><th>סיבה</th></tr>
              </thead>
              <tbody>
                {result.rows.map((row) => (
                  <tr key={row.rowNumber}>
                    <td>{row.rowNumber}</td>
                    <td><bdi>{row.depositId ?? '—'}</bdi></td>
                    <td><bdi>{row.branchId ?? '—'}</bdi></td>
                    <td><span className={`badge ${row.outcome.toLowerCase()}`}>{OUTCOME[row.outcome]}</span></td>
                    <td className="reason">{row.reason?.split('; ').map((part) => <div key={part}>{part}</div>)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
