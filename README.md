# ClassTrack AI

**Full-Stack Educational Platform with Hybrid RAG (pgvector + PostgreSQL FTS + Cross-Encoder Reranking), Grounded Question Generation, and Multimodal AI Assignment Evaluation**

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.19-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Material UI](https://img.shields.io/badge/Material%20UI-6.1-007FFF?logo=mui&logoColor=white)](https://mui.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%20%2B%20pgvector-4169E1?logo=postgresql&logoColor=white)](https://github.com/pgvector/pgvector)
[![Groq](https://img.shields.io/badge/LLM-Groq%20SDK-F55036)](https://groq.com/)
[![ONNX](https://img.shields.io/badge/Embeddings%20%26%20Reranker-Xenova%20Transformers-FF9D00)](https://huggingface.co/docs/transformers.js)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](#license)

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Problem Statement](#problem-statement)
3. [Key Features](#key-features)
4. [GenAI Capabilities](#genai-capabilities)
5. [Technology Stack](#technology-stack)
6. [System Architecture](#system-architecture)
7. [RAG Pipeline Architecture](#rag-pipeline-architecture)
8. [LLM Integration Architecture](#llm-integration-architecture)
9. [AI Question Generation Workflow](#ai-question-generation-workflow)
10. [AI Assignment Evaluation Workflow](#ai-assignment-evaluation-workflow)
11. [Security and Reliability](#security-and-reliability)
12. [Project Directory Structure](#project-directory-structure)
13. [Database and Vector Storage](#database-and-vector-storage)
14. [Installation Prerequisites](#installation-prerequisites)
15. [Environment Configuration](#environment-configuration)
16. [Local Development Setup](#local-development-setup)
17. [How to Run Frontend and Backend](#how-to-run-frontend-and-backend)
18. [Testing Instructions](#testing-instructions)
19. [API Overview](#api-overview)
20. [Visual Assets from Repository](#visual-assets-from-repository)
21. [Current GenAI Capabilities and Agentic AI Roadmap](#current-genai-capabilities-and-agentic-ai-roadmap)
22. [Learning Outcomes and Technical Highlights](#learning-outcomes-and-technical-highlights)
23. [Author](#author)
24. [License](#license)

---

## Project Overview

**ClassTrack AI** is a full-stack, role-based classroom management and GenAI learning platform built with **Node.js/Express**, **React 19/TypeScript**, and **PostgreSQL 16 + pgvector**. It supports three isolated roles (**Admin**, **Teacher**, **Student**) across four integrated workflows:

1. **Classroom & Assignment Management:** Teachers create classrooms and assignments; students submit typed responses, `.txt`, `.pdf`, or handwritten/image files; an in-process AI queue evaluates submissions asynchronously via Groq text and vision models while preserving teacher score overrides and version history.
2. **Hierarchical Knowledge Base & Hybrid RAG:** Teachers organize course material (`Curriculum -> Subject -> Chapter -> Topic -> Document`), which is extracted, normalized, chunked, embedded locally via `@xenova/transformers` (`Xenova/all-MiniLM-L6-v2`, 384 dimensions) in a dedicated Node.js `worker_threads` worker, and indexed in PostgreSQL `pgvector` alongside PostgreSQL Full-Text Search (`tsvector`/`tsquery`).
3. **Grounded Question Generation & Approval Lifecycle:** Teachers and students generate 8 types of curriculum-grounded questions through a token-budgeted RAG -> Groq -> JSON validation pipeline. Teacher-generated questions follow a `pending_approval -> approved -> published -> archived` lifecycle; student-generated questions stay isolated in `practice` status.
4. **Quiz Assignments, Practice Sessions & Topic Mastery:** Teachers compose quizzes from published question-bank items; students complete timed/retakeable quizzes or self-paced AI practice sessions that update per-topic mastery using an exponential moving average (`EMA`, `alpha = 0.4`) under row-level PostgreSQL locks.

---

## Problem Statement

Educational institutions and instructors face recurring bottlenecks when managing coursework and assessments at scale:

- **Manual Grading Overhead:** Reviewing typed essays, PDFs, and photographed handwritten homework across multiple classrooms is time-consuming and delays actionable student feedback.
- **Hallucination Risk in Generic LLMs:** Prompting a general-purpose LLM directly for exam or practice questions often produces off-syllabus facts, unanswerable distractors, or malformed outputs without source traceability.
- **Data Isolation & Governance:** Classroom materials, draft questions, and student submissions require strict tenant/teacher scoping, human-in-the-loop approval before publication, and resilience against prompt injection embedded inside student submissions or uploaded documents.

ClassTrack AI addresses these problems by combining **asynchronous multimodal grading** (with teacher override authority), **tenant-scoped hybrid RAG retrieval with cross-encoder reranking**, **strict schema validation before persistence**, and **enterprise IAM security**.

---

## Key Features

### Admin Module
- **Platform Dashboard:** Real-time counts for teachers, students, classrooms, tasks, and submissions; evaluation breakdowns; recent audit activity; and operational alerts (pending/failed evaluations, unassigned teachers, expired codes).
- **Teacher & Classroom Management:** Create, update, activate/deactivate, reset passwords, and assign/remove teachers from classrooms.
- **Code-Gated Teacher Registration:** Generate single-use, time-limited registration codes (stored as SHA-256 hashes, displayed once), list statuses (`active`, `used`, `expired`, `revoked`), and revoke unused codes.
- **Audit Logs:** Paginated feed of authentication and administrative actions.

### Teacher Module
- **Classroom Lifecycle:** Create, edit, archive/restore, soft-delete, regenerate classroom join codes, and view classroom grading overviews (`COALESCE(teacher_score, ai_score)`).
- **Task (Assignment) Lifecycle:** Create, edit, publish/unpublish, archive/restore, duplicate as draft, soft-delete, toggle AI evaluation per task, and configure allowed file types and late-submission rules.
- **Evaluation Review & Reporting:** Inspect cross-classroom pending evaluations, view AI feedback and transcribed text, override scores/feedback (notifies student and logs audit event), trigger manual AI re-analysis, and export classroom grades as **PDF** (`pdfkit`) or **CSV**.
- **Knowledge Base & Question Bank:** Manage `Curriculum -> Subject -> Chapter -> Topic -> Document` hierarchies, monitor async ingestion status (`uploaded -> processing -> ready | failed`), retry failed documents, run hybrid RAG search, generate AI questions, and approve/reject/publish/archive questions.
- **Quiz Assignments:** Build classroom quizzes from published questions (single add, batch quick-select by topic, or manual selection), set per-question `marks_override`, shuffle questions, allow retakes, view per-student results, and export quiz results to PDF.

### Student Module
- **Registration & Auth:** Register via classroom join code or email/mobile, log in via username/email/mobile, and manage profile photos.
- **Assignments & Feedback:** View upcoming/overdue/submitted tasks, submit typed text or files (`.txt`, `.pdf`, `.jpg`, `.jpeg`, `.png`, `.webp`), track resubmission version history, view AI and teacher feedback, and download personal progress PDF reports.
- **AI Practice & Topic Mastery:** Browse the teacher's read-only curriculum hierarchy, generate private AI practice questions (`status = 'practice'`), complete practice sessions, receive instant auto-scoring on objective items, and track per-topic mastery levels (`needs_practice`, `progressing`, `mastered`) and derived recommended difficulty (`easy`, `medium`, `hard`).
- **Assigned Quizzes:** Take teacher-published quizzes with configurable time limits, retakes, and immediate auto-scored feedback.

---

## GenAI Capabilities

All GenAI capabilities listed below are verified in the backend source code:

| Capability | Implementation Details | Source Module |
|---|---|---|
| **Local ONNX Embeddings** | `@xenova/transformers` (`Xenova/all-MiniLM-L6-v2`, quantized, 384-d, mean pooling, L2-normalized) running in a persistent `worker_threads` worker | `src/services/ai/providers/LocalEmbeddingProvider.js`, `embeddingWorker.js` |
| **Hybrid Retrieval (Dense + Lexical)** | Parallel pgvector cosine similarity (`<=>`) and PostgreSQL FTS (`to_tsvector` + `websearch_to_tsquery` + `ts_rank_cd`) | `src/repositories/knowledgeChunk.repository.js`, `retrieval.service.js` |
| **Reciprocal Rank Fusion (RRF)** | Rank-based fusion (`1 / (k + rank)`, `k = 60`, `N+1` penalty for single-list items) tagging `hybrid`, `vector`, or `keyword` | `src/services/knowledge/retrieval.fuse.js` |
| **Cross-Encoder Reranking** | Optional (`RAG_RERANKER_ENABLED=true`) ONNX `text-classification` scoring (`Xenova/ms-marco-MiniLM-L-6-v2`) in a persistent worker thread with deterministic fallback to RRF order | `src/services/knowledge/reranker/CrossEncoderReranker.js`, `rerankerWorker.js` |
| **Grounded Question Generation** | Token-budgeted RAG context assembly (`2.0 chars/token` calibration), Groq JSON mode, 8 question types, 3 difficulties, `INSUFFICIENT_CONTEXT` short-circuit | `src/services/questions/questionGeneration.service.js`, `tokenEstimate.util.js` |
| **Untrusted LLM Output Validation** | Type normalization, MCQ letter-to-text resolution, matching-pair validation, length bounds, and MD5 deduplication per topic | `src/services/questions/questionValidation.service.js`, `questionBank.repository.js` |
| **Multimodal Assignment Grading** | Text grading (`GROQ_TEXT_MODEL`) for typed/TXT/PDF submissions and vision transcription + grading (`GROQ_VISION_MODEL`) for handwritten/image uploads | `src/services/ai/groq.service.js`, `extractor.service.js`, `student.service.js` |
| **Async AI Job Queue & Recovery** | In-process concurrency-limited queue (`AI_QUEUE_CONCURRENCY=3`) with exponential backoff retries (`3` attempts) and startup crash recovery for stuck jobs | `src/services/ai/queue.service.js`, `server.js` |

---

## Technology Stack

### Backend (`classTrackv1-backend/server/package.json`)

| Category | Technology | Verified Version / Usage |
|---|---|---|
| Runtime & Framework | Node.js (18+), Express | `express@^4.19.2` |
| Database & Vector Store | PostgreSQL 16 + `pgvector`, `pg` | `pg@^8.23.0`, Docker image `pgvector/pgvector:pg16` |
| Schema Migrations | Flyway | Docker image `flyway/flyway:10-alpine` (`V1`–`V19`) |
| LLM Provider | Groq SDK | `groq-sdk@^1.2.1` |
| Local ML Inference | `@xenova/transformers` | `^2.17.2` (ONNX embeddings + cross-encoder reranker via `worker_threads`) |
| Document Extraction | `pdf-parse`, `mammoth` | `pdf-parse@^1.1.1`, `mammoth@^1.12.1` |
| Auth & Security | `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`, `express-rate-limit` | JWT access/refresh, bcrypt (cost 10), rate limiters |
| Validation & Docs | `joi`, `swagger-jsdoc`, `swagger-ui-express` | Request validation, OpenAPI UI at `/api-docs` |
| File Uploads & Reports | `multer`, `pdfkit`, `nodemailer` | Multipart uploads, PDF report generation, SMTP/console email |
| Logging & Testing | `winston`, `jest`, `supertest`, `nanoid` | Structured JSON/console logs, 79 Jest test suites |

### Frontend (`classTrackv1-frontend/package.json`)

| Category | Technology | Verified Version / Usage |
|---|---|---|
| Core UI | React 19, TypeScript (strict), Vite 6 | `react@^19.0.0`, `typescript@^5.6.3`, `vite@^6.0.1` |
| Component Library | Material UI 6 + Emotion + Recharts | `@mui/material@^6.1.6`, `@mui/icons-material@^6.1.6`, `recharts@^2.13.3` |
| Routing & State | React Router v7, TanStack Query v5, Zustand | `react-router-dom@^7.0.1`, `@tanstack/react-query@^5.59.16`, `zustand@^5.0.1` |
| Forms & Validation | React Hook Form, Zod, `@hookform/resolvers` | `react-hook-form@^7.53.1`, `zod@^3.23.8` |
| HTTP & UX | Axios, Notistack, `react-easy-crop` | `axios@^1.7.7` (with token-refresh interceptor), `notistack@^3.0.1` |
| Testing & Linting | Vitest, Testing Library, jsdom, ESLint 9 | `vitest@^4.1.11`, `@testing-library/react@^16.3.3` |

---

## System Architecture

ClassTrack AI uses a layered Express backend (`Routes -> Validators -> Controllers -> Services -> Repositories -> PostgreSQL/pgvector`) paired with a feature-sliced React SPA and isolated worker threads for CPU-bound ONNX inference.

```mermaid
flowchart TB
    Client["React 19 + TypeScript SPA (Vite 6, MUI 6, TanStack Query)"]
    Proxy["Vite Dev Proxy (/api/*) or Direct API Base (/api/v1)"]
    API["Express API Server (Helmet, CORS, RequestId, Rate Limiters, JWT/RBAC)"]

    subgraph Services["Backend Service Layer"]
        AuthSvc["Auth & IAM Service (JWT, Refresh Rotation, Lockout)"]
        ClassroomSvc["Teacher, Student, Admin & Quiz Services"]
        IngestSvc["Knowledge Ingestion Service (Async setImmediate)"]
        RetrievalSvc["Hybrid Retrieval Service (Vector + FTS + RRF + Rerank)"]
        QGSvc["Question Generation & Validation Services"]
        EvalQueue["In-Process AI Queue (Concurrency Cap + Exponential Backoff)"]
    end

    subgraph Workers["CPU-Isolated Worker Threads"]
        EmbedWorker["Embedding Worker (@xenova/transformers: all-MiniLM-L6-v2)"]
        RerankWorker["Reranker Worker (@xenova/transformers: ms-marco-MiniLM-L-6-v2)"]
    end

    subgraph External["External & Persistence"]
        PG["PostgreSQL 16 + pgvector (Relational Data, IVFFlat Vectors, FTS)"]
        Disk["Local Disk Storage (uploads/knowledge, uploads/, uploads/avatars)"]
        Groq["Groq Cloud API (Text, Vision, and RAG LLM Models)"]
        SMTP["SMTP Server / Console Transport (Nodemailer)"]
    end

    Client --> Proxy --> API
    API --> AuthSvc
    API --> ClassroomSvc
    API --> IngestSvc
    API --> RetrievalSvc
    API --> QGSvc
    ClassroomSvc --> EvalQueue

    IngestSvc --> Disk
    IngestSvc --> EmbedWorker
    IngestSvc --> PG

    RetrievalSvc --> EmbedWorker
    RetrievalSvc --> RerankWorker
    RetrievalSvc --> PG

    QGSvc --> RetrievalSvc
    QGSvc --> Groq
    QGSvc --> PG

    EvalQueue --> Disk
    EvalQueue --> Groq
    EvalQueue --> PG

    AuthSvc --> PG
    AuthSvc --> SMTP
```

---

## RAG Pipeline Architecture

The RAG subsystem splits into **asynchronous document ingestion** (non-blocking HTTP `202` upload) and **multi-stage hybrid retrieval**.

```mermaid
flowchart LR
    subgraph Ingestion["1. Async Document Ingestion Pipeline"]
        Up["Teacher Upload (PDF / DOCX / TXT)"] --> Magic["Multer + Magic-Byte & SHA-256 Dedupe"]
        Magic --> Rec["DB Row: status='uploaded' (HTTP 202)"]
        Rec --> Extract["Extract Text (pdf-parse / mammoth / fs) [60s timeout]"]
        Extract --> Norm["Normalize Text & Enforce Max 1M Chars"]
        Norm --> Chunk["Sentence-Aware Sliding Window (512 tok, 64 overlap, max 1000 chunks)"]
        Chunk --> EmbedDoc["Worker Thread: all-MiniLM-L6-v2 (Batch 10, 384-d) [300s timeout]"]
        EmbedDoc --> Store["Tx Persist to knowledge_chunks (vector(384)) -> status='ready'"]
    end

    subgraph Retrieval["2. Multi-Stage Hybrid Retrieval"]
        Q["Search / Generation Query + teacherId + hierarchy filters"] --> QEmbed["Worker Thread: 384-d Query Embedding + Dimension Guard"]
        QEmbed --> Vec["Stage 1a: pgvector Cosine Search (Top 20, status='ready')"]
        Q --> FTS["Stage 1b: PostgreSQL FTS websearch_to_tsquery + ts_rank_cd (Top 20)"]
        Vec --> RRF["Stage 2: Reciprocal Rank Fusion (k=60, N+1 penalty)"]
        FTS --> RRF
        RRF --> Rerank{"RAG_RERANKER_ENABLED?"}
        Rerank -->|true| CE["Stage 2b: Cross-Encoder Worker (Top 15 -> rerankScore)"]
        Rerank -->|false or fallback| Gate
        CE --> Gate["Stage 3a: Vector Similarity Gate (>= 0.30; keyword-only bypasses)"]
        Gate --> Div["Stage 3b: Diversity Filter (120-char prefix dedupe, <=3 consecutive/doc, Final K=8)"]
        Div --> Ctx["buildContext(): Source-labelled blocks within Char & Token Budgets"]
    end
```

### Key RAG Engineering Details
- **Non-Blocking ONNX Inference:** Because `@xenova/transformers` executes CPU ONNX inference synchronously (~100–400 ms per call), both embedding (`embeddingWorker.js`) and cross-encoder scoring (`rerankerWorker.js`) run inside persistent `worker_threads` workers with queued batch scheduling so the Node.js event loop remains responsive.
- **Scale-Invariant Fusion:** Cosine similarity (`0..1`) and `ts_rank_cd` lexical scores operate on incompatible scales. `retrieval.fuse.js` uses Reciprocal Rank Fusion (`rrfScore = 1/(60 + rank_vec) + 1/(60 + rank_kw)`) with an `N+1` rank penalty when a chunk appears in only one list.
- **Graceful Reranker Fallback:** If `CrossEncoderReranker` fails at runtime or is disabled (`RAG_RERANKER_ENABLED=false`), `retrieval.service.js` logs the failure and deterministically falls back to RRF ordering without breaking search or question generation.
- **Startup Crash Recovery:** `recoverStuckDocuments()` runs at server boot (`server.js`) and resets any documents left in `status = 'processing'` back to `'uploaded'` for re-processing.

---

## LLM Integration Architecture

ClassTrack AI isolates all LLM interactions behind two focused modules under `src/services/ai/`:

1. **`GroqLLMProvider` (`src/services/ai/providers/GroqLLMProvider.js`) implementing `LLMProvider`:**
   - Used by the RAG question-generation pipeline (`GROQ_RAG_MODEL`, default `llama3-70b-8192`).
   - Exposes `generateText()` and `generateStructuredOutput()` (`temperature: 0.1` default, `0.4` passed by question generation, `response_format: { type: 'json_object' }`).
   - Logs safe request-size metadata (`systemChars`, `userChars`, `estimatedInputTokens`, `maxTokens`) without logging context bodies or API keys.
   - Strips accidental Markdown JSON fences, slices the outermost `{...}` block, parses JSON, and surfaces Groq SDK HTTP status codes (`413` / token-limit errors) cleanly.

2. **Submission Grading Service (`src/services/ai/groq.service.js`):**
   - `analyzeText()` uses `GROQ_TEXT_MODEL` (default `llama3-70b-8192`, `temperature: 0.15`, `max_completion_tokens: 1024`, `response_format: { type: 'json_object' }`).
   - `analyzeImage()` uses `GROQ_VISION_MODEL` (`.env.example`: `meta-llama/llama-4-scout-17b-16e-instruct`; code fallback in `src/config/index.js`: `llava-v1.5-7b-4096-preview`) with multimodal `text` + `image_url` (base64 data URL) message parts to transcribe handwriting and grade in one pass.
   - Normalizes and clamps `score` to `[0, maxScore]` and validates `strengths` / `improvements` arrays.

---

## AI Question Generation Workflow

```mermaid
flowchart TD
    Req["Teacher (POST /questions/generate) or Student (POST /practice/generate)"] --> Guard["Input Guard: count <= QG_MAX_QUESTIONS (20) & Ownership Check"]
    Guard --> Search["Hybrid RAG Search (query = subject + topic, scoped to teacherId & topicId)"]
    Search --> Check{"chunks == 0 OR belowThreshold?"}
    Check -->|Yes| Insuff["Return HTTP 200 INSUFFICIENT_CONTEXT (No Groq call)"]
    Check -->|No| Budget["Compute Dynamic Token Budget (Window 6500 - Reserves - Output 250/q)"]
    Budget --> Prompt["Assemble Delimited Prompt (CONTEXT_START/END + STUDENT_REQUEST_START/END)"]
    Prompt --> GroqCall["GroqLLMProvider.generateStructuredOutput()"]
    GroqCall -->|HTTP 413 / TPM Error| Err400["Return Safe 400 Message"]
    GroqCall -->|JSON Response| Validate["questionValidation.service.js (8 types, options, answer matching)"]
    Validate --> Dedup["MD5 text_hash Check Against question_bank (topic_id, text_hash)"]
    Dedup -->|Teacher| Pending["Insert as status='pending_approval' (approve -> publish -> archive)"]
    Dedup -->|Student| Practice["Update to status='practice' (isolated from teacher queue)"]
```

### Supported Question Types & Token Budget Guard
- **Supported Types (`SUPPORTED_TYPES`):** `mcq`, `true_false`, `fill_blank`, `one_word`, `short_answer`, `matching`, `scenario`, `descriptive`.
- **Supported Difficulties:** `easy`, `medium`, `hard`.
- **Empirical Token Budget (`tokenEstimate.util.js`):** Calibrated at `2.0 chars/token` to prevent Groq free-tier 8,000 TPM (`413`) errors:
  `contextTokenBudget = windowTokens (6500) - systemPromptReserve (700) - userPromptOverhead (200) - max(400, count * 250) - safetyMargin (300)`, paired with a hard `QG_MAX_CONTEXT_CHARS=3500` cap and whole-chunk preservation.
- **Provenance Tracking:** Every persisted row records `curriculum_id`, `subject_id`, `chapter_id`, `topic_id`, `source_document_id`, `source_chunk_id`, `generation_model`, `generation_provider`, and `generation_prompt_version`.

---

## AI Assignment Evaluation Workflow

```mermaid
flowchart TD
    Submit["Student Submits Task (POST /student/tasks/:taskId/submit)"] --> ValidateUpload["Multer + Magic-Byte Check + Archive Prior Attempt to submission_versions"]
    ValidateUpload --> Save["Persist Submission Row -> HTTP 201 Immediately"]
    Save --> Flag{"task.ai_evaluation_enabled?"}
    Flag -->|false| Manual["Remain 'submitted' for Teacher Review"]
    Flag -->|true| Enqueue["Mark 'analyzing' & Enqueue in ai/queue.service.js (Concurrency=3)"]
    Enqueue --> Type{"fileType?"}
    Type -->|image| Vision["toBase64DataUrl() -> groq.service.analyzeImage() (Vision Model)"]
    Type -->|txt / pdf / text| TextExt["extractFromTxt / extractFromPdf / typedText -> groq.service.analyzeText()"]
    Vision --> Persist["Normalize & Clamp Score [0..maxScore] -> status='analyzed' + Notify Student"]
    TextExt --> Persist
    Vision -->|Error| Retry{"attempt < 3?"}
    TextExt -->|Error| Retry
    Retry -->|Yes| Backoff["Exponential Backoff (1.5s, 3s) & Re-queue"]
    Backoff --> Enqueue
    Retry -->|No| Failed["Mark status='failed' & Notify Student (Teacher can Re-analyze)"]
    Persist --> Override["Optional Teacher Override (teacher_score wins everywhere via effectiveScore)"]
```

- **Crash Recovery:** On server startup, `recoverStuckSubmissions()` atomically claims any submission in `'analyzing'` state older than `15` minutes (`claimStuckAnalyzing`) and re-enqueues it.
- **Note on Image MIME Handling:** `student.service.js` and `teacher.controller.js` currently pass `'image/jpeg'` as the MIME prefix to `toBase64DataUrl(filePath, 'image/jpeg')` for uploaded submission images (`.jpg`, `.jpeg`, `.png`, `.webp` are accepted by `upload.middleware.js`).

---

## Security and Reliability

Only mechanisms verified in the repository source code are listed below:

- **Authentication & Token Hygiene:**
  - Short-lived JWT access tokens (`15m` default) + opaque `64`-byte rotating refresh tokens (`30d` default) stored as **SHA-256 hashes** in `refresh_tokens`.
  - **Refresh token reuse detection:** Presenting an already-rotated refresh token revokes every active session for that user (`token.service.js`).
  - Passwords hashed with `bcryptjs` (cost factor `10`).
  - Password-reset tokens, email-verification tokens, and teacher registration codes are stored exclusively as **SHA-256 hashes**.
  - Password reset revokes all active sessions; `forgot-password` returns a generic `200` message to prevent account enumeration.
- **Authorization & Tenant Isolation:**
  - Every protected route checks JWT validity (`authenticate`), which re-queries `is_active` and `locked_until` from PostgreSQL on **every request**.
  - Role guards (`authorizeRoles`) and granular RBAC permission guards (`authorizePermissions`) across 29 permission codes (`permissions.constants.js`).
  - **RAG & Question Bank Isolation:** Vector search, PostgreSQL FTS keyword search, hierarchy lookups, question generation, and quiz builders resolve `teacher_id` from the authenticated JWT (or via the student's `classroom -> teacher_id` join), never from request bodies. Only `status = 'ready'` and `deleted_at IS NULL` documents are searchable.
- **Prompt Injection & AI Output Safety:**
  - Assignment submissions are wrapped in `===STUDENT_SUBMISSION_START/END===` delimiters (`groq.service.js`).
  - RAG context chunks and student generation requests are wrapped in `=== CONTEXT_START / CONTEXT_END ===` and `=== STUDENT_REQUEST_START / STUDENT_REQUEST_END ===` delimiters (`questionGeneration.service.js`).
  - LLM outputs are parsed defensively, schema-validated (`questionValidation.service.js`), and clamped (`score` in `[0, maxScore]`).
- **Upload, HTTP & Logging Hardening:**
  - Separate Multer pipelines for submissions (`15 MB`), knowledge docs (`50 MB`), and avatars (`5 MB`, SVG explicitly blocked for XSS prevention), each enforcing MIME allowlists, randomized filenames, and **magic-byte signature verification**.
  - `helmet` security headers, strict `CORS` (`CLIENT_URL`), `express-rate-limit` on auth and AI generation endpoints, and Joi schema validation (`validate.middleware.js`).
  - Structured Winston logging (`logger.util.js`) attaches `requestId` (`X-Request-Id`) while omitting passwords, tokens, API keys, and full document/submission bodies.

---

## Project Directory Structure

```text
classTrack-AI/
├── classTrackv1-backend/
│   ├── docker-compose.yml                  # PostgreSQL 16 (pgvector) + Flyway 10 services
│   ├── docs/
│   │   └── IAM_MODULE.md                   # Enterprise IAM design documentation
│   ├── database/
│   │   ├── init/01_extensions.sql          # Enables pgvector extension on DB init
│   │   └── migrations/flyway/              # Versioned SQL migrations (V1__ through V19__)
│   └── server/
│       ├── app.js                          # Express app factory (middleware, Swagger, /api & /api/v1)
│       ├── server.js                       # HTTP server entrypoint + startup crash recovery
│       ├── setup-db.js                     # Manual DDL bootstrap (alternative to Flyway, V1 tables)
│       ├── seed.js                         # Demo data seeder (admin, teacher, classroom, student)
│       ├── jest.config.js                  # Jest configuration
│       ├── .env.example                    # Backend environment variable template
│       ├── package.json                    # Backend dependencies and scripts
│       ├── src/
│       │   ├── config/                     # Env config (index.js) & OpenAPI spec (swagger.config.js)
│       │   ├── constants/                  # 29 RBAC permission codes & role mappings
│       │   ├── controllers/                # Thin HTTP controllers (11 files)
│       │   ├── database/connection.js      # pg connection pool + [rows, fields] query shim
│       │   ├── middleware/                 # Auth/RBAC, rate limits, Multer + magic-byte checks, Joi
│       │   ├── repositories/               # SQL data access layer (24 repositories)
│       │   ├── routes/                     # Express routers + routes/v1/*
│       │   ├── services/
│       │   │   ├── ai/                     # groq.service.js, extractor, queue, providers/* (worker)
│       │   │   ├── knowledge/              # ingestion, chunking, retrieval, RRF fuse, reranker/* (worker)
│       │   │   ├── questions/              # questionGeneration, validation, bank, practice, sessions, mastery
│       │   │   ├── report/                 # PDF (pdfkit) & CSV exporters
│       │   │   └── *.service.js            # admin, auth, avatar, email, notification, quizAssignment, student, teacher, token
│       │   ├── utils/                      # JWT, tokens, scoring/EMA mastery, tokenEstimate, logger
│       │   └── validators/                 # Joi schemas
│       └── tests/
│           ├── setup.js                    # Test env setup (mocked-DB vs REAL_DB_TESTS=1)
│           ├── unit/                       # Unit test suites (services, repos, middleware, utils)
│           └── integration/                # Supertest API suites + *.realdb.test.js pgvector suites
├── classTrackv1-frontend/
│   ├── .env.example                        # VITE_API_BASE_URL & VITE_APP_NAME
│   ├── package.json                        # React 19, MUI 6, Vite 6, Vitest dependencies
│   ├── vite.config.ts                      # Vite + Vitest config (/api proxy -> :5000)
│   └── src/
│       ├── app/                            # AppProviders, AuthProvider, queryClient
│       ├── components/                     # CurriculumNavigator, QuizQuestionCard, UserAvatar, layout, charts
│       ├── features/                       # Feature-sliced API clients & React Query hooks
│       ├── layouts/                        # DashboardLayout & role-based navConfig
│       ├── pages/                          # Admin, Teacher, Student, Account, and Auth pages
│       ├── routes/                         # AppRoutes, ProtectedRoute, RoleRoute
│       ├── services/                       # Axios apiClient (with refresh queue), tokenStorage
│       ├── theme/                          # MUI theme & dark/light mode provider
│       └── types/                          # Strict TypeScript domain interfaces
├── img_1788019543842.png                   # Quiz Assignment workflow diagram asset
├── img_1788020200377.png                   # Quiz Assignment schema relationship diagram asset
└── README.md
```

---

## Database and Vector Storage

ClassTrack AI uses **PostgreSQL 16** with the **`pgvector`** extension (`CREATE EXTENSION IF NOT EXISTS vector;` in `classTrackv1-backend/database/init/01_extensions.sql`) and **Flyway** migrations (`V1` through `V19`).

### Vector & Full-Text Storage (`knowledge_chunks`)
- **Embedding Column:** `embedding vector(384)` (matches `Xenova/all-MiniLM-L6-v2`).
- **Vector Index:** `CREATE INDEX idx_knowledge_chunks_embedding ON knowledge_chunks USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);`
- **Lexical Search:** Computed via `to_tsvector('english', kc.chunk_text)` and queried with `websearch_to_tsquery('english', $1)` + `ts_rank_cd(...)`.
- **Source Provenance:** `source_meta JSONB` (`{ page, section }`), `chunk_index`, `char_count`, `token_approx`, and cascade `ON DELETE CASCADE` from `curricula -> subjects -> chapters -> topics -> knowledge_documents -> knowledge_chunks`.

### Flyway Migration History (`classTrackv1-backend/database/migrations/flyway/`)

| Version | Migration File | Summary |
|---|---|---|
| `V1` | `V1__initial_schema.sql` | Core tables: `permissions`, `role_permissions`, `admins`, `teachers`, `classrooms`, `students`, `tasks`, `submissions`, `submission_versions`, `notifications`, `refresh_tokens`, `email_verification_tokens`, `password_reset_tokens`, `login_history`, `audit_logs` |
| `V2` | `V2__seed_permissions.sql` | Seeds initial 15 RBAC permission codes and role mappings |
| `V3` | `V3__rag_knowledge_base.sql` | `curricula`, `subjects`, `chapters`, `topics`, `knowledge_documents`, `knowledge_chunks` (`vector(384)` + IVFFlat index) |
| `V4` | `V4__rag_permissions.sql` | Seeds `knowledge:manage_own` and `knowledge:search` |
| `V5` | `V5__question_bank.sql` | `question_bank` table with 8 question types, provenance FKs, lifecycle statuses, and `UNIQUE (topic_id, text_hash)` deduplication |
| `V6` | `V6__question_bank_permissions.sql` | Seeds question-bank lifecycle permissions |
| `V7` | `V7__student_view_own_permission.sql` | Grants `question:view_own` to students |
| `V8` | `V8__quiz_attempts.sql` | `quiz_attempts` table + `question:attempt` permission |
| `V9` | `V9__quiz_results_permissions.sql` | Seeds `question:view_results` for teachers |
| `V10` | `V10__student_practice.sql` | Adds `'practice'` status to `question_bank` + `question:practice_generate` permission |
| `V11` | `V11__quiz_assignments.sql` | `quiz_assignments`, `quiz_assignment_questions`, `quiz_assignment_attempts` |
| `V12` | `V12__quiz_assignment_permissions.sql` | Seeds `quiz:create`, `quiz:manage_own`, `quiz:attempt` |
| `V13` | `V13__knowledge_hard_delete_cleanup.sql` | Cleans orphaned soft-deleted knowledge hierarchy rows before cascade hard-delete |
| `V14` | `V14__practice_sessions.sql` | `practice_sessions` table + `practice:session_manage` permission |
| `V15` | `V15__practice_session_id_quiz_attempts.sql` | Adds nullable `practice_session_id` FK to `quiz_attempts` |
| `V16` | `V16__student_topic_mastery.sql` | `student_topic_mastery` table + `practice:mastery_view` permission |
| `V17` | `V17__student_email_mobile.sql` | Nullable `email`, `mobile_number` (with partial unique indexes) and nullable `classroom_id` on `students` |
| `V18` | `V18__teacher_registration_codes.sql` | `teacher_registration_codes` table + `teachers.mobile_number` |
| `V19` | `V19__profile_photos.sql` | Adds `avatar_path` column to `admins`, `teachers`, and `students` |

> **Note:** `classTrackv1-backend/server/setup-db.js` only bootstraps the initial `V1` tables and permissions. For the full application (including RAG, question bank, quizzes, mastery, and profile photos), use **Docker + Flyway** (`V1`–`V19`).

---

## Installation Prerequisites

- **Node.js 18+** and **npm**
- **Docker** and **Docker Compose** (for PostgreSQL 16 + pgvector and Flyway 10)
- **Groq API Key** (free or paid tier from [console.groq.com](https://console.groq.com) — server fails fast at startup if `GROQ_API_KEY` is missing)
- **Internet access on first run** so `@xenova/transformers` can download and cache the quantized ONNX weights (`Xenova/all-MiniLM-L6-v2` and `Xenova/ms-marco-MiniLM-L-6-v2`) locally

---

## Environment Configuration

### Backend (`classTrackv1-backend/server/.env`)

Copy `classTrackv1-backend/server/.env.example` to `classTrackv1-backend/server/.env`.

| Group | Variables | Notes / Defaults from `.env.example` & `src/config/index.js` |
|---|---|---|
| **Server** | `PORT`, `NODE_ENV`, `CLIENT_URL` | `5000`, `development`, `http://localhost:5173` |
| **PostgreSQL** *(required)* | `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_POOL_LIMIT` | `localhost`, `5432`, `classtrack`, `classtrack_password`, `classtrack_ai`, `10` |
| **JWT & Auth** *(secret required)* | `JWT_SECRET`, `JWT_EXPIRES_IN`, `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`, `JWT_REFRESH_TOKEN_BYTES` | `7d` (legacy), `15m`, `30d`, `64` |
| **Lockout & Verification** | `MAX_FAILED_LOGIN_ATTEMPTS`, `LOCKOUT_DURATION_MINUTES`, `REQUIRE_EMAIL_VERIFICATION`, `EMAIL_VERIFICATION_EXPIRES_HOURS`, `PASSWORD_RESET_EXPIRES_MINUTES` | `5`, `15`, `false`, `24`, `60` |
| **SMTP Email** *(optional)* | `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM`, `EMAIL_FROM_NAME` | If `SMTP_HOST` is blank, emails log to console via Nodemailer stub |
| **Groq LLM** *(key required)* | `GROQ_API_KEY`, `GROQ_TEXT_MODEL`, `GROQ_VISION_MODEL`, `GROQ_RAG_MODEL` | Text/RAG default: `llama3-70b-8192`; `.env.example` vision: `meta-llama/llama-4-scout-17b-16e-instruct` (code fallback: `llava-v1.5-7b-4096-preview`) |
| **Embeddings** | `EMBEDDING_PROVIDER`, `EMBEDDING_MODEL`, `EMBEDDING_DIMENSION` | `local`, `Xenova/all-MiniLM-L6-v2`, `384` |
| **RAG & Reranker** | `RAG_CANDIDATE_K`, `RAG_KEYWORD_CANDIDATE_K`, `RAG_FINAL_K`, `RAG_MIN_SIMILARITY`, `RAG_RRF_K`, `RAG_RERANKER_ENABLED`, `RAG_RERANKER_MODEL`, `RAG_RERANKER_CANDIDATE_K`, `RAG_MAX_DOC_CHARS`, `RAG_CHUNK_TOKENS`, `RAG_OVERLAP_TOKENS`, `RAG_UPLOAD_DIR`, `RAG_MAX_SIZE_MB`, `RAG_MAX_RETRIES` | `20`, `20`, `8`, `0.30`, `60`, `true`, `Xenova/ms-marco-MiniLM-L-6-v2`, `15`, `1000000`, `512`, `64`, `uploads/knowledge`, `50`, `3` |
| **Question Gen & Budget** | `QG_MAX_QUESTIONS`, `QG_MAX_CONTEXT_CHARS`, `QG_MAX_TOKENS`, `QG_TIMEOUT_MS`, `QG_PROMPT_VERSION`, `QG_RETRIEVAL_TOP_K`, `QG_LLM_CONTEXT_WINDOW_TOKENS`, `QG_SYSTEM_PROMPT_RESERVE_TOKENS`, `QG_USER_PROMPT_OVERHEAD_TOKENS`, `QG_OUTPUT_TOKENS_PER_QUESTION`, `QG_MIN_OUTPUT_RESERVE_TOKENS`, `QG_SAFETY_MARGIN_TOKENS` | `20`, `3500`, `4096`, `60000`, `v1`, `20`, `6500`, `700`, `200`, `250`, `400`, `300` |
| **Uploads & AI Queue** | `MAX_UPLOAD_MB`, `UPLOAD_DIR`, `AVATAR_MAX_SIZE_MB`, `AVATAR_UPLOAD_DIR`, `AI_QUEUE_CONCURRENCY` | `15`, `uploads`, `5`, `uploads/avatars`, `3` |
| **Logging** | `LOG_LEVEL`, `LOG_DIR` | `debug` (`warn` in prod), `logs` |

### Frontend (`classTrackv1-frontend/.env`)

Copy `classTrackv1-frontend/.env.example` to `classTrackv1-frontend/.env`:

```dotenv
VITE_API_BASE_URL=http://localhost:5000/api/v1
VITE_APP_NAME=ClassTrack AI
```

---

## Local Development Setup

### 1. Clone the repository

```bash
git clone https://github.com/sonawneg123/classTrack-AI.git
cd classTrack-AI
```

### 2. Configure environment files

```bash
cp classTrackv1-backend/server/.env.example classTrackv1-backend/server/.env
cp classTrackv1-frontend/.env.example classTrackv1-frontend/.env
```

Edit `classTrackv1-backend/server/.env` and set `DB_PASSWORD`, `JWT_SECRET`, and `GROQ_API_KEY`.

### 3. Start PostgreSQL 16 + pgvector

```bash
cd classTrackv1-backend
docker compose up -d postgres
```

Wait until the `classtrack_postgres` container reports `healthy` (`docker compose ps`).

### 4. Apply Flyway migrations (`V1`–`V19`)

```bash
docker compose --profile migrate run --rm flyway
```

> **Note:** Check `classTrackv1-backend/docker-compose.yml` — `flyway` defaults `DB_HOST` to `postgres` on the Docker network and reads `DB_USER`, `DB_PASSWORD`, `DB_NAME` from your shell environment or defaults (`classtrack` / `classtrack_password` / `classtrack_ai`). If you change credentials in `server/.env`, export them or pass them when running Docker Compose.

### 5. Install dependencies & seed demo data

```bash
cd server
npm install
npm run seed
```

Demo accounts created by `seed.js`:

| Role | Identifier | Password | Notes |
|---|---|---|---|
| **Admin** | `admin@classtrack.ai` | `Admin@123` | Full platform admin |
| **Teacher** | `teacher@classtrack.ai` | `Teacher@123` | Owns classroom `Grade 8 - Mathematics` (join code `DEMO1234`) |
| **Student** | `demo_student` | `Demo@123` | Enrolled in `DEMO1234` |

```bash
cd ../../classTrackv1-frontend
npm install
```

---

## How to Run Frontend and Backend

### Start the Backend API

```bash
cd classTrackv1-backend/server
npm run dev      # Development with nodemon
# or
npm start        # Production Node process
```

- API listens on `http://localhost:5000`
- Health check: `GET http://localhost:5000/api/health`
- Swagger/OpenAPI UI: `http://localhost:5000/api-docs` (raw spec at `/api-docs.json`)

### Start the Frontend Dev Server

```bash
cd classTrackv1-frontend
npm run dev
```

- Vite dev server runs on `http://localhost:5173` and proxies `/api/*` to `http://localhost:5000`.

### Build Frontend for Production

```bash
cd classTrackv1-frontend
npm run build
```

> **Verified TypeScript Status:** Running `npm run typecheck` (`tsc -b --noEmit`) currently exits with errors in `src/pages/teacher/QuizAssignmentDetailPage.tsx` (missing MUI/icon imports and unused type imports) and `vite.config.ts` (`vmForks` property type mismatch in `InlineConfig`). `npm run build` runs `tsc -b && vite build`, so those TypeScript errors must be resolved for a clean production `tsc` build, whereas `npm run dev` serves the application without blocking.

---

## Testing Instructions

### Backend Tests (Jest + Supertest)

Standard unit and HTTP integration tests mock the PostgreSQL pool (`tests/setup.js`) and do not require a live database:

```bash
cd classTrackv1-backend/server
npm test
```

**Verified result (executed against current codebase):**
- **74 passed, 5 skipped** (79 suites total)
- **1,298 passed, 56 skipped** (1,354 tests total)

The 5 skipped suites (`knowledgeDeletion.realdb.test.js`, `knowledgeIngestion.realdb.test.js`, `ragHybrid.realdb.test.js`, `ragIsolation.realdb.test.js`, `ragRerank.realdb.test.js`) are gated behind `REAL_DB_TESTS=1` and require a running PostgreSQL + pgvector instance with Flyway migrations applied (and will download local ONNX weights on first run):

```bash
cd classTrackv1-backend/server
REAL_DB_TESTS=1 npx jest --testPathPattern="realdb" --forceExit --testTimeout=300000
```

*(On Windows PowerShell: `$env:REAL_DB_TESTS="1"; npx jest --testPathPattern="realdb" --forceExit --testTimeout=300000`)*

### Frontend Tests (Vitest + Testing Library)

```bash
cd classTrackv1-frontend
npm test
```

**Verified result (executed against current codebase):**
- **4 test files passed, 1 failed** (5 files total)
- **56 tests passed, 7 failed** (63 tests total)
- **Known test failure:** `src/pages/auth/__tests__/TeacherRegisterPage.test.tsx` currently has 7 failing tests due to Testing Library query collisions (e.g., `/teacher registration/i` matching both the heading and label text).

---

## API Overview

All primary endpoints are mounted under **`/api/v1`** (legacy `/api/{auth,account,admin,teacher,student}/*` mounts also remain for backward compatibility).

### System & Docs
- `GET /api/health` — API health check (public)
- `GET /api-docs` & `GET /api-docs.json` — Swagger UI & OpenAPI 3.0 JSON spec (IAM endpoints)

### Authentication — `/api/v1/auth`
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/auth/admin/login` | Public | Admin email/password login (returns access + refresh tokens) |
| `POST` | `/auth/teacher/login` | Public | Teacher email/password login |
| `POST` | `/auth/teacher/register` | Public | Teacher self-registration with admin-issued code |
| `POST` | `/auth/student/register` | Public | Student registration (classroom code / identity) |
| `POST` | `/auth/student/login` | Public | Student login |
| `GET` | `/auth/me` | Bearer | Current authenticated user + permissions |
| `POST` | `/auth/refresh` | Public | Rotate refresh token and issue new token pair |
| `POST` | `/auth/logout` | Bearer | Revoke current refresh token |
| `POST` | `/auth/logout-all` | Bearer | Revoke all refresh tokens for current user |
| `POST` | `/auth/forgot-password` | Public | Request password reset email (generic 200 response) |
| `GET` | `/auth/validate-reset-token` | Public | Validate password reset token (`?token=`) |
| `POST` | `/auth/reset-password` | Public | Complete password reset and revoke sessions |
| `POST` | `/auth/verify-email` | Public | Verify email token |
| `POST` | `/auth/resend-verification` | Public | Resend email verification link |
| `POST` | `/auth/change-password` | Bearer | Change own password |

### Account — `/api/v1/account`
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/account/profile` | Bearer | Get authenticated user profile + `avatarUrl` |
| `PUT` | `/account/profile/photo` | Bearer | Upload/replace profile photo (JPEG/PNG/WebP) |
| `DELETE` | `/account/profile/photo` | Bearer | Remove profile photo |
| `GET` | `/account/avatar/:filename` | Public | Serve avatar image by unguessable hex filename |
| `GET` | `/account/notifications` | Bearer | List user notifications |
| `PATCH` | `/account/notifications/read-all` | Bearer | Mark all notifications read |
| `PATCH` | `/account/notifications/:id/read` | Bearer | Mark single notification read |
| `POST` | `/account/change-password` | Bearer | Change own password |

### Admin — `/api/v1/admin` (`admin` role)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/admin/dashboard`, `/admin/stats` | Aggregated platform KPIs, alerts, and stats |
| `GET` | `/admin/audit-logs` | Paginated audit logs |
| `POST`, `GET` | `/admin/teachers` | Create teacher / list teachers |
| `GET`, `PATCH` | `/admin/teachers/:id` | Get teacher details / update profile |
| `PATCH` | `/admin/teachers/:id/status`, `/toggle-active` | Set or toggle active status |
| `POST` | `/admin/teachers/:id/reset-password` | Admin-initiated password reset |
| `PATCH`, `DELETE` | `/admin/teachers/:id/classroom`, `/:classroomId` | Assign or remove teacher from classroom |
| `POST`, `GET` | `/admin/teacher-registration-codes` | Generate or list registration codes |
| `POST` | `/admin/teacher-registration-codes/:id/revoke` | Revoke unused registration code |
| `POST`, `GET` | `/admin/classrooms` | Create or list classrooms |

### Teacher — `/api/v1/teacher` (`teacher` role)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/teacher/dashboard` | Aggregated classroom, student, and evaluation stats |
| `GET` | `/teacher/classrooms` | Simple list of owned classrooms |
| `GET`, `POST` | `/teacher/classrooms/manage` | Paginated classroom list / create classroom |
| `GET`, `PATCH`, `DELETE` | `/teacher/classrooms/manage/:classroomId` | Get, update, or soft-delete classroom |
| `PATCH` | `/teacher/classrooms/manage/:classroomId/{archive,restore,regenerate-code}` | Archive, restore, or regenerate join code |
| `GET` | `/teacher/classrooms/manage/:classroomId/grading-overview` | Per-task and per-student grading aggregates |
| `GET`, `POST` | `/teacher/classrooms/:classroomId/tasks` | List or create tasks inside a classroom |
| `GET` | `/teacher/classrooms/:classroomId/{report,export-csv}` | Download classroom PDF report or CSV grades |
| `GET`, `POST` | `/teacher/tasks` | Paginated flat task list / create task |
| `GET`, `PATCH`, `DELETE` | `/teacher/tasks/:taskId` | Get, update, or soft-delete task |
| `PATCH` | `/teacher/tasks/:taskId/{publish,unpublish,archive,restore,toggle-active}` | Task lifecycle transitions |
| `POST` | `/teacher/tasks/:taskId/duplicate` | Duplicate task as draft |
| `GET` | `/teacher/tasks/:taskId/submissions` | Submission roster for a task |
| `GET` | `/teacher/pending-evaluations` | Cross-classroom submissions awaiting teacher score |
| `GET` | `/teacher/submissions/:submissionId`, `/history` | Submission detail and attempt version history |
| `PATCH` | `/teacher/submissions/:submissionId/override-score` | Override AI score and feedback |
| `POST` | `/teacher/submissions/:submissionId/reanalyze` | Re-enqueue submission for Groq evaluation |
| `POST` | `/teacher/students/:studentId/reset-password` | Reset student password |

### Knowledge Base & RAG — `/api/v1/knowledge` (`teacher`) & `/api/v1/student/knowledge` (`student`)
| Method | Endpoint | Role | Description |
|---|---|---|---|
| `GET`, `POST`, `DELETE` | `/knowledge/curricula`, `/:curriculumId` | Teacher | Manage curricula (hard-delete cascades) |
| `GET`, `POST`, `DELETE` | `/knowledge/curricula/:curriculumId/subjects`, `/subjects/:subjectId` | Teacher | Manage subjects |
| `GET`, `POST`, `DELETE` | `/knowledge/subjects/:subjectId/chapters`, `/chapters/:chapterId` | Teacher | Manage chapters |
| `GET`, `POST`, `DELETE` | `/knowledge/chapters/:chapterId/topics`, `/topics/:topicId` | Teacher | Manage topics |
| `GET`, `POST` | `/knowledge/topics/:topicId/documents` | Teacher | List or upload PDF/DOCX/TXT (returns HTTP `202`) |
| `GET`, `POST`, `DELETE` | `/knowledge/documents/:documentId/{status,retry}`, `/:documentId` | Teacher | Check ingestion status, retry failed, or archive |
| `POST` | `/knowledge/search` | Teacher | Hybrid RAG search (pgvector + FTS + RRF + reranker) |
| `GET` | `/student/knowledge/curricula`, `.../subjects`, `.../chapters`, `.../topics` | Student | Read-only curriculum browsing scoped to classroom's teacher |

### Question Bank, Practice & Quiz Assignments — `/api/v1/{questions,practice,teacher/quiz-assignments,student/quiz-assignments}`
| Method | Endpoint | Role | Description |
|---|---|---|---|
| `POST` | `/questions/generate` | Teacher | Rate-limited RAG + Groq question generation (`pending_approval`) |
| `GET` | `/questions/review-queue`, `/published`, `/pending-approval`, `/topics/:topicId`, `/:questionId` | Teacher | Browse and inspect questions |
| `PATCH` | `/questions/:questionId/{approve,reject,publish,archive}` | Teacher | Question lifecycle transitions |
| `GET` | `/questions/topics/:topicId/results`, `/:questionId/results` | Teacher | View student attempt results |
| `GET` | `/questions/my-questions`, `/topics/:topicId/published`, `/:questionId/view` | Student | Browse own/published questions |
| `POST`, `GET` | `/questions/:questionId/attempt`, `/:questionId/my-attempt`, `/my-attempts` | Student | Submit and inspect published question attempts |
| `POST` | `/practice/generate` | Student | Rate-limited private AI practice generation (`status='practice'`) |
| `GET` | `/practice/questions`, `/questions/:questionId` | Student | List or view private practice questions |
| `POST`, `GET` | `/practice/questions/:questionId/attempt` | Student | Submit or fetch practice attempt |
| `POST`, `GET` | `/practice/sessions`, `/sessions/:sessionId`, `/sessions/:sessionId/complete` | Student | Create, view, and complete practice sessions |
| `GET` | `/practice/mastery`, `/mastery/:topicId` | Student | View per-topic mastery and derived difficulty |
| `POST`, `GET`, `PATCH`, `DELETE` | `/teacher/quiz-assignments`, `/:quizId` | Teacher | Quiz CRUD, `/publish`, `/archive` |
| `POST`, `PUT`, `DELETE` | `/teacher/quiz-assignments/:quizId/questions` (`.../batch`, `.../order`, `/:questionId`) | Teacher | Manage quiz questions |
| `GET` | `/teacher/quiz-assignments/:quizId/results` (`.../pdf`, `/students/:studentId/attempts/:attemptNumber`) | Teacher | View or export quiz assignment results |
| `GET`, `POST` | `/student/quiz-assignments`, `/:quizId`, `/:quizId/start`, `/:quizId/submit`, `/:quizId/attempt`, `/:quizId/attempts` | Student | List, start, submit, and review quiz assignments |

### Student Tasks — `/api/v1/student` (`student` role)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/student/tasks` | List assigned classroom tasks with computed status & effective score |
| `POST` | `/student/tasks/:taskId/submit` | Submit assignment (multipart file or typed text) |
| `GET` | `/student/submissions`, `/:submissionId/history` | Submission list and version history |
| `GET` | `/student/report` | Download personal progress PDF report |

---

## Visual Assets from Repository

The repository currently includes two architecture/workflow diagram assets at the root (live UI screenshots have not yet been added to the repository):

### Quiz Assignment & Question Bank Lifecycle Diagram
![Quiz Assignment Workflow](img_1788019543842.png)

### Quiz Assignment Database Relationship Diagram
![Quiz Assignment Schema](img_1788020200377.png)

---

## Current GenAI Capabilities and Agentic AI Roadmap

> **Scope Clarification:** ClassTrack AI is **not** currently an autonomous multi-agent system. Today it implements deterministic, human-triggered GenAI pipelines (hybrid RAG retrieval, cross-encoder reranking, structured LLM generation, and queued multimodal grading). The agentic items below are **planned future work** and are **not yet implemented**.

### Existing GenAI Capabilities (Implemented & Verified)
- Local CPU-isolated ONNX embeddings (`Xenova/all-MiniLM-L6-v2`, 384-d) and cross-encoder reranking (`Xenova/ms-marco-MiniLM-L-6-v2`) via `worker_threads`.
- Hybrid retrieval combining PostgreSQL `pgvector` cosine similarity and PostgreSQL Full-Text Search (`tsvector`/`websearch_to_tsquery`) with Reciprocal Rank Fusion (`k=60`).
- Token-budget-aware RAG question generation via Groq (`GroqLLMProvider`), strict JSON schema validation, MD5 deduplication, and `INSUFFICIENT_CONTEXT` gating.
- Asynchronous multimodal assignment grading via Groq text and vision models with an in-process retry queue, startup crash recovery, and teacher override support.
- Deterministic EMA topic mastery tracking (`student_topic_mastery`) with read-time difficulty derivation (`easy` / `medium` / `hard`).

### Planned Agentic AI & Platform Improvements (Not Yet Implemented)
- **Tool-Calling Learning Assistant:** A conversational study assistant grounded in the student's classroom knowledge base with explicit tool calls for search, hint generation, and citation lookup.
- **Agent-Based Personalized Study Planning:** Multi-step planning workflows that inspect `student_topic_mastery` trends and upcoming assignment due dates to propose targeted revision schedules.
- **Mastery-Aware Adaptive Question Selection:** Automatically wiring the already-computed `current_difficulty` from `masteryUpdate.service.js` into practice session generation defaults and difficulty progression.
- **Human-Approved Teacher Actions:** Draft-and-confirm workflows where an AI assistant prepares quiz drafts, rubric suggestions, or remedial assignments that require explicit teacher approval before publishing.
- **Agent Workflow Orchestration & Rubric Grading:** Structured multi-step grading pipelines with a configurable teacher rubric editor and durable external job queuing (e.g., BullMQ / pg-boss).
- **Platform & Engineering Backlog:** Resolving the pre-existing `QuizAssignmentDetailPage.tsx` / `vite.config.ts` TypeScript errors and `TeacherRegisterPage.test.tsx` test failures, adding a containerized app `Dockerfile` / CI pipeline, and adding UI screenshots.

---

## Learning Outcomes and Technical Highlights

Evaluating this repository demonstrates practical engineering across:

- **Generative AI & LLM Engineering:** Structured JSON generation with Groq SDK, multimodal vision+text grading, prompt-injection delimiter isolation, and deterministic output validation/clamping.
- **Production-Minded Hybrid RAG:** Asynchronous document ingestion (`pdf-parse`, `mammoth`), sentence-aware sliding-window chunking, dual vector + FTS retrieval, Reciprocal Rank Fusion, diversity filtering, and local ONNX cross-encoder reranking.
- **Node.js Concurrency & Systems Engineering:** Offloading blocking ONNX inference into reusable `worker_threads` workers, empirical token-budget estimation (`2.0 chars/token`) calibrated against Groq TPM limits, in-process exponential-backoff queuing, and atomic SQL crash recovery on startup.
- **Relational + Vector Data Modeling:** 19 Flyway SQL migrations on PostgreSQL 16 + `pgvector` (IVFFlat cosine index, transactional `FOR UPDATE` mastery locking, SHA-256 token/code hashing, and cascade-safe ownership scoping).
- **Full-Stack TypeScript Integration:** React 19 + MUI 6 + TanStack Query v5 + Axios refresh-token request queuing + Vitest/Jest test coverage.

---

## Author

**Gaurav Sonawane**
- GitHub Repository: [https://github.com/sonawneg123/classTrack-AI](https://github.com/sonawneg123/classTrack-AI)
- GitHub Profile: [https://github.com/sonawneg123](https://github.com/sonawneg123)

---

## License

This project is licensed under the **MIT License**.
