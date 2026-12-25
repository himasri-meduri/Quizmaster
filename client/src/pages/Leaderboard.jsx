import { useEffect, useState } from 'react';
import { useAuth } from '../AuthContext.jsx';
import { api } from '../api.js';

export default function Leaderboard() {
  const { user } = useAuth();
  const [period, setPeriod] = useState('all'); // Default to All time so data shows immediately
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    api(`/leaderboard?period=${period}`)
      .then((data) => setRows(Array.isArray(data) ? data : []))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [period]);

  const top3 = rows.slice(0, 3);
  const podium = [top3[1], top3[0], top3[2]].filter(Boolean);
  const rest = rows.slice(3);
  const isMe = (row) => String(row.id) === String(user?.id);

  return (
    <main className="page leaderboard-page">
      <div className="page-head">
        <div>
          <h1>Leaderboard</h1>
          <p className="muted">Top players ranked by total points.</p>
        </div>
        <div className="toggle">
          <button className={period === 'week' ? 'on' : ''} onClick={() => setPeriod('week')}>
            This week
          </button>
          <button className={period === 'all' ? 'on' : ''} onClick={() => setPeriod('all')}>
            All time
          </button>
        </div>
      </div>

      {loading && <p className="muted">Loading leaderboard…</p>}
      {error && <div className="error">{error}</div>}

      {!loading && !error && rows.length === 0 && (
        <p className="muted">No quiz attempts yet. Play a quiz to appear here!</p>
      )}

      {!loading && rows.length > 0 && (
        <>
          <div className="podium-new">
            {podium.map((p, idx) => {
              const rank = idx === 1 ? 1 : idx === 0 ? 2 : 3;
              const me = isMe(p);
              return (
                <div key={p.id} className={`podium-new-card rank-${rank} ${me ? 'is-me' : ''}`}>
                  {me && rank === 1 && <div className="you-badge">You're #1!</div>}
                  <div className={`medal medal-${rank}`}><span>{rank}</span></div>
                  <div className="podium-rank-label">Rank {rank}</div>
                  <div className="podium-name">{p.name}{me ? ' (You)' : ''}</div>
                  <div className="podium-pts"><span className="star">★</span> {p.points} pts</div>
                </div>
              );
            })}
          </div>

          {rest.length > 0 && (
            <div className="card table-card leaderboard-table">
              <table>
                <thead>
                  <tr>
                    <th>🏆 Rank</th>
                    <th>👤 Player</th>
                    <th>📋 Quizzes</th>
                    <th>🎯 Accuracy</th>
                    <th>★ Points</th>
                  </tr>
                </thead>
                <tbody>
                  {rest.map((r, i) => (
                    <tr key={r.id} className={isMe(r) ? 'row-me' : ''}>
                      <td>{i + 4}</td>
                      <td>
                        <span className="avatar sm" style={{ display: 'inline-grid', marginRight: 8 }}>
                          {r.name[0].toUpperCase()}
                        </span>
                        {r.name}{isMe(r) ? ' (You)' : ''}
                      </td>
                      <td>{r.quizzes}</td>
                      <td>{r.accuracy}%</td>
                      <td>{r.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </main>
  );
}

