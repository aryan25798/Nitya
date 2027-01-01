# India DPDP Act, 2023 — Vendor DPA & Legal Readiness Checklist

> **Important:** Technical controls (Privacy Notice, Terms, registration consent, self-service JSON export `GET /api/auth/export`, and self-service account erasure `DELETE /api/auth/account`) are implemented in code. Final legal compliance requires sign-off by qualified privacy counsel.

## 1. Grievance Officer Designation (Required)
Set these public environment variables in your production host:
- `NEXT_PUBLIC_GRIEVANCE_OFFICER_NAME="<Full Name>"`
- `NEXT_PUBLIC_GRIEVANCE_OFFICER_EMAIL="<privacy@yourdomain.com>"`

## 2. Sub-Processor Data Processing Agreements (DPAs)
| Vendor | Purpose | Cross-Border Note | Action |
|---|---|---|---|
| **Supabase Inc.** | Managed PostgreSQL (`ap-south-1` Mumbai) | Primary DB hosted in India | Review & countersign Supabase DPA from dashboard → Organization Legal |
| **OpenAI, L.L.C.** | Optional AI Companion inference | US processing via API | Enable zero-data-retention / confirm API data is not used for training; execute OpenAI DPA |
| **Google LLC (Gemini API)** | Optional AI Companion inference | Global/US processing via API | Use paid tier billing (no prompt logging for model training) & accept Google Cloud Data Processing Addendum |
| **Upstash / Hosting Provider** | Optional distributed Redis rate limiter & HTTPS hosting | Edge routing | Execute provider DPA & verify TLS 1.3 |

## 3. Operational Retention Schedule (Recommended)
- `user_sessions` / `admin_sessions`: Purge expired/revoked rows older than 30 days.
- `ai_conversations` / `ai_messages`: Configure retention window per Privacy Notice (e.g., 180 days rolling or until user deletion).
- `audit_logs`: Retain minimum 1–3 years (immutable, minimal PII).
- Encrypted `.ndbak.enc` backups: 30-day rolling retention in GitHub Artifacts or encrypted S3/GCS bucket.
