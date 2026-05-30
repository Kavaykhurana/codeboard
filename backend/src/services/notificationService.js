const pool = require('../config/db');

async function createNotification({ userId, actorId, type, snippetId, commentId = null }) {
  try {
    await pool.query(
      `INSERT INTO notifications (user_id, actor_id, type, snippet_id, comment_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, actorId, type, snippetId, commentId]
    );
  } catch (err) {
    console.error('Failed to create notification:', err.message);
  }
}

module.exports = { createNotification };

