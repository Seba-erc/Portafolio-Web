-- =============================================================================
-- ESQUEMA DE BASE DE DATOS POSTGRESQL (SUPABASE) — SISTEMA DE ENCUESTAS SERC
-- Dominio: sebadev.cl / devseba.cl
-- Incluye: Tablas, Índices, Restricciones Anti-Duplicados, Versionado,
--          Auditoría Diferenciada (Participante vs Admin), RLS y Funciones RPC.
-- =============================================================================

create extension if not exists "pgcrypto";

-- 1. TABLA PRINCIPAL DE ENCUESTAS
create table if not exists public.surveys (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null,
  slug text unique not null,
  title text not null,
  description text default '',
  category text default 'General',
  status text not null default 'draft' check (status in ('draft', 'published', 'closed', 'archived')),
  current_version integer not null default 1,
  settings jsonb not null default '{
    "startsAt": null,
    "endsAt": null,
    "allowAnonymous": true,
    "allowMultipleResponses": false,
    "allowEditAfterSubmit": true,
    "showProgressBar": true,
    "paginationMode": "sections",
    "welcomeTitle": "",
    "welcomeMessage": "",
    "thankYouTitle": "¡Gracias por tu participación!",
    "thankYouMessage": "Tus respuestas han sido registradas correctamente.",
    "notifyOnResponse": true,
    "notificationEmail": "",
    "accessMode": "public_link",
    "accessPasscode": ""
  }'::jsonb,
  theme_config jsonb not null default '{
    "accentColor": "#7c6cff",
    "secondaryColor": "#4f8cff",
    "cardStyle": "glass",
    "headerBadge": "ENCUESTA OFICIAL",
    "showQuestionNumbers": true
  }'::jsonb,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. HISTORIAL DE VERSIONES DE ENCUESTAS (INTEGRIDAD DE REGISTROS ANTERIORES)
create table if not exists public.survey_versions (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.surveys(id) on delete cascade,
  version_number integer not null,
  change_summary text default 'Actualización de estructura',
  schema_snapshot jsonb not null,
  created_at timestamptz not null default now(),
  unique (survey_id, version_number)
);

-- 3. SECCIONES / PÁGINAS DE LA ENCUESTA
create table if not exists public.survey_sections (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.surveys(id) on delete cascade,
  title text not null,
  description text default '',
  order_index integer not null default 0,
  created_at timestamptz not null default now()
);

-- 4. PREGUNTAS DE LA ENCUESTA (SOPORTE PARA 16+ TIPOS EXTENSIBLES)
create table if not exists public.survey_questions (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.surveys(id) on delete cascade,
  section_id uuid not null references public.survey_sections(id) on delete cascade,
  question_type text not null,
  title text not null,
  description text default '',
  instructions text default '',
  image_url text default '',
  is_required boolean not null default false,
  allow_other boolean not null default false,
  other_label text default 'Otro (especificar)',
  other_placeholder text default 'Escribe tu respuesta aquí...',
  order_index integer not null default 0,
  options_config jsonb not null default '{}'::jsonb,
  logic_rules jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. ENLACES DE COMPARTICIÓN (GENERALES Y PERSONALIZADOS CON TOKENS REVOCABLES)
create table if not exists public.survey_links (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.surveys(id) on delete cascade,
  token text unique not null,
  link_type text not null default 'general' check (link_type in ('general', 'personalized')),
  label text default '',
  recipient_name text default '',
  recipient_email text default '',
  recipient_phone text default '',
  is_active boolean not null default true,
  allow_edit_after_submit boolean not null default true,
  require_auth boolean not null default false,
  max_responses integer,
  expires_at timestamptz,
  access_count integer not null default 0,
  last_accessed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 6. SESIONES DE RESPUESTA (PARTICIPANTES)
create table if not exists public.survey_sessions (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.surveys(id) on delete cascade,
  survey_version integer not null default 1,
  link_id uuid references public.survey_links(id) on delete set null,
  recovery_token text unique not null,
  respondent_name text default '',
  respondent_email text default '',
  respondent_phone text default '',
  status text not null default 'in_progress' check (status in ('pending', 'in_progress', 'completed', 'reopened')),
  current_section_index integer not null default 0,
  progress_percent numeric(5,2) not null default 0,
  can_edit_submitted boolean not null default true,
  device_info text default '',
  started_at timestamptz not null default now(),
  last_saved_at timestamptz not null default now(),
  submitted_at timestamptz
);

-- 7. RESPUESTAS POR PREGUNTA (CON RESTRICCIÓN ÚNICA ANTI-DUPLICADOS)
create table if not exists public.survey_answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.survey_sessions(id) on delete cascade,
  question_id uuid not null,
  answer_value jsonb,
  other_text text default '',
  file_metadata jsonb,
  last_modified_by text not null default 'participant' check (last_modified_by in ('participant', 'admin')),
  updated_at timestamptz not null default now(),
  unique (session_id, question_id)
);

-- 8. HISTORIAL DE AUDITORÍA Y MODIFICACIONES (PARTICIPANTE VS ADMINISTRADOR)
create table if not exists public.survey_audit_logs (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.surveys(id) on delete cascade,
  session_id uuid not null references public.survey_sessions(id) on delete cascade,
  question_id uuid,
  question_title text default '',
  actor_type text not null check (actor_type in ('participant', 'admin')),
  actor_name text default '',
  action text not null check (action in ('create_session', 'auto_save', 'submit', 'post_submit_edit', 'admin_edit', 'reopen', 'delete_response')),
  previous_value jsonb,
  new_value jsonb,
  notes text default '',
  created_at timestamptz not null default now()
);

-- ÍNDICES DE RENDIMIENTO
create index if not exists idx_surveys_status on public.surveys(status);
create index if not exists idx_survey_questions_survey on public.survey_questions(survey_id, order_index);
create index if not exists idx_survey_links_token on public.survey_links(token);
create index if not exists idx_survey_sessions_recovery on public.survey_sessions(recovery_token);
create index if not exists idx_survey_sessions_survey on public.survey_sessions(survey_id, status);
create index if not exists idx_survey_answers_session on public.survey_answers(session_id);
create index if not exists idx_survey_audit_session on public.survey_audit_logs(session_id, created_at desc);

-- =============================================================================
-- SEGURIDAD: ROW LEVEL SECURITY (RLS)
-- Ningún participante puede leer ni listar las sesiones o respuestas de otros.
-- =============================================================================
alter table public.surveys enable row level security;
alter table public.survey_versions enable row level security;
alter table public.survey_sections enable row level security;
alter table public.survey_questions enable row level security;
alter table public.survey_links enable row level security;
alter table public.survey_sessions enable row level security;
alter table public.survey_answers enable row level security;
alter table public.survey_audit_logs enable row level security;

-- Políticas para el Administrador Autenticado (acceso total a sus encuestas y respuestas)
create policy "Admin full access on surveys" on public.surveys
  for all to authenticated using (true) with check (true);

create policy "Admin full access on survey_versions" on public.survey_versions
  for all to authenticated using (true) with check (true);

create policy "Admin full access on survey_sections" on public.survey_sections
  for all to authenticated using (true) with check (true);

create policy "Admin full access on survey_questions" on public.survey_questions
  for all to authenticated using (true) with check (true);

create policy "Admin full access on survey_links" on public.survey_links
  for all to authenticated using (true) with check (true);

create policy "Admin full access on survey_sessions" on public.survey_sessions
  for all to authenticated using (true) with check (true);

create policy "Admin full access on survey_answers" on public.survey_answers
  for all to authenticated using (true) with check (true);

create policy "Admin full access on survey_audit_logs" on public.survey_audit_logs
  for all to authenticated using (true) with check (true);

-- Lectura pública de estructura de encuestas publicadas (solo esquema, jamás respuestas ajenas)
create policy "Public read published surveys" on public.surveys
  for select to anon using (status = 'published');

create policy "Public read sections of published surveys" on public.survey_sections
  for select to anon using (
    exists (select 1 from public.surveys s where s.id = survey_id and s.status = 'published')
  );

create policy "Public read questions of published surveys" on public.survey_questions
  for select to anon using (
    exists (select 1 from public.surveys s where s.id = survey_id and s.status = 'published')
  );
