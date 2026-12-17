-- Business rules that must hold no matter which code path runs are expressed here as constraints.

create table users (
  id   text primary key,
  name text not null,
  role text not null check (role in ('banker', 'ops', 'manager'))
);

create table user_branches (
  user_id   text not null references users (id),
  branch_id text not null check (branch_id in ('NORTH', 'SOUTH')),
  primary key (user_id, branch_id)
);

create table sessions (
  id         uuid primary key,
  user_id    text not null references users (id),
  created_at timestamptz not null default now()
);

-- One uploaded file.
create table batches (
  id          bigint generated always as identity primary key,
  file_name   text not null,
  uploaded_by text not null references users (id),
  created_at  timestamptz not null default now()
);

-- The outcome of every row in the file, including rows that were not accepted.
create table batch_rows (
  batch_id   bigint not null references batches (id),
  row_number int not null,
  deposit_id text,
  branch_id  text check (branch_id in ('NORTH', 'SOUTH')),
  outcome    text not null check (outcome in ('ACCEPTED', 'DUPLICATE', 'CONFLICT', 'INVALID')),
  reason     text,
  primary key (batch_id, row_number)
);

-- deposit_id is unique across all batches: the first valid row wins.
create table deposits (
  deposit_id    text primary key,
  batch_id      bigint not null references batches (id),
  customer_id   text not null check (customer_id <> ''),
  branch_id     text not null check (branch_id in ('NORTH', 'SOUTH')),
  amount        numeric(14, 2) not null check (amount > 0),
  currency      text not null check (currency in ('ILS', 'USD')),
  received_date date not null,
  status        text not null default 'PENDING'
                check (status in ('PENDING', 'PROCESSING', 'COMPLETED', 'REVIEW_REQUIRED', 'FAILED')),
  updated_at    timestamptz not null default now()
);
create index deposits_batch on deposits (batch_id);

-- A processing attempt. This table is also the job queue: the worker takes QUEUED rows.
create table processing_attempts (
  id              bigint generated always as identity primary key,
  deposit_id      text not null references deposits (deposit_id),
  attempt_no      int not null check (attempt_no > 0),
  requested_by    text not null references users (id),
  state           text not null default 'QUEUED' check (state in ('QUEUED', 'RUNNING', 'DONE')),
  lease_until     timestamptz,
  result          text check (result in ('COMPLETED', 'REVIEW_REQUIRED', 'FAILED')),
  reason_code     text,
  reason_text     text,
  -- The rule behind the decision. No foreign key: re-indexing replaces the policy tables.
  policy_document text,
  policy_version  int,
  policy_section  int,
  created_at      timestamptz not null default now(),
  finished_at     timestamptz,
  check ((state = 'DONE') = (result is not null)),
  unique (deposit_id, attempt_no)
);
-- At most one open attempt per deposit. This is what makes a double click harmless.
create unique index one_open_attempt on processing_attempts (deposit_id) where state <> 'DONE';

-- Append-only history and audit record.
create table deposit_events (
  id          bigint generated always as identity primary key,
  deposit_id  text not null references deposits (deposit_id),
  batch_id    bigint not null references batches (id),
  attempt_id  bigint references processing_attempts (id),
  user_id     text not null references users (id),
  from_status text,
  to_status   text not null,
  result      text not null,
  created_at  timestamptz not null default now()
);
create index deposit_events_deposit on deposit_events (deposit_id, id);

create table policy_documents (
  document_id        text not null,
  version            int not null,
  title              text not null,
  status             text not null check (status in ('active', 'archived')),
  roles              text[] not null,
  valid_from         date not null,
  valid_to           date,
  threshold_currency text,
  threshold_amount   numeric(14, 2),
  primary key (document_id, version)
);

-- One numbered section is one unit of retrieval.
create table policy_sections (
  document_id text not null,
  version     int not null,
  section     int not null,
  heading     text not null,
  body        text not null,
  search      tsvector not null,
  primary key (document_id, version, section),
  foreign key (document_id, version) references policy_documents (document_id, version)
);
create index policy_sections_search on policy_sections using gin (search);

create table conversations (
  id         uuid primary key,
  user_id    text not null references users (id),
  messages   jsonb not null,
  -- Sections retrieved so far; a citation is valid only if it is in this list.
  hits       jsonb not null,
  trace      jsonb not null,
  updated_at timestamptz not null default now()
);

-- One row per question to the assistant, including the ones it failed to answer. The basis for the success metric.
create table assistant_questions (
  id         uuid primary key,
  user_id    text not null references users (id),
  question   text not null,
  outcome    text not null check (outcome in ('answered', 'not_available', 'unverified', 'unavailable')),
  -- The person's own verdict. Null until they give one.
  helpful    boolean,
  -- What the banker saw, so that a reviewer judges the same answer. Null when the turn broke.
  answer     text,
  sources    text[] not null default '{}',
  tools      text[] not null default '{}',
  -- Why it did not help. Optional.
  reason     text check (reason in ('wrong', 'unclear', 'off_topic')),
  -- A reviewer's note once the item was handled.
  resolution  text,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
