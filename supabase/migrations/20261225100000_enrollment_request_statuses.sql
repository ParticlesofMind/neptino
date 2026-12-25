-- Statuses for students who asked to join a course whose teacher approves each one.
-- On their own because Postgres cannot use a new enum value in the transaction that adds it.

ALTER TYPE public.enrollment_status ADD VALUE IF NOT EXISTS 'pending';
ALTER TYPE public.enrollment_status ADD VALUE IF NOT EXISTS 'declined';
