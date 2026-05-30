const router = require('express').Router({ mergeParams: true });
const pool = require('../config/db');
const auth = require('../middleware/auth');
const { createNotification } = require('../services/notificationService');

router.post('/', auth, async (req, res, next) => {
  try {
    const { reviewer_id: reviewerId } = req.body;

    if (!reviewerId) {
      return res.status(400).json({ error: 'reviewer_id required' });
    }

    const snippetResult = await pool.query('SELECT * FROM snippets WHERE id = $1', [req.params.id]);
    if (snippetResult.rows.length === 0) {
      return res.status(404).json({ error: 'Snippet not found' });
    }

    const snippet = snippetResult.rows[0];
    if (snippet.author_id !== req.user.id) {
      return res.status(403).json({ error: 'Not the author' });
    }

    if (reviewerId === req.user.id) {
      return res.status(400).json({ error: 'Cannot assign yourself' });
    }

    const reviewerResult = await pool.query('SELECT id, username FROM users WHERE id = $1', [reviewerId]);
    if (reviewerResult.rows.length === 0) {
      return res.status(404).json({ error: 'Reviewer not found' });
    }

    const assignmentResult = await pool.query(
      `INSERT INTO review_assignments (snippet_id, reviewer_id)
       VALUES ($1, $2)
       ON CONFLICT DO NOTHING
       RETURNING id, reviewer_id, assigned_at`,
      [req.params.id, reviewerId]
    );

    if (snippet.status === 'submitted') {
      await pool.query('UPDATE snippets SET status = $1 WHERE id = $2', ['in_review', req.params.id]);
    }

    if (assignmentResult.rows.length > 0) {
      await createNotification({
        userId: reviewerId,
        actorId: req.user.id,
        type: 'review_assigned',
        snippetId: req.params.id
      });
    }

    const reviewer = reviewerResult.rows[0];
    return res.status(201).json({
      ...(assignmentResult.rows[0] || { reviewer_id: reviewerId, assigned_at: new Date().toISOString() }),
      username: reviewer.username,
      alreadyAssigned: assignmentResult.rows.length === 0
    });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:reviewer_id', auth, async (req, res, next) => {
  try {
    const snippet = await pool.query('SELECT author_id FROM snippets WHERE id = $1', [req.params.id]);

    if (snippet.rows.length === 0) {
      return res.status(404).json({ error: 'Snippet not found' });
    }

    if (snippet.rows[0].author_id !== req.user.id) {
      return res.status(403).json({ error: 'Not the author' });
    }

    await pool.query(
      'DELETE FROM review_assignments WHERE snippet_id = $1 AND reviewer_id = $2',
      [req.params.id, req.params.reviewer_id]
    );

    return res.json({ message: 'Reviewer removed' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

