const router = require('express').Router();
const pool = require('../config/db');
const auth = require('../middleware/auth');
const { createNotification } = require('../services/notificationService');

async function getSnippetById(id) {
  const result = await pool.query('SELECT * FROM snippets WHERE id = $1', [id]);
  return result.rows[0] || null;
}

async function userCanViewSnippet(snippetId, userId) {
  const result = await pool.query(
    `SELECT s.id
     FROM snippets s
     LEFT JOIN review_assignments ra ON ra.snippet_id = s.id AND ra.reviewer_id = $2
     WHERE s.id = $1 AND (s.author_id = $2 OR ra.reviewer_id = $2)`,
    [snippetId, userId]
  );
  return result.rows.length > 0;
}

router.get('/', auth, async (req, res, next) => {
  try {
    const { type = 'mine' } = req.query;
    let query;

    if (type === 'assigned') {
      query = `
        SELECT s.*, u.username AS author_username,
               (SELECT COUNT(*)::int FROM inline_comments c WHERE c.snippet_id = s.id) AS comment_count
        FROM snippets s
        JOIN review_assignments ra ON ra.snippet_id = s.id
        JOIN users u ON u.id = s.author_id
        WHERE ra.reviewer_id = $1
        ORDER BY s.updated_at DESC
      `;
    } else {
      query = `
        SELECT s.*, u.username AS author_username,
               (SELECT COUNT(*)::int FROM inline_comments c WHERE c.snippet_id = s.id) AS comment_count
        FROM snippets s
        JOIN users u ON u.id = s.author_id
        WHERE s.author_id = $1
        ORDER BY s.updated_at DESC
      `;
    }

    const result = await pool.query(query, [req.user.id]);
    return res.json(result.rows);
  } catch (err) {
    return next(err);
  }
});

router.post('/', auth, async (req, res, next) => {
  try {
    const { title, description, code, language } = req.body;

    if (!title || !code || !language) {
      return res.status(400).json({ error: 'title, code, and language are required' });
    }

    if (title.trim().length < 3 || title.trim().length > 120) {
      return res.status(400).json({ error: 'Title must be between 3 and 120 characters' });
    }

    const result = await pool.query(
      `INSERT INTO snippets (author_id, title, description, code, language)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [req.user.id, title.trim(), description?.trim() || null, code, language]
    );

    return res.status(201).json(result.rows[0]);
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', auth, async (req, res, next) => {
  try {
    const canView = await userCanViewSnippet(req.params.id, req.user.id);
    if (!canView) {
      return res.status(404).json({ error: 'Snippet not found' });
    }

    const snippetResult = await pool.query(
      `SELECT s.*, u.username AS author_username
       FROM snippets s
       JOIN users u ON u.id = s.author_id
       WHERE s.id = $1`,
      [req.params.id]
    );

    const assignmentsResult = await pool.query(
      `SELECT ra.id, ra.reviewer_id, u.username, ra.assigned_at
       FROM review_assignments ra
       JOIN users u ON u.id = ra.reviewer_id
       WHERE ra.snippet_id = $1
       ORDER BY ra.assigned_at ASC`,
      [req.params.id]
    );

    const verdictsResult = await pool.query(
      `SELECT rv.*, u.username AS reviewer_username
       FROM review_verdicts rv
       JOIN users u ON u.id = rv.reviewer_id
       WHERE rv.snippet_id = $1
       ORDER BY rv.submitted_at ASC`,
      [req.params.id]
    );

    return res.json({
      ...snippetResult.rows[0],
      reviewers: assignmentsResult.rows,
      verdicts: verdictsResult.rows
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/status', auth, async (req, res, next) => {
  try {
    const { status } = req.body;
    const allowedTargets = ['submitted', 'closed'];

    if (!allowedTargets.includes(status)) {
      return res.status(400).json({ error: 'Invalid status transition' });
    }

    const snippet = await getSnippetById(req.params.id);
    if (!snippet) {
      return res.status(404).json({ error: 'Snippet not found' });
    }

    if (snippet.author_id !== req.user.id) {
      return res.status(403).json({ error: 'Not the author' });
    }

    const validTransitions = {
      draft: ['submitted'],
      changes_requested: ['submitted'],
      in_review: ['closed']
    };

    if (!validTransitions[snippet.status]?.includes(status)) {
      return res.status(400).json({ error: `Cannot transition from ${snippet.status} to ${status}` });
    }

    const result = await pool.query(
      'UPDATE snippets SET status = $1 WHERE id = $2 RETURNING *',
      [status, req.params.id]
    );

    const reviewers = await pool.query(
      'SELECT reviewer_id FROM review_assignments WHERE snippet_id = $1',
      [req.params.id]
    );

    await Promise.all(
      reviewers.rows
        .filter((reviewer) => reviewer.reviewer_id !== req.user.id)
        .map((reviewer) =>
          createNotification({
            userId: reviewer.reviewer_id,
            actorId: req.user.id,
            type: 'status_changed',
            snippetId: req.params.id
          })
        )
    );

    return res.json(result.rows[0]);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

