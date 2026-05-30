const router = require('express').Router();
const pool = require('../config/db');
const auth = require('../middleware/auth');

router.get('/', auth, async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT n.*, u.username AS actor_username, s.title AS snippet_title
       FROM notifications n
       JOIN users u ON u.id = n.actor_id
       JOIN snippets s ON s.id = n.snippet_id
       WHERE n.user_id = $1
       ORDER BY n.created_at DESC
       LIMIT 30`,
      [req.user.id]
    );

    return res.json(result.rows);
  } catch (err) {
    return next(err);
  }
});

router.patch('/read-all', auth, async (req, res, next) => {
  try {
    await pool.query('UPDATE notifications SET read = true WHERE user_id = $1', [req.user.id]);
    return res.json({ message: 'All marked as read' });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/read', auth, async (req, res, next) => {
  try {
    await pool.query(
      'UPDATE notifications SET read = true WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );

    return res.json({ message: 'Marked as read' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

