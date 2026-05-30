import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import client, { getApiError } from '../api/client';
import StatusBadge from '../components/StatusBadge/StatusBadge';

function formatDate(value) {
  return new Date(value).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

function SnippetCard({ snippet }) {
  return (
    <Link to={`/snippets/${snippet.id}`} className="snippetCard">
      <div className="snippetCardHeader">
        <div>
          <h2>{snippet.title}</h2>
          <span>by @{snippet.author_username}</span>
        </div>
        <StatusBadge status={snippet.status} />
      </div>
      <div className="snippetCardMeta">
        <span className="languageTag">{snippet.language}</span>
        <span>{snippet.comment_count || 0} comments</span>
        <span>Updated {formatDate(snippet.updated_at)}</span>
      </div>
    </Link>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('mine');
  const [snippets, setSnippets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function fetchSnippets() {
      setLoading(true);
      setError('');

      try {
        const res = await client.get('/snippets', { params: { type: activeTab } });
        if (!cancelled) setSnippets(res.data);
      } catch (err) {
        if (!cancelled) setError(getApiError(err, 'Unable to load snippets'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchSnippets();
    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  return (
    <div className="pageStack">
      <section className="pageHeader">
        <div>
          <h1>Review queue</h1>
          <p>Track your submissions, assigned reviews, inline feedback, and verdicts.</p>
        </div>
        <button className="button buttonPrimary" type="button" onClick={() => navigate('/snippets/new')}>
          New Snippet
        </button>
      </section>

      <section className="toolbar">
        <div className="segmentedControl" role="tablist" aria-label="Snippet filters">
          <button
            type="button"
            className={activeTab === 'mine' ? 'active' : ''}
            onClick={() => setActiveTab('mine')}
          >
            My Submissions
          </button>
          <button
            type="button"
            className={activeTab === 'assigned' ? 'active' : ''}
            onClick={() => setActiveTab('assigned')}
          >
            Assigned to Me
          </button>
        </div>
      </section>

      {error && <div className="errorBox">{error}</div>}
      {loading ? (
        <div className="loadingBox">Loading snippets...</div>
      ) : snippets.length === 0 ? (
        <div className="emptyState">
          <h2>{activeTab === 'mine' ? 'No snippets yet' : 'No assigned reviews'}</h2>
          <p>
            {activeTab === 'mine'
              ? 'No snippets yet - create your first one.'
              : 'Assigned review work will appear here.'}
          </p>
          {activeTab === 'mine' && (
            <button className="button buttonSecondary" type="button" onClick={() => navigate('/snippets/new')}>
              Create snippet
            </button>
          )}
        </div>
      ) : (
        <div className="snippetGrid">
          {snippets.map((snippet) => (
            <SnippetCard key={snippet.id} snippet={snippet} />
          ))}
        </div>
      )}
    </div>
  );
}

