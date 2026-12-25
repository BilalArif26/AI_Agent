# NovaChat AI — Full-Stack AI Chatbot Application

A modern, dark-themed, Gemini-inspired AI chatbot built with **React + Vite + Tailwind CSS** on the frontend, **FastAPI + Uvicorn (Python)** on the backend, **Supabase Auth & PostgreSQL** for authentication/history/usage quotas, and official SDK integrations for **Google Gemini (`google-genai`)** and **Groq (`groq`)**.

---

## Key Features

- **Gemini-Inspired Dark UI**
  - Fixed-height collapsible sidebar (`New chat`, **only Recent Chats scrolls**, fixed bottom usage quota & profile).
  - Responsive desktop and mobile layout with slide-over mobile drawer.
  - Dynamic time-aware English welcome messages and quick prompt cards.
  - Pill-shaped input bar with **Plus upload menu** (strictly gated by authentication), **mobile Take Photo camera support**, **Microphone voice input** (Web Speech API), and **Model selector**.
- **Real Supabase Authentication**
  - Guest users see `Guest` in the sidebar and receive a centered login popup when attempting to upload files or use protected tools.
  - Logged-in users see their real display name, avatar/initials, and plan tier (`Free` / `Pro`).
  - Client-side validation for login & signup with **Show Password** positioned directly below the password field.
  - Backend verifies Supabase Bearer JWTs on all private routes.
- **Dual AI Providers & Access Control**
  - **Google Gemini (`google-genai` SDK):** `gemini-3.8-flash`, `gemini-3.5-flash-lite`, `gemini-4-hydrogen`, `gemini-3-flash-preview` (free), plus locked paid models `gemini-4-neon`, `gemini-3.1-pro-preview`.
  - **Groq (`groq` SDK):** `llama-3.3-70b-versatile`, `llama-3.1-8b-instant`, `openai/gpt-oss-120b`, `openai/gpt-oss-20b` (free), plus locked Pro model `qwen/qwen3.8-27b`.
  - Live runtime model availability verification endpoint: `GET /api/models/verify`.
  - Server-side model access enforcement (`403 Forbidden` if a Free user requests a Pro model).
- **Real File Upload & Processing**
  - Supports **Images** (`PNG`, `JPG`, `WEBP`, `GIF`, `BMP` via Pillow), **PDF** (`pypdf`), **DOCX** (`python-docx`), **DOC** (text extraction fallback), and **TXT**.
  - Mobile **Take Photo** shortcut (`accept="image/*" capture="environment"`).
- **Real File & Image Generation**
  - **PDF Generation** via **ReportLab** (`POST /api/generate/pdf`) with titles, headings, lists, Markdown tables, and page numbers.
  - **Word (`.docx`) Generation** via **python-docx** (`POST /api/generate/docx`) with styled headings, runs, bullets, and tables.
  - **AI Image Generation** via **Google Gemini API** (`POST /api/generate/image`, configurable via `GEMINI_IMAGE_MODEL`).
  - All downloads stream real binary files (`Blob` + `Content-Disposition: attachment`).
- **Rolling Usage Limit (20 Requests / 3 Hours)**
  - Enforced server-side and persisted in Supabase `usage_logs`.
  - Displays remaining requests and an automatic live reset countdown timer that refreshes when a slot unlocks.
- **Security**
  - AI keys (`GEMINI_API_KEY`, `GROQ_API_KEY`) and `SUPABASE_SERVICE_ROLE_KEY` are never exposed to the frontend.
  - Row Level Security (RLS) enabled on every Supabase table (`profiles`, `conversations`, `messages`, `usage_logs`, `generated_files`).
  - Users cannot self-upgrade `profiles.tier` or delete `usage_logs`.
  - `.env` files are git-ignored; `.env.example` templates are provided.

---

## Project Structure

```text
AI Agent/
├── backend/
│   ├── app/
│   │   ├── main.py                  # FastAPI app & CORS setup
│   │   ├── core/
│   │   │   ├── config.py            # Environment settings
│   │   │   ├── models_catalog.py    # Verified Gemini & Groq catalog + tier checks
│   │   │   └── security.py          # Supabase JWT verification
│   │   ├── db/
│   │   │   └── supabase_client.py   # Async PostgREST client respecting RLS
│   │   ├── services/
│   │   │   ├── ai_service.py        # Unified Gemini & Groq router
│   │   │   ├── chat_service.py      # Conversations & messages CRUD
│   │   │   ├── file_generator.py    # ReportLab PDF, python-docx, Gemini Image
│   │   │   ├── file_processor.py    # PDF, DOC, DOCX, TXT, Pillow image parsing
│   │   │   └── usage_service.py     # Rolling 3-hour quota (20 req/user)
│   │   └── api/
│   │       ├── deps.py              # Auth dependencies
│   │       └── routes/              # health, models, auth, chats, chat, files, usage, generate
│   ├── tests/
│   │   └── test_api.py              # Automated pytest suite
│   ├── requirements.txt
│   ├── pyproject.toml
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/              # Sidebar, TopBar, ChatInput, MessageList, AuthModal, etc.
│   │   ├── context/AuthContext.jsx  # Real Supabase Auth state
│   │   ├── hooks/                   # useUsageLimit, useSpeechInput
│   │   ├── services/                # supabase.js, api.js
│   │   ├── utils/                   # welcomeMessages, formatters, validators
│   │   ├── App.jsx
│   │   └── index.css
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── .env.example
└── supabase/
    └── migrations/
        └── 001_initial_schema.sql   # Full schema, triggers, RPC & RLS policies
```

---

## Setup Instructions

### 1. Create Supabase Project & Run Migration

1. Create a project at [https://supabase.com](https://supabase.com).
2. Go to **SQL Editor** → **New query**.
3. Copy and run the entire contents of [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql).
4. In **Project Settings → API**, copy:
   - `Project URL` (`SUPABASE_URL` / `VITE_SUPABASE_URL`)
   - `anon public` key (`SUPABASE_ANON_KEY` / `VITE_SUPABASE_ANON_KEY`)
   - `service_role` key (`SUPABASE_SERVICE_ROLE_KEY` — backend only!)
   - Optional: `JWT Secret` (`SUPABASE_JWT_SECRET` — backend only, enables fast local HS256 verification)

### 2. Get AI Provider API Keys

- **Google Gemini API Key:** [https://aistudio.google.com/apikey](https://aistudio.google.com/apikey)
- **Groq API Key:** [https://console.groq.com/keys](https://console.groq.com/keys)

### 3. Configure Environment Variables

Copy the example files and fill in your real credentials:

**Backend (`backend/.env`):**
```powershell
Copy-Item backend\.env.example backend\.env
```
Fill in:
- `GEMINI_API_KEY`
- `GEMINI_IMAGE_MODEL` (default: `gemini-3.1-flash-image`, or e.g. `imagen-3.0-generate-002` depending on your key's enabled models)
- `GROQ_API_KEY`
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_JWT_SECRET` *(optional)*

**Frontend (`frontend/.env`):**
```powershell
Copy-Item frontend\.env.example frontend\.env
```
Fill in:
- `VITE_API_BASE_URL=http://localhost:8000`
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

> Never put `GEMINI_API_KEY`, `GROQ_API_KEY`, or `SUPABASE_SERVICE_ROLE_KEY` in `frontend/.env`.

### 4. Install Dependencies

**Backend (Python 3.12 via `uv`):**
```powershell
cd backend
uv venv .venv --python 3.12
uv pip install -r requirements.txt --python .venv\Scripts\python.exe
```

**Frontend (Node.js):**
```powershell
cd frontend
npm.cmd install
```
*(Use `npm.cmd` on Windows PowerShell if script execution policy blocks `npm.ps1`.)*

---

## Running the Application

Open two terminals:

**Terminal 1 — FastAPI Backend (`http://localhost:8000`):**
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```
- API Docs: `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/api/health`

**Terminal 2 — React Vite Frontend (`http://localhost:5173`):**
```powershell
cd frontend
npm.cmd run dev
```

---

## Running Tests & Production Build

**Backend tests:**
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

**Frontend build check:**
```powershell
cd frontend
npm.cmd run build
```

---

## Verifying Live Model IDs

Once your `GEMINI_API_KEY` and `GROQ_API_KEY` are added to `backend/.env`, sign in and call:
```http
GET http://localhost:8000/api/models/verify
Authorization: Bearer <your_supabase_access_token>
```
This queries Google Gemini and Groq directly to confirm which models are active for your specific API keys.
