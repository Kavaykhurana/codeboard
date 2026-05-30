-- CodeBoard production schema for Supabase Postgres.
-- Run this in the Supabase SQL editor or with the Supabase MCP/CLI.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

CREATE TABLE IF NOT EXISTS snippets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 120),
  description TEXT,
  code TEXT NOT NULL,
  language TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','submitted','in_review','changes_requested','approved','closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_snippets_author ON snippets(author_id);
CREATE INDEX IF NOT EXISTS idx_snippets_status ON snippets(status);

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS snippets_updated_at ON snippets;
CREATE TRIGGER snippets_updated_at
  BEFORE UPDATE ON snippets
  FOR EACH ROW EXECUTE PROCEDURE set_updated_at();

CREATE TABLE IF NOT EXISTS review_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  snippet_id UUID NOT NULL REFERENCES snippets(id) ON DELETE CASCADE,
  reviewer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(snippet_id, reviewer_id)
);

CREATE INDEX IF NOT EXISTS idx_review_assignments_snippet ON review_assignments(snippet_id);
CREATE INDEX IF NOT EXISTS idx_review_assignments_reviewer ON review_assignments(reviewer_id);

CREATE TABLE IF NOT EXISTS inline_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  snippet_id UUID NOT NULL REFERENCES snippets(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  line_number INTEGER NOT NULL CHECK (line_number >= 1),
  body TEXT NOT NULL CHECK (char_length(body) >= 1),
  parent_id UUID REFERENCES inline_comments(id) ON DELETE CASCADE,
  resolved BOOLEAN NOT NULL DEFAULT false,
  resolved_by UUID REFERENCES users(id),
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_inline_comments_snippet ON inline_comments(snippet_id);
CREATE INDEX IF NOT EXISTS idx_inline_comments_parent ON inline_comments(parent_id);
CREATE INDEX IF NOT EXISTS idx_inline_comments_line ON inline_comments(snippet_id, line_number);

DROP TRIGGER IF EXISTS inline_comments_updated_at ON inline_comments;
CREATE TRIGGER inline_comments_updated_at
  BEFORE UPDATE ON inline_comments
  FOR EACH ROW EXECUTE PROCEDURE set_updated_at();

CREATE TABLE IF NOT EXISTS review_verdicts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  snippet_id UUID NOT NULL REFERENCES snippets(id) ON DELETE CASCADE,
  reviewer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  verdict TEXT NOT NULL CHECK (verdict IN ('approved','changes_requested')),
  summary TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(snippet_id, reviewer_id)
);

CREATE INDEX IF NOT EXISTS idx_review_verdicts_snippet ON review_verdicts(snippet_id);

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN (
    'review_assigned',
    'comment_added',
    'comment_replied',
    'thread_resolved',
    'verdict_submitted',
    'status_changed'
  )),
  snippet_id UUID NOT NULL REFERENCES snippets(id) ON DELETE CASCADE,
  comment_id UUID REFERENCES inline_comments(id) ON DELETE SET NULL,
  read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, read, created_at DESC);

ALTER TABLE notifications REPLICA IDENTITY FULL;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
END $$;

-- Supabase exposes the public schema through the Data API by default.
-- The Express API uses the Postgres connection string directly, so public
-- table access is not needed for application data. Keep notifications
-- SELECT-only for the frontend Realtime Postgres Changes subscription.
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE snippets ENABLE ROW LEVEL SECURITY;
ALTER TABLE review_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE inline_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE review_verdicts ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE users FROM anon, authenticated;
REVOKE ALL ON TABLE snippets FROM anon, authenticated;
REVOKE ALL ON TABLE review_assignments FROM anon, authenticated;
REVOKE ALL ON TABLE inline_comments FROM anon, authenticated;
REVOKE ALL ON TABLE review_verdicts FROM anon, authenticated;
REVOKE ALL ON TABLE notifications FROM anon, authenticated;

GRANT SELECT ON TABLE notifications TO anon, authenticated;

DROP POLICY IF EXISTS "Notifications are readable for realtime" ON notifications;
CREATE POLICY "Notifications are readable for realtime"
  ON notifications
  FOR SELECT
  TO anon, authenticated
  USING (true);
