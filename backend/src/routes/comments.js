const router = require('express').Router({ mergeParams: true });
const pool = require('../config/db');
const auth = require('../middleware/auth');
const { commentLimiter } = require('../middleware/rateLimiter');
const { createNotification } = require('../services/notificationService');

async function getSnippetAccess(snippetId, userId) {
  const snippetResult = await pool.query('SELECT author_id, status FROM snippets WHERE id = $1', [snippetId]);
  if (snippetResult.rows.length === 0) {
    return null;
  }

  const assignmentResult = await pool.query(
    'SELECT id FROM review_assignments WHERE snippet_id = $1 AND reviewer_id = $2',
    [snippetId, userId]
  );

  const snippet = snippetResult.rows[0];
  return {
    snippet,
    isAuthor: snippet.author_id === userId,
    isReviewer: assignmentResult.rows.length > 0
  };
}

router.get('/', auth, async (req, res, next) => {
  try {
    const access = await getSnippetAccess(req.params.id, req.user.id);
    if (!access || (!access.isAuthor && !access.isReviewer)) {
      return res.status(404).json({ error: 'Snippet not found' });
    }

    const result = await pool.query(
      `SELECT c.*, u.username AS author_username
       FROM inline_comments c
       JOIN users u ON u.id = c.author_id
       WHERE c.snippet_id = $1
       ORDER BY c.line_number ASC, c.created_at ASC`,
      [req.params.id]
    );

    return res.json(result.rows);
  } catch (err) {
    return next(err);
  }
});

router.post('/', auth, commentLimiter, async (req, res, next) => {
  try {
    const { line_number: lineNumber, body, parent_id: parentId } = req.body;

    if (!lineNumber || !body?.trim()) {
      return res.status(400).json({ error: 'line_number and body required' });
    }

    const access = await getSnippetAccess(req.params.id, req.user.id);
    if (!access) {
      return res.status(404).json({ error: 'Snippet not found' });
    }

    if (access.snippet.status === 'draft') {
      return res.status(403).json({ error: 'Cannot comment on a draft' });
    }

    if (!access.isAuthor && !access.isReviewer) {
      return res.status(403).json({ error: 'Access denied' });
    }

    let parent = null;
    if (parentId) {
      const parentResult = await pool.query(
        'SELECT id, author_id, line_number FROM inline_comments WHERE id = $1 AND snippet_id = $2 AND parent_id IS NULL',
        [parentId, req.params.id]
      );

      if (parentResult.rows.length === 0) {
        return res.status(400).json({ error: 'Parent comment not found' });
      }

      parent = parentResult.rows[0];
    }

    const result = await pool.query(
      `INSERT INTO inline_comments (snippet_id, author_id, line_number, body, parent_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [req.params.id, req.user.id, parent ? parent.line_number : lineNumber, body.trim(), parentId || null]
    );
    const comment = result.rows[0];

    const notifyType = parentId ? 'comment_replied' : 'comment_added';
    const notifyUserId = parentId ? parent.author_id : access.snippet.author_id;

    if (notifyUserId !== req.user.id) {
      await createNotification({
        userId: notifyUserId,
        actorId: req.user.id,
        type: notifyType,
        snippetId: req.params.id,
        commentId: comment.id
      });
    }

    return res.status(201).json({ ...comment, author_username: req.user.username });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:commentId/resolve', auth, async (req, res, next) => {
  try {
    const access = await getSnippetAccess(req.params.id, req.user.id);
    if (!access) {
      return res.status(404).json({ error: 'Snippet not found' });
    }

    if (!access.isAuthor) {
      return res.status(403).json({ error: 'Only author can resolve threads' });
    }

    const result = await pool.query(
      `UPDATE inline_comments
       SET resolved = true, resolved_by = $1, resolved_at = now()
       WHERE id = $2 AND snippet_id = $3 AND parent_id IS NULL
       RETURNING *`,
      [req.user.id, req.params.commentId, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    const comment = result.rows[0];
    if (comment.author_id !== req.user.id) {
      await createNotification({
        userId: comment.author_id,
        actorId: req.user.id,
        type: 'thread_resolved',
        snippetId: req.params.id,
        commentId: comment.id
      });
    }

    return res.json(comment);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

