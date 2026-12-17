import { useEffect, useState } from 'react';
import type { User } from '../shared/types';
import { api, errorText } from './api';
import { ROLE } from './labels';

export function Login({ onSignIn, initialError }: { onSignIn: (user: User) => void; initialError: string }) {
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.demoUsers().then(setUsers, (err) => setError(errorText(err)));
  }, []);

  const signIn = (id: string) => {
    setBusy(true);
    api.signIn(id).then(onSignIn, (err) => {
      setError(errorText(err));
      setBusy(false);
    });
  };
  return (
    <div className="login">
      <h1>תפעול הפקדות</h1>
      <p>זהויות להדגמה. השרת קובע את התפקיד והסניף של כל משתמש.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <ul>
        {users.map((u) => (
          <li key={u.id}>
            <button disabled={busy} onClick={() => signIn(u.id)}>
              <strong>{u.name}</strong>
              <span>{ROLE[u.role]} · <bdi>{u.branches.join(', ')}</bdi></span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
