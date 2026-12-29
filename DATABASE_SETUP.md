# EXAM ARENA — Database & Environment Setup

This application is live-wired in this environment with **Cloud SQL for PostgreSQL** (via Drizzle ORM) and **Firebase Authentication**.

## Active Database Schema
All 16 tables live in `src/db/schema.ts`, with answer keys isolated in `question_answer_keys`:
- `profiles`, `subjects`, `chapters`, `exams`, `exam_sections`, `questions`, `question_options`, `question_answer_keys`, `exam_questions`, `attempts`, `responses`, `results`, `bookmarks`, `notifications`, `import_batches`, `platform_settings`.

## Environment Variables
Configure runtime secrets via Settings → Secrets (never commit credentials):
- `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` (automatically injected for Cloud SQL)
- `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD` (dev schema migrations only)
- `ADMIN_EMAILS` (optional comma-separated admin emails)
- `ADMIN_SETUP_CODE` (optional one-time code required to claim the initial administrator account)

## Initial Administrator Access
1. Sign in via Google Sign-In on `/login`.
2. Navigate to `/admin`.
3. When zero administrators exist in `profiles`, complete the one-time **Initial administrator setup** form. Once claimed, the bootstrap endpoint locks automatically.

## External Supabase Migration Reference
If deploying outside AI Studio to Supabase PostgreSQL, apply `supabase/migrations/001_initial_schema.sql` using the Supabase SQL Editor to create all tables and Row Level Security policies.
