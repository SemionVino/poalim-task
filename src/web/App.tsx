import { useEffect, useState } from 'react';
import type { User } from '../shared/types';
import { api, ApiError, errorText } from './api';
import { Deposits } from './Deposits';
import { Intake } from './Intake';
import { ROLE } from './labels';
import { Login } from './Login';

export function App() {
  const [user, setUser] = useState<User | null>();
  const [error, setError] = useState('');

  useEffect(() => {
    api.session().then(setUser, (err) => {
      setUser(null);
      if (!(err instanceof ApiError && err.status === 401)) setError(errorText(err));
    });
  }, []);

  // Tabs share one session. If another tab switched the user, this one must not keep showing the previous user's data.
  const signedIn = Boolean(user);
  useEffect(() => {
    if (!signedIn) return;
    const recheck = () =>
      api.session().then(
        (current) => setUser((shown) => (shown && shown.id !== current.id ? current : shown)),
        (err) => {
          if (err instanceof ApiError && err.status === 401) setUser(null);
        },
      );
    window.addEventListener('focus', recheck);
    document.addEventListener('visibilitychange', recheck);
    return () => {
      window.removeEventListener('focus', recheck);
      document.removeEventListener('visibilitychange', recheck);
    };
  }, [signedIn]);

  if (user === undefined) return <p className="loading">טוען…</p>;
  if (user === null) return <Login onSignIn={setUser} initialError={error} />;

  const signOut = () => {
    setError('');
    // The screen is cleared even if the server cannot be reached.
    api.signOut().catch(() => {}).finally(() => setUser(null));
  };
  return (
    <>
      <header className="top">
        <strong className="brand">תפעול הפקדות</strong>
        <span className="who">
          {user.name} · {ROLE[user.role]} · <bdi>{user.branches.join(', ')}</bdi>
        </span>
        <button className="quiet" onClick={signOut}>החלפת משתמש</button>
      </header>
      {/* The key makes React discard everything on screen, including the assistant, when the user changes. */}
      <main key={user.id}>{user.role === 'ops' ? <Intake /> : <Deposits user={user} />}</main>
    </>
  );
}
