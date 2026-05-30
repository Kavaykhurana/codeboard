const router = require('express').Router();
const pool = require('../config/db');
const auth = require('../middleware/auth');

router.get('/search', auth, async (req, res, next) => {
  try {
    const { q = '' } = req.query;

    if (q.trim().length < 2) {
      return res.json([]);
    }

    const result = await pool.query(
      `SELECT id, username
       FROM users
       WHERE username ILIKE $1 AND id != $2
       ORDER BY username ASC
       LIMIT 10`,
      [`%${q.trim()}%`, req.user.id]
    );

    return res.json(result.rows);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

