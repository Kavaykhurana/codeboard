import { useState } from 'react';
import client, { getApiError } from '../../api/client';
import styles from './CommentThread.module.css';

function formatDate(value) {
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function CommentCard({ comment, compact = false }) {
  return (
    <article className={`${styles.comment} ${compact ? styles.reply : ''}`}>
      <div className={styles.commentMeta}>
        <strong>@{comment.author_username || 'unknown'}</strong>
        <span>{formatDate(comment.created_at)}</span>
      </div>
      <p>{comment.body}</p>
      {comment.resolved && <span className={styles.resolved}>Resolved</span>}
    </article>
  );
}

export default function CommentThread({
  snippetId,
  lineNumber,
  thread,
  isAuthor,
  isReviewer,
  onCommentAdded,
  onResolved
}) {
  const [body, setBody] = useState('');
  const [replyBody, setReplyBody] = useState('');
  const [replyOpen, setReplyOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const canComment = isAuthor || isReviewer;
  const isResolved = Boolean(thread?.root?.resolved);

  async function addComment(parentId = null) {
    const value = parentId ? replyBody : body;
    if (!value.trim()) {
      setError('Comment cannot be empty');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const res = await client.post(`/snippets/${snippetId}/comments`, {
        line_number: lineNumber,
        body: value.trim(),
        parent_id: parentId
      });
      onCommentAdded(res.data);
      setBody('');
      setReplyBody('');
      setReplyOpen(false);
    } catch (err) {
      setError(getApiError(err, 'Unable to save comment'));
    } finally {
      setSubmitting(false);
    }
  }

  async function resolveThread() {
    if (!thread?.root) return;
    setSubmitting(true);
    setError('');

    try {
      const res = await client.patch(`/snippets/${snippetId}/comments/${thread.root.id}/resolve`);
      onResolved(res.data);
    } catch (err) {
      setError(getApiError(err, 'Unable to resolve thread'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className={styles.thread}>
      <div className={styles.header}>
        <div>
          <h2>Line {lineNumber}</h2>
          <span>{thread?.root ? 'Thread activity' : 'No thread yet'}</span>
        </div>

        {thread?.root && isAuthor && !isResolved && (
          <button className="button buttonGhost" type="button" onClick={resolveThread} disabled={submitting}>
            Resolve
          </button>
        )}
      </div>

      {error && <div className="errorBox">{error}</div>}

      {thread?.root ? (
        <div className={styles.timeline}>
          <CommentCard comment={thread.root} />
          {thread.replies.map((reply) => (
            <CommentCard key={reply.id} comment={reply} compact />
          ))}
        </div>
      ) : (
        <div className={styles.empty}>Start a focused review thread on this exact line.</div>
      )}

      {canComment && !isResolved && !thread?.root && (
        <div className={styles.composer}>
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Add a line-anchored comment..."
          />
          <button className="button buttonPrimary" type="button" onClick={() => addComment()} disabled={submitting}>
            Add Comment
          </button>
        </div>
      )}

      {canComment && !isResolved && thread?.root && (
        <div className={styles.replyActions}>
          {!replyOpen ? (
            <button className="button buttonSecondary" type="button" onClick={() => setReplyOpen(true)}>
              Reply
            </button>
          ) : (
            <div className={styles.composer}>
              <textarea
                value={replyBody}
                onChange={(event) => setReplyBody(event.target.value)}
                placeholder="Reply to this thread..."
              />
              <div className={styles.composerActions}>
                <button className="button buttonPrimary" type="button" onClick={() => addComment(thread.root.id)} disabled={submitting}>
                  Add Reply
                </button>
                <button className="button buttonGhost" type="button" onClick={() => setReplyOpen(false)}>
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

