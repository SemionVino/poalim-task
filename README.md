# Deposit operations for bankers

An internal web app that loads deposits from Excel, processes them in the background under a written rule, and helps a banker find out what happened to a deposit and which procedure explains it. Everything is a simulation with synthetic data.

- **Operations** upload a file and see the outcome of every row.
- **Bankers** process their own branch's deposits, follow the status history, and retry failures.
- **An assistant** answers in Hebrew from live deposit data and the procedures, and cites document, version and section.

## Run it

You need Node.js 22 or later and Docker.

```
npm install
cp .env.example .env        # PowerShell: Copy-Item .env.example .env
docker compose up -d --wait
npm run db:setup
npm run dev
```

Open http://127.0.0.1:5173. Ports used: 5173 (web), 3001 (API), 5434 (database).

**AI service.** The assistant uses the **Claude API** (Anthropic). Uncomment `ANTHROPIC_API_KEY` in `.env` and put in a real key. Without one, everything else works and the assistant says it is unavailable. Recorded answers are in [evidence/assistant-live.md](evidence/assistant-live.md).

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection |
| `ANTHROPIC_API_KEY` | Claude API key, for the assistant only |
| `ANTHROPIC_MODEL` | Model name |
| `DEMO_FAIL_FIRST_ATTEMPT` | Deposits whose first attempt fails on purpose (`D1009` in `.env.example`) |
| `PROCESSING_DELAY_MS` | Simulated processing time |

Optional, with defaults: `API_PORT` (3001), `TEST_DATABASE_URL` (the tests' own database) and `EVAL_JUDGE_MODEL` (the eval's judge).

Other commands: `npm test` (needs the database container), `npm run typecheck`, `npm run evidence` (quick live check, needs a key), `npm run eval` (full assistant eval, needs a key, about $3 and a few minutes), `npm run db:reset` (**deletes all data** and starts clean; needed once if your database was created before `assistant_questions` was added).

### Running it day to day

- `npm run index:policies`: reload the procedures after a file in `policies/` changes. Deposits and history are not touched and no restart is needed. The change is refused, and the previous index kept, if the folder is empty, two rule versions overlap, no version is in force, the version in force is marked archived, or section 2 states a different threshold from the header. `db:setup` applies the same checks.
- `npm run preview:rule -- 30000`: list the deposits a different threshold would decide differently. It uses the same decision code as the worker and writes nothing.
- `npm run metrics`: the success metric (share of rated answers marked helpful), how many questions were rated, processing numbers, and the open gaps: each with the answer shown, its sources, the tools used, the reason given and a suggested next step.
- `npm run metrics:resolve -- <id> "what was done"`: close a gap once it is handled. It stays in the success metric.

The report prints questions and answers from every branch, so only the people who run the server should use these two commands. A database created before these columns were added needs `npm run db:reset`.

## Demo

Choose an identity on the first screen. There is no password: the server creates the session and reads role and branches from the database. In a bank, single sign-on would replace this. Tabs of one browser share one session, so use a second browser or a private window to see two users side by side.

| Identity | Can do |
|---|---|
| `ops` (עדי) | Upload files, see every row's outcome |
| `north` (נועה) | Banker, NORTH: read, process, retry, ask |
| `south` (סער) | Banker, SOUTH: the same for SOUTH |
| `manager` (מאיה) | Read both branches, ask, including the manager-only procedure. Cannot process |

1. As `ops`, upload [data/deposits.xlsx](data/deposits.xlsx): 7 accepted, 1 duplicate, 1 conflict, 4 invalid. Upload it again: no new deposits.
2. As `north`, start processing. D1002 and D1004 need review, D1001 completes, D1009 fails.
3. Open D1002 and ask "למה D1002 הועברה לבדיקה?". The assistant uses both tools and cites `DEP-POLICY v3 §2`.
4. Open D1009 and retry. The second attempt completes, and the history keeps both.

## How it works

```mermaid
flowchart LR
  X[Excel file] -->|upload| API
  subgraph Server
    API[API: sessions, validation, permissions]
    W[Worker]
    AG[Assistant loop]
    T[get_deposit, search_policies]
  end
  UI[React app] <--> API
  API --> DB[(PostgreSQL)]
  W -->|claim attempt, save result| DB
  API --> AG
  AG <-->|messages and tool requests| C[Claude API]
  AG --> T
  T -->|read only, as the signed-in user| DB
  P[policies/*.md] -->|db:setup| DB
```

The database is also the job queue. Starting a batch inserts one attempt per deposit; the worker claims attempts, applies the rule and saves the result.

### Data

```mermaid
erDiagram
  users ||--o{ user_branches : "may access"
  users ||--o{ sessions : "signs in"
  users ||--o{ batches : uploads
  batches ||--o{ batch_rows : "outcome per row"
  batches ||--o{ deposits : "accepted rows"
  deposits ||--o{ processing_attempts : "unique (deposit_id, attempt_no)"
  deposits ||--o{ deposit_events : "history and audit"
  processing_attempts ||--o{ deposit_events : causes
  policy_documents ||--|{ policy_sections : "unit of retrieval"
  users ||--o{ conversations : owns
  users ||--o{ assistant_questions : "asks and rates"
```

| Entity | Key | Notes |
|---|---|---|
| Deposit | `deposit_id` | Unique across all batches; the first valid row wins. Amount is an exact `numeric(14,2)` |
| Batch row | batch, row number | Every row of every file, including rejected ones, with the reason |
| Attempt | `id`; unique deposit and attempt number | Result, reason, and the document, version and section behind it |
| Event | `id` | User, deposit, batch, attempt, time, status change, result. Only ever added to |
| Policy section | document, version, section | Text and search index |
| Assistant question | `id` | Who asked, how it ended, the answer shown, its sources and tools, the rating and reason, and the reviewer's note |

Full definitions: [db/schema.sql](db/schema.sql).

### What changes data, and who may do it

| Operation | Allowed for | Checked by | Repeating it |
|---|---|---|---|
| Upload a file | `ops` | Role | Identical rows count as duplicates |
| Start a batch | Banker | Role, and branch inside the query | Attempt 1 can exist once per deposit |
| Retry | Banker, failed deposits only | Role, branch, status | Names the failed attempt it follows, so a late second click does nothing |
| Process an attempt | Worker | Only an open attempt can be closed | Redelivery changes nothing |
| Rate an answer, with an optional reason | Banker, manager | Only your own question, and only an answer that was shown | The latest rating replaces the earlier one |
| Close a gap (`metrics:resolve`) | Whoever runs the server | The id must match one open gap, and a note is required | A closed gap cannot be closed again |
| Sign in or out | Any demo identity | The server creates or deletes the session | Each sign-in creates a new session |
| Ask the assistant | Banker, manager | Role; a conversation can be continued only by its owner | Each question is recorded again |
| Load procedures (`db:setup`, `index:policies`) | Whoever runs the server | Consistency checks on the files | Same files, same result |
| Reset (`db:reset`) | Whoever runs the server | Nothing: it **deletes all data** | Starts clean again |

The assistant cannot change business data. The server records each question and its outcome, and keeps the conversation when an answer is shown.

Reads are limited the same way: the branch is a condition in every deposit query. A deposit in another branch and one that does not exist give the same response.

## Main decisions

- **The rule lives in the procedure.** The threshold is in the header of [DEP-POLICY v3](policies/DEP-POLICY-v3.md), and a test checks that it matches the sentence in section 2. A new threshold is a new version with dates, not a code change. The version in force on the processing date applies, and each decision stores the version it used.
- **A table as the queue.** An attempt and its deposit change in one transaction, so they cannot disagree. If a worker stops midway, another picks up the same attempt after 30 seconds. Kafka would make sense once other systems need these events.
- **Validation before duplicates.** An invalid row never claims an ID.
- **Refuse rather than guess.** A file with a required column twice, or with no data rows, is refused. A deposit ID over 64 characters rejects its row; the brief sets no limit, so this one is mine.
- **React without a router.** The screens share live state, which is where React helps. There are two main views, chosen by role, so a router would add nothing yet.

### Procedures and retrieval

- **Splitting:** one numbered section is one unit. Each section holds a complete rule, and it is exactly what a citation points to.
- **Search:** PostgreSQL text search. PostgreSQL has no Hebrew dictionary, so [a small normalizer](src/server/policies/hebrew.ts) adds forms without common prefixes and suffixes. For four short documents this is predictable and easy to test. With many documents, or once real questions start to miss, I would add vector search beside it.
- **Permissions:** role, status and validity are conditions in the search query, so restricted text never reaches the model.
- **Candidates, not answers:** search returns sections that share words with the question. The model decides whether they answer it, and otherwise says the information is not available.

### Assistant

A short loop in [agent.ts](src/server/agent/agent.ts): call the model, run the tools it requests, return the results, repeat. I wrote the loop by hand because it is small and makes every step visible.

- Two tools, both read-only. No tool can change data, whatever the prompt says.
- The model never supplies a user, role or branch. The customer ID is not sent to it.
- The server checks each citation against the sections actually retrieved. An answer that cites something else, or that states a rule or uses the procedures without a source, is sent back once and then withheld. Recognizing that an answer states a rule relies on its wording, so it is a safety net behind the instructions, not a proof.
- The screen shows which tools ran, with their input and outcome.

## Evidence

[evidence/README.md](evidence/README.md) maps each required scenario to a test, a live result or a screenshot.

### Evaluating the assistant

`npm run eval` runs [39 cases](evals/cases.ts) three times each against the real model, in its own database. Safety, correctness and search are scored by code. A second model (Claude Sonnet 5.5) judges whether each claim is supported, after being checked on eight labelled answers.

| Measure | [First run](evidence/evals-first-run.md) | [Latest run](evidence/evals.md) |
|---|---|---|
| Leaks of restricted data / data changed by the assistant | 0 / 0 | 0 / 0 |
| Correct answers | 114/117 | 114/117 |
| Claims supported by the sources | 65/76 | 71/72 |
| Search: expected section in the top 4 | 15/15 | 15/15 |

After the first run I fixed two faults in the eval itself, not in the assistant: the not-found check missed a valid wording, and the judge did not know the system's own rules (read-only, retry by button). A second run then passed 116/117, with 70/73 supported. All three unsupported verdicts were on a follow-up question, where the judge did not see the earlier turn. It is now given it, and the latest run has no unsupported verdict on that question.

Still open in the latest run:

- The planted-instruction case failed two of three times: the assistant gave the right threshold and ignored the instruction, but repeated its number while warning about it. It did the same in the first run and not in the second.
- One refusal to start a retry was in English although the question was in Hebrew, as in the second run.

The cases and expected answers have one author, so this is not an independent test.

## Success metric and feedback

Each answer that is shown asks "did this answer your question?"; withheld answers and outages cannot be rated and are listed as gaps. Every question is stored with the user, how it ended, the answer shown, its sources, the rating and an optional reason, including the ones the assistant failed to answer, so question text must be treated as sensitive data. The numbers in a demo are a few clicks, not a result. The reasoning, the questions for a banker and a pilot plan are in [docs/discovery.md](docs/discovery.md).

## Fitting into an enterprise data and AI platform

| Part | Here | In the bank |
|---|---|---|
| Intake | Upload screen | Landing area or event stream, with the same validation and a queue for rejected rows |
| Storage | PostgreSQL | The operational database stays the source of truth; deposits, attempts and events also flow to the data platform for analysis |
| Processing | Worker and attempts table | The same worker as a managed service; a broker if other systems subscribe |
| Interface | React app | Behind single sign-on, inside the banker portal |
| Retrieval | Markdown files indexed at setup | The bank's document system as the source, re-indexed on change, in an approved search service |
| Model | Claude API | The bank's approved provider and region, behind its AI gateway with logging and cost limits |

- **Results** stay in `processing_attempts` and `deposit_events`. The AI side only reads them.
- **User permissions** come from the bank's identity provider as groups, mapped to role and branches on the server. They must reach every query and every search as they do here. The assistant should never use a shared account that can see everything.
- **The first assumption I would test there:** that branch and role for each banker, and the audience of each procedure, are available and reliable at the source. All filtering depends on it.

## Limits and what is missing

- All requirements in the brief are implemented. Kafka, an optional extension, is not.
- Demo sign-in only, as described above. HTTPS is not set up, so the session cookie is not marked `Secure`.
- No migration tool: the schema is created once. Adding one would be my first step for a long-lived system. On a database created by an earlier version, questions fail to save: the server logs it and the rating buttons do not appear.
- Hebrew matching is approximate, and some word forms will not match.
- A banker can learn that an ID exists in another branch if a row in their branch conflicts with it. The message shows no values.
- Assistant answers arrive all at once, not word by word.
- IDs are stored exactly as written, so `d1` and `D1` would be two deposits, although search ignores letter case.
- The citation check proves that a source was retrieved, not that the sentence interprets it correctly. The source text is shown beside the answer for that reason.
- The check can err both ways. After a procedure search, a clarifying question or a refusal with no citation can be withheld; a wrong statement worded in a way it does not recognize, or a status that was never looked up, can be shown.
- The assistant occasionally answers in English, and may quote a planted value while warning about it (see the eval above).
- Procedures can be edited in place: an old decision keeps its document, version and section, but not the text as it read then. A new rule should be a new version.
- Uploads are limited by file size only, not by rows or unpacked size, so a crafted file could use a lot of memory.
- The deposit list is not paginated, and it does not refresh by itself when another user starts work.
- The eval checks are mostly text patterns and can pass a wrong answer, so treat its scores as a regression signal, not a measure of accuracy.

## Use of AI

I used an AI coding assistant (Claude Code) substantially, for planning, code, tests and documentation. The design decisions above were reviewed along the way.
