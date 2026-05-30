const pool = require('../config/db');

async function evaluateSnippetStatus(snippetId) {
  const assignments = await pool.query(
    'SELECT reviewer_id FROM review_assignments WHERE snippet_id = $1',
    [snippetId]
  );
  const verdicts = await pool.query(
    'SELECT verdict FROM review_verdicts WHERE snippet_id = $1',
    [snippetId]
  );

  const totalReviewers = assignments.rows.length;
  const totalVerdicts = verdicts.rows.length;
  const hasChangesRequested = verdicts.rows.some((verdict) => verdict.verdict === 'changes_requested');
  const allApproved =
    totalReviewers > 0 &&
    totalVerdicts === totalReviewers &&
    verdicts.rows.every((verdict) => verdict.verdict === 'approved');

  if (hasChangesRequested) {
    await pool.query('UPDATE snippets SET status = $1 WHERE id = $2', ['changes_requested', snippetId]);
    return;
  }

  if (allApproved) {
    await pool.query('UPDATE snippets SET status = $1 WHERE id = $2', ['approved', snippetId]);
  }
}

module.exports = { evaluateSnippetStatus };

