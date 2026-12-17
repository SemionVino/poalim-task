import { useEffect, useRef, useState } from 'react';
import type { AssistantAnswer, FeedbackReason } from '../shared/types';
import { api, errorText } from './api';
import { refText } from './labels';

interface Turn {
  question: string;
  answer?: AssistantAnswer;
  error?: string;
}

export function Assistant({ selectedId }: { selectedId?: string }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState('');
  const [conversationId, setConversationId] = useState<string>();
  const [ignoredId, setIgnoredId] = useState<string>();
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  // The user can drop the selected deposit from the question without closing it.
  const context = selectedId !== ignoredId ? selectedId : undefined;

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [turns]);

  async function ask(text: string) {
    const asked = text.trim();
    if (!asked || busy) return;
    setBusy(true);
    setQuestion('');
    setTurns((all) => [...all, { question: asked }]);
    const finish = (result: Partial<Turn>) => setTurns((all) => [...all.slice(0, -1), { question: asked, ...result }]);
    try {
      const answer = await api.ask({ question: asked, conversationId, selectedDepositId: context });
      setConversationId(answer.conversationId ?? undefined);
      finish({ answer });
    } catch (err) {
      finish({ error: errorText(err) });
    } finally {
      setBusy(false);
    }
  }

  const examples = [
    context ? `מה קרה להפקדה ${context}?` : 'למה D1002 הועברה לבדיקה?',
    'מה הסף הנוכחי לבדיקה ידנית?',
    'מתי אפשר להפעיל ניסיון חוזר?',
  ];
  return (
    <aside className="card assistant" aria-label="עוזר לבנקאי">
      <h2>עוזר לבנקאי</h2>
      <div className="turns" aria-live="polite" ref={list}>
        {turns.length === 0 && (
          <div className="examples">
            <p>אפשר לשאול על הפקדה או על נוהל. התשובות מבוססות על נתוני המערכת ועל הנהלים שמותר לך לראות.</p>
            {examples.map((e) => <button key={e} onClick={() => ask(e)}>{e}</button>)}
          </div>
        )}
        {turns.map((turn, i) => (
          <div className="turn" key={i}>
            <p className="question">{turn.question}</p>
            {turn.error && <p className="error" role="alert">{turn.error}</p>}
            {turn.answer && <Answer answer={turn.answer} />}
            {!turn.answer && !turn.error && <p className="thinking">בודק את הנתונים ואת הנהלים…</p>}
          </div>
        ))}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); ask(question); }}>
        {context && (
          <span className="context">
            בהקשר של <bdi>{context}</bdi>
            <button type="button" aria-label="הסרת ההפקדה מהשאלה" onClick={() => setIgnoredId(context)}>×</button>
          </span>
        )}
        <div className="ask">
          <input aria-label="שאלה לעוזר" placeholder="מה רצית לברר?" maxLength={2000} value={question} onChange={(e) => setQuestion(e.target.value)} />
          <button className="primary" disabled={busy || !question.trim()}>שאלה</button>
        </div>
      </form>
    </aside>
  );
}

const REASONS: [FeedbackReason, string][] = [
  ['wrong', 'התשובה שגויה'],
  ['unclear', 'לא ברורה'],
  ['off_topic', 'לא מה ששאלתי'],
];

function Feedback({ questionId }: { questionId: string }) {
  const [state, setState] = useState<'ask' | 'sending' | 'why' | 'done'>('ask');
  const [error, setError] = useState('');
  // A "no" is saved at once; the reason is extra, so leaving it out loses nothing.
  const rate = (helpful: boolean, reason?: FeedbackReason) => {
    const before = reason ? 'why' : 'ask';
    setState('sending');
    setError('');
    api.rate(questionId, helpful, reason).then(
      () => setState(helpful || reason ? 'done' : 'why'),
      (err) => {
        setState(before);
        setError(errorText(err));
      },
    );
  };
  if (state === 'done') return <p className="feedback" role="status">תודה על המשוב.</p>;
  if (state === 'why') {
    return (
      <div className="feedback">
        <span role="status">תודה. מה לא עזר?</span>
        {REASONS.map(([reason, label]) => (
          <button key={reason} type="button" onClick={() => rate(false, reason)}>{label}</button>
        ))}
        {error && <span className="error" role="alert">{error}</span>}
      </div>
    );
  }
  return (
    <div className="feedback">
      <span>האם זה ענה על השאלה?</span>
      <button type="button" disabled={state === 'sending'} onClick={() => rate(true)}>כן</button>
      <button type="button" disabled={state === 'sending'} onClick={() => rate(false)}>לא</button>
      {error && <span className="error" role="alert">{error}</span>}
    </div>
  );
}

function Answer({ answer }: { answer: AssistantAnswer }) {
  return (
    <>
      {/* Rendered as text, so nothing the model writes can become HTML. Citations get their own text direction. */}
      <p className={`answer ${answer.status}`}>
        {answer.text.split(/(\[[^\]]+\])/).map((part, i) => (i % 2 === 1 ? <bdi key={i} className="ref">{part}</bdi> : part))}
      </p>
      {answer.citations.map((c) => (
        <details className="source" key={refText(c)}>
          <summary>
            <bdi className="ref">{refText(c)}</bdi> {c.heading}
            {c.status === 'archived' && <span className="badge">הוחלפה</span>}
          </summary>
          <p>{c.text}</p>
        </details>
      ))}
      {answer.status === 'answered' && answer.questionId && <Feedback questionId={answer.questionId} />}
      {answer.trace.length > 0 && (
        <details className="trace">
          <summary>{answer.trace.length === 1 ? 'פעולה אחת של העוזר' : `${answer.trace.length} פעולות של העוזר`}</summary>
          <ol dir="ltr">
            {answer.trace.map((t, i) => (
              <li key={i}>
                <code>{t.name}({JSON.stringify(t.input)})</code>
                <span>{t.outcome} · <bdi>{t.summary}</bdi></span>
              </li>
            ))}
          </ol>
        </details>
      )}
    </>
  );
}
