import { useEffect, useMemo, useState } from 'react';
import client, { getApiError } from '../../api/client';
import useDebounce from '../../hooks/useDebounce';
import styles from './ReviewerSearch.module.css';

export default function ReviewerSearch({ snippetId, assignedReviewers, onAssigned }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [assigningId, setAssigningId] = useState('');
  const [error, setError] = useState('');
  const debouncedQuery = useDebounce(query, 300);

  const assignedIds = useMemo(
    () => new Set((assignedReviewers || []).map((reviewer) => reviewer.reviewer_id)),
    [assignedReviewers]
  );

  useEffect(() => {
    let cancelled = false;

    async function search() {
      if (debouncedQuery.trim().length < 2) {
        setResults([]);
        return;
      }

      setLoading(true);
      setError('');

      try {
        const res = await client.get('/users/search', { params: { q: debouncedQuery.trim() } });
        if (!cancelled) setResults(res.data);
      } catch (err) {
        if (!cancelled) setError(getApiError(err, 'Unable to search reviewers'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    search();
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery]);

  async function assignReviewer(user) {
    setAssigningId(user.id);
    setError('');

    try {
      const res = await client.post(`/snippets/${snippetId}/assignments`, { reviewer_id: user.id });
      onAssigned({
        reviewer_id: res.data.reviewer_id || user.id,
        username: res.data.username || user.username,
        assigned_at: res.data.assigned_at
      });
      setQuery('');
      setResults([]);
    } catch (err) {
      setError(getApiError(err, 'Unable to assign reviewer'));
    } finally {
      setAssigningId('');
    }
  }

  return (
    <section className={styles.search}>
      <div className={styles.header}>
        <h2>Reviewers</h2>
        <span>Assign teammates by username</span>
      </div>

      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search usernames..."
        aria-label="Search reviewers"
      />

      {error && <div className="errorBox">{error}</div>}
      {loading && <div className={styles.hint}>Searching...</div>}

      {results.length > 0 && (
        <div className={styles.results}>
          {results.map((user) => {
            const assigned = assignedIds.has(user.id);
            return (
              <div className={styles.result} key={user.id}>
                <span>@{user.username}</span>
                <button
                  className="button buttonSecondary"
                  type="button"
                  onClick={() => assignReviewer(user)}
                  disabled={assigned || assigningId === user.id}
                >
                  {assigned ? 'Assigned' : assigningId === user.id ? 'Assigning...' : 'Assign'}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

