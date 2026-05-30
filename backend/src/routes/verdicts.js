const router = require('express').Router({ mergeParams: true });
const pool = require('../config/db');
const auth = require('../middleware/auth');
const { createNotification } = require('../services/notificationService');
const { evaluateSnippetStatus } = require('../services/statusService');

router.post('/', auth, async (req, res, next) => {
  try {
    const { verdict, summary } = req.body;

    if (!['approved', 'changes_requested'].includes(verdict)) {
      return res.status(400).json({ error: 'verdict must be approved or changes_requested' });
    }

    const assignment = await pool.query(
      'SELECT id FROM review_assignments WHERE snippet_id = $1 AND reviewer_id = $2',
      [req.params.id, req.user.id]
    );

    if (assignment.rows.length === 0) {
      return res.status(403).json({ error: 'Not an assigned reviewer' });
    }

    const existing = await pool.query(
      'SELECT id FROM review_verdicts WHERE snippet_id = $1 AND reviewer_id = $2',
      [req.params.id, req.user.id]
    );

    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Verdict already submitted' });
    }

    const result = await pool.query(
      `INSERT INTO review_verdicts (snippet_id, reviewer_id, verdict, summary)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [req.params.id, req.user.id, verdict, summary?.trim() || null]
    );

    await evaluateSnippetStatus(req.params.id);

    const snippet = await pool.query('SELECT author_id FROM snippets WHERE id = $1', [req.params.id]);
    if (snippet.rows[0]?.author_id && snippet.rows[0].author_id !== req.user.id) {
      await createNotification({
        userId: snippet.rows[0].author_id,
        actorId: req.user.id,
        type: 'verdict_submitted',
        snippetId: req.params.id
      });
    }

    return res.status(201).json(result.rows[0]);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

