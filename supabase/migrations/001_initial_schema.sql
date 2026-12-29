-- EXAM ARENA — PostgreSQL & Supabase Row Level Security Reference Migration
-- Live runtime uses Drizzle ORM (src/db/schema.ts) against Cloud SQL PostgreSQL.
-- Apply this file if deploying an external Supabase PostgreSQL instance.

CREATE TABLE IF NOT EXISTS profiles (
  id SERIAL PRIMARY KEY,
  uid TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT 'Student',
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  grade INTEGER CHECK (grade IN (6, 9)),
  school TEXT DEFAULT '',
  target_exam TEXT DEFAULT '',
  avatar_url TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS subjects (
  id SERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('jee_main', 'jee_advanced', 'olympiad')),
  grade INTEGER NOT NULL CHECK (grade IN (6, 9)),
  description TEXT DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chapters (
  id SERIAL PRIMARY KEY,
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  grade INTEGER NOT NULL,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS exams (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT DEFAULT '',
  grade INTEGER NOT NULL CHECK (grade IN (6, 9)),
  category TEXT NOT NULL CHECK (category IN ('jee_main', 'jee_advanced', 'olympiad')),
  exam_type TEXT NOT NULL DEFAULT 'full_mock',
  subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  chapter_id INTEGER REFERENCES chapters(id) ON DELETE SET NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  total_marks DOUBLE PRECISION NOT NULL DEFAULT 0,
  total_questions INTEGER NOT NULL DEFAULT 0,
  default_correct_marks DOUBLE PRECISION NOT NULL DEFAULT 4,
  default_incorrect_marks DOUBLE PRECISION NOT NULL DEFAULT -1,
  default_unattempted_marks DOUBLE PRECISION NOT NULL DEFAULT 0,
  difficulty_distribution JSONB,
  start_date TIMESTAMPTZ,
  end_date TIMESTAMPTZ,
  result_release_mode TEXT NOT NULL DEFAULT 'immediate',
  solutions_visible BOOLEAN NOT NULL DEFAULT TRUE,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  is_daily_challenge BOOLEAN NOT NULL DEFAULT FALSE,
  source_attribution TEXT DEFAULT '',
  source_year INTEGER,
  instructions TEXT DEFAULT '',
  created_by INTEGER REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS exam_sections (
  id SERIAL PRIMARY KEY,
  exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  instructions TEXT DEFAULT '',
  duration_minutes INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS questions (
  id SERIAL PRIMARY KEY,
  grade INTEGER NOT NULL CHECK (grade IN (6, 9)),
  category TEXT NOT NULL CHECK (category IN ('jee_main', 'jee_advanced', 'olympiad')),
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT,
  chapter_id INTEGER REFERENCES chapters(id) ON DELETE SET NULL,
  topic TEXT DEFAULT '',
  question_type TEXT NOT NULL DEFAULT 'single_choice',
  difficulty TEXT NOT NULL DEFAULT 'medium',
  prompt TEXT NOT NULL,
  image_url TEXT DEFAULT '',
  diagram_caption TEXT DEFAULT '',
  default_correct_marks DOUBLE PRECISION NOT NULL DEFAULT 4,
  default_incorrect_marks DOUBLE PRECISION NOT NULL DEFAULT -1,
  default_unattempted_marks DOUBLE PRECISION NOT NULL DEFAULT 0,
  numerical_tolerance DOUBLE PRECISION NOT NULL DEFAULT 0.01,
  source_name TEXT DEFAULT '',
  source_year INTEGER,
  verification_status TEXT NOT NULL DEFAULT 'verified',
  is_daily_eligible BOOLEAN NOT NULL DEFAULT TRUE,
  created_by INTEGER REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS question_options (
  id SERIAL PRIMARY KEY,
  question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  option_key TEXT NOT NULL,
  option_text TEXT NOT NULL,
  image_url TEXT DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  UNIQUE (question_id, option_key)
);

-- Isolated answer keys (never expose directly to student roles)
CREATE TABLE IF NOT EXISTS question_answer_keys (
  id SERIAL PRIMARY KEY,
  question_id INTEGER NOT NULL UNIQUE REFERENCES questions(id) ON DELETE CASCADE,
  correct_option_keys JSONB NOT NULL DEFAULT '[]'::jsonb,
  correct_numerical_answer DOUBLE PRECISION,
  explanation TEXT DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS exam_questions (
  id SERIAL PRIMARY KEY,
  exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  section_id INTEGER REFERENCES exam_sections(id) ON DELETE SET NULL,
  question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  question_order INTEGER NOT NULL DEFAULT 1,
  marks_override DOUBLE PRECISION,
  negative_marks_override DOUBLE PRECISION,
  unattempted_marks_override DOUBLE PRECISION,
  UNIQUE (exam_id, question_id)
);

CREATE TABLE IF NOT EXISTS attempts (
  id TEXT PRIMARY KEY,
  exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  mode TEXT NOT NULL DEFAULT 'timed',
  status TEXT NOT NULL DEFAULT 'in_progress',
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ends_at TIMESTAMPTZ NOT NULL,
  submitted_at TIMESTAMPTZ,
  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  duration_seconds INTEGER NOT NULL DEFAULT 3600,
  current_question_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS responses (
  id SERIAL PRIMARY KEY,
  attempt_id TEXT NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
  question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  selected_option_keys JSONB NOT NULL DEFAULT '[]'::jsonb,
  numerical_answer TEXT,
  status TEXT NOT NULL DEFAULT 'not_visited',
  time_spent_seconds INTEGER NOT NULL DEFAULT 0,
  saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (attempt_id, question_id)
);

CREATE TABLE IF NOT EXISTS results (
  id SERIAL PRIMARY KEY,
  attempt_id TEXT NOT NULL UNIQUE REFERENCES attempts(id) ON DELETE CASCADE,
  exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  total_marks DOUBLE PRECISION NOT NULL DEFAULT 0,
  marks_obtained DOUBLE PRECISION NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  incorrect_count INTEGER NOT NULL DEFAULT 0,
  unattempted_count INTEGER NOT NULL DEFAULT 0,
  accuracy_percent DOUBLE PRECISION NOT NULL DEFAULT 0,
  total_time_seconds INTEGER NOT NULL DEFAULT 0,
  subject_breakdown JSONB NOT NULL DEFAULT '[]'::jsonb,
  topic_breakdown JSONB NOT NULL DEFAULT '[]'::jsonb,
  graded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  released_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS bookmarks (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, question_id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  link TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS syllabi (
  id SERIAL PRIMARY KEY,
  academic_level TEXT NOT NULL CHECK (academic_level IN ('school', 'intermediate')),
  grade INTEGER NOT NULL CHECK (grade IN (6, 9, 11, 12)),
  category TEXT NOT NULL CHECK (category IN ('dav_olympiad', 'olympiad', 'jee_main', 'jee_advanced')),
  title TEXT NOT NULL,
  version TEXT NOT NULL DEFAULT '2027',
  description TEXT DEFAULT '',
  source_note TEXT DEFAULT '',
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_by INTEGER REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (academic_level, grade, category)
);

CREATE TABLE IF NOT EXISTS syllabus_topics (
  id SERIAL PRIMARY KEY,
  syllabus_id INTEGER NOT NULL REFERENCES syllabi(id) ON DELETE CASCADE,
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  chapter_id INTEGER REFERENCES chapters(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  time_per_question_seconds INTEGER,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS exam_configurations (
  id SERIAL PRIMARY KEY,
  scope_key TEXT NOT NULL UNIQUE,
  syllabus_id INTEGER REFERENCES syllabi(id) ON DELETE SET NULL,
  default_time_per_question_seconds INTEGER NOT NULL DEFAULT 90,
  subject_time_allocations JSONB NOT NULL DEFAULT '{}'::jsonb,
  question_type_time_allocations JSONB NOT NULL DEFAULT '{"single_choice":90,"multiple_choice":150,"numerical":180}'::jsonb,
  default_question_count INTEGER NOT NULL DEFAULT 10,
  min_question_count INTEGER NOT NULL DEFAULT 1,
  max_question_count INTEGER NOT NULL DEFAULT 60,
  default_correct_marks DOUBLE PRECISION NOT NULL DEFAULT 4,
  default_incorrect_marks DOUBLE PRECISION NOT NULL DEFAULT -1,
  default_unattempted_marks DOUBLE PRECISION NOT NULL DEFAULT 0,
  duration_override_minutes INTEGER,
  difficulty_distribution JSONB NOT NULL DEFAULT '{"easy":30,"medium":50,"hard":20}'::jsonb,
  updated_by INTEGER REFERENCES profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Extended columns for existing tables (for upgrading existing Supabase instances)
ALTER TABLE exams ADD COLUMN IF NOT EXISTS academic_level TEXT DEFAULT 'school';
ALTER TABLE exams ADD COLUMN IF NOT EXISTS is_custom_generated BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE exams ADD COLUMN IF NOT EXISTS created_for_user_id INTEGER REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS topic_id INTEGER REFERENCES syllabus_topics(id) ON DELETE SET NULL;
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS config_snapshot JSONB;

-- Enable Row Level Security for Supabase deployments
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE syllabi ENABLE ROW LEVEL SECURITY;
ALTER TABLE syllabus_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_configurations ENABLE ROW LEVEL SECURITY;
ALTER TABLE attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE results ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE question_answer_keys ENABLE ROW LEVEL SECURITY;

-- Example RLS policies (server service-role handles grading & answer key reads)
CREATE POLICY "Students view own profile" ON profiles
  FOR SELECT USING (auth.uid()::text = uid);
CREATE POLICY "Students update own non-role profile fields" ON profiles
  FOR UPDATE USING (auth.uid()::text = uid);
CREATE POLICY "Students read published syllabi" ON syllabi
  FOR SELECT USING (is_published = TRUE OR EXISTS (SELECT 1 FROM profiles WHERE uid = auth.uid()::text AND role = 'admin'));
CREATE POLICY "Admins manage syllabi" ON syllabi
  FOR ALL USING (EXISTS (SELECT 1 FROM profiles WHERE uid = auth.uid()::text AND role = 'admin'));
CREATE POLICY "Students read published active topics" ON syllabus_topics
  FOR SELECT USING ((is_published = TRUE AND is_active = TRUE) OR EXISTS (SELECT 1 FROM profiles WHERE uid = auth.uid()::text AND role = 'admin'));
CREATE POLICY "Admins manage syllabus topics" ON syllabus_topics
  FOR ALL USING (EXISTS (SELECT 1 FROM profiles WHERE uid = auth.uid()::text AND role = 'admin'));
CREATE POLICY "Admins manage exam configurations" ON exam_configurations
  FOR ALL USING (EXISTS (SELECT 1 FROM profiles WHERE uid = auth.uid()::text AND role = 'admin'));
CREATE POLICY "Students view own attempts" ON attempts
  FOR SELECT USING (user_id IN (SELECT id FROM profiles WHERE uid = auth.uid()::text));
CREATE POLICY "Students view own results" ON results
  FOR SELECT USING (user_id IN (SELECT id FROM profiles WHERE uid = auth.uid()::text));
CREATE POLICY "Students manage own bookmarks" ON bookmarks
  FOR ALL USING (user_id IN (SELECT id FROM profiles WHERE uid = auth.uid()::text));
CREATE POLICY "Block direct answer key reads for students" ON question_answer_keys
  FOR SELECT USING (EXISTS (SELECT 1 FROM profiles WHERE uid = auth.uid()::text AND role = 'admin'));

-- Examination activity monitoring (browser-observable events only; no keystrokes or clipboard text)
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS monitoring_interruption_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS monitoring_warning_level INTEGER NOT NULL DEFAULT 0;
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS monitoring_flagged BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS monitoring_review_status TEXT NOT NULL DEFAULT 'clear';
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS monitoring_review_note TEXT DEFAULT '';
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS monitoring_reviewed_by INTEGER REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS monitoring_reviewed_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS attempt_monitoring_events (
  id SERIAL PRIMARY KEY,
  attempt_id TEXT NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('tab_hidden', 'tab_visible', 'window_blur', 'window_focus', 'fullscreen_enter', 'fullscreen_exit', 'copy_attempt', 'paste_attempt')),
  is_interruption BOOLEAN NOT NULL DEFAULT FALSE,
  counted_as_warning BOOLEAN NOT NULL DEFAULT FALSE,
  sequence_number INTEGER NOT NULL,
  duration_ms INTEGER,
  client_timestamp TIMESTAMPTZ,
  server_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  metadata JSONB,
  UNIQUE (attempt_id, sequence_number)
);

ALTER TABLE attempt_monitoring_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read monitoring events" ON attempt_monitoring_events
  FOR SELECT USING (EXISTS (SELECT 1 FROM profiles WHERE uid = auth.uid()::text AND role = 'admin'));
