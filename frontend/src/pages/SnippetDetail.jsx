import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import client, { getApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import CodePanel from '../components/CodePanel/CodePanel';
import CommentThread from '../components/CommentThread/CommentThread';
import ReviewerSearch from '../components/ReviewerSearch/ReviewerSearch';
import StatusBadge from '../components/StatusBadge/StatusBadge';

function groupComments(comments) {
  const byId = new Map(comments.map((comment) => [comment.id, comment]));

  return comments.reduce((acc, comment) => {
    if (!comment.parent_id) {
      if (!acc[comment.line_number]) {
        acc[comment.line_number] = { root: comment, replies: [] };
      } else {
        acc[comment.line_number].root = comment;
      }
      return acc;
    }

    const parent = byId.get(comment.parent_id);
    if (parent) {
      const line = parent.line_number;
      if (!acc[line]) {
        acc[line] = { root: parent, replies: [] };
      }
      acc[line].replies.push(comment);
    }

    return acc;
  }, {});
}

function VerdictPanel({ snippetId, onSubmitted }) {
  const [verdict, setVerdict] = useState('approved');
  const [summary, setSummary] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submitVerdict(event) {
    event.preventDefault();
    setLoading(true);
    setError('');

    try {
      await client.post(`/snippets/${snippetId}/verdict`, { verdict, summary });
      await onSubmitted();
    } catch (err) {
      setError(getApiError(err, 'Unable to submit verdict'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="sideSection" onSubmit={submitVerdict}>
      <div className="sectionTitle">
        <h2>Verdict</h2>
        <span>One final review decision</span>
      </div>

      <div className="radioStack">
        <label>
          <input
            type="radio"
            name="verdict"
            value="approved"
            checked={verdict === 'approved'}
            onChange={(event) => setVerdict(event.target.value)}
          />
          Approve
        </label>
        <label>
          <input
            type="radio"
            name="verdict"
            value="changes_requested"
            checked={verdict === 'changes_requested'}
            onChange={(event) => setVerdict(event.target.value)}
          />
          Request changes
        </label>
      </div>

      <textarea
        value={summary}
        onChange={(event) => setSummary(event.target.value)}
        placeholder="Optional summary for the author..."
      />

      {error && <div className="errorBox">{error}</div>}

      <button className="button buttonPrimary fullWidth" type="submit" disabled={loading}>
        {loading ? 'Submitting...' : 'Submit verdict'}
      </button>
    </form>
  );
}

export default function SnippetDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [snippet, setSnippet] = useState(null);
  const [comments, setComments] = useState([]);
  const [selectedLine, setSelectedLine] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [statusLoading, setStatusLoading] = useState(false);

  async function loadSnippet() {
    const [snippetRes, commentsRes] = await Promise.all([
      client.get(`/snippets/${id}`),
      client.get(`/snippets/${id}/comments`)
    ]);
    setSnippet(snippetRes.data);
    setComments(commentsRes.data);
  }

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError('');

      try {
        const [snippetRes, commentsRes] = await Promise.all([
          client.get(`/snippets/${id}`),
          client.get(`/snippets/${id}/comments`)
        ]);
        if (!cancelled) {
          setSnippet(snippetRes.data);
          setComments(commentsRes.data);
        }
      } catch (err) {
        if (!cancelled) setError(getApiError(err, 'Unable to load snippet'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const commentsByLine = useMemo(() => groupComments(comments), [comments]);
  const isAuthor = snippet?.author_id === user?.id;
  const isReviewer = snippet?.reviewers?.some((reviewer) => reviewer.reviewer_id === user?.id);
  const existingVerdict = snippet?.verdicts?.find((verdict) => verdict.reviewer_id === user?.id);

  async function updateStatus(nextStatus) {
    setStatusLoading(true);
    setActionError('');

    try {
      const res = await client.patch(`/snippets/${id}/status`, { status: nextStatus });
      setSnippet((prev) => ({ ...prev, status: res.data.status }));
    } catch (err) {
      setActionError(getApiError(err, 'Unable to update status'));
    } finally {
      setStatusLoading(false);
    }
  }

  function handleAssigned(reviewer) {
    setSnippet((prev) => {
      const exists = prev.reviewers.some((item) => item.reviewer_id === reviewer.reviewer_id);
      return {
        ...prev,
        status: prev.status === 'submitted' ? 'in_review' : prev.status,
        reviewers: exists ? prev.reviewers : [...prev.reviewers, reviewer]
      };
    });
  }

  if (loading) return <div className="loadingBox">Loading review...</div>;
  if (error) {
    return (
      <div className="emptyState">
        <h1>Unable to load review</h1>
        <p>{error}</p>
        <button className="button buttonSecondary" type="button" onClick={() => navigate('/dashboard')}>
          Back to dashboard
        </button>
      </div>
    );
  }
  if (!snippet) return null;

  return (
    <div className="pageStack">
      <section className="snippetHero">
        <div className="snippetTitleBlock">
          <button className="linkButton" type="button" onClick={() => navigate('/dashboard')}>
            Back to dashboard
          </button>
          <div className="snippetTitleRow">
            <h1>{snippet.title}</h1>
            <StatusBadge status={snippet.status} />
          </div>
          <p>{snippet.description || 'No description provided.'}</p>
          <div className="snippetMetaLine">
            <span>Author @{snippet.author_username}</span>
            <span className="languageTag">{snippet.language}</span>
            <span>{comments.length} comments</span>
          </div>
        </div>

        {isAuthor && (
          <div className="statusActions">
            {(snippet.status === 'draft' || snippet.status === 'changes_requested') && (
              <button
                className="button buttonPrimary"
                type="button"
                onClick={() => updateStatus('submitted')}
                disabled={statusLoading}
              >
                Submit for Review
              </button>
            )}
            {snippet.status === 'in_review' && (
              <button
                className="button buttonSecondary"
                type="button"
                onClick={() => updateStatus('closed')}
                disabled={statusLoading}
              >
                Close Review
              </button>
            )}
          </div>
        )}
      </section>

      {actionError && <div className="errorBox">{actionError}</div>}

      <section className="reviewLayout">
        <div className="codeColumn">
          <CodePanel
            code={snippet.code}
            language={snippet.language === 'c++' ? 'cpp' : snippet.language}
            comments={comments}
            selectedLine={selectedLine}
            onLineClick={setSelectedLine}
          />
        </div>

        <aside className="reviewSidebar">
          <div className="sideSection">
            {selectedLine ? (
              <CommentThread
                snippetId={id}
                lineNumber={selectedLine}
                thread={commentsByLine[selectedLine] || null}
                isAuthor={isAuthor}
                isReviewer={isReviewer}
                onCommentAdded={(comment) => setComments((prev) => [...prev, comment])}
                onResolved={(updatedComment) =>
                  setComments((prev) =>
                    prev.map((comment) => (comment.id === updatedComment.id ? { ...comment, ...updatedComment } : comment))
                  )
                }
              />
            ) : (
              <div className="linePrompt">
                <h2>Pick a line</h2>
                <p>Click any line in the editor to view or add comments.</p>
              </div>
            )}
          </div>

          {isAuthor && (
            <div className="sideSection">
              <ReviewerSearch
                snippetId={id}
                assignedReviewers={snippet.reviewers}
                onAssigned={handleAssigned}
              />
            </div>
          )}

          {isReviewer && snippet.status === 'in_review' && !existingVerdict && (
            <VerdictPanel snippetId={id} onSubmitted={loadSnippet} />
          )}

          <div className="sideSection">
            <div className="sectionTitle">
              <h2>Reviewers</h2>
              <span>{snippet.reviewers.length} assigned</span>
            </div>

            {snippet.reviewers.length === 0 ? (
              <div className="mutedBox">No reviewers assigned yet.</div>
            ) : (
              <div className="reviewerList">
                {snippet.reviewers.map((reviewer) => {
                  const verdict = snippet.verdicts?.find((item) => item.reviewer_id === reviewer.reviewer_id);
                  return (
                    <div className="reviewerRow" key={reviewer.reviewer_id}>
                      <span>@{reviewer.username}</span>
                      {verdict ? (
                        <span className={`verdict ${verdict.verdict}`}>{verdict.verdict.replace('_', ' ')}</span>
                      ) : (
                        <span className="pending">pending</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </section>
    </div>
  );
}

