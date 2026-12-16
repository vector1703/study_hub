CREATE TYPE public.ticket_status AS ENUM ('open', 'in_progress', 'resolved', 'closed'); CREATE TYPE public.ticket_type AS ENUM ('name_change', 'bug_report', 'feature_request', 'other');
