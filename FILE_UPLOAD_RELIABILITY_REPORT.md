# File Upload Reliability Report

## Prayer Text File Parser (`POST /api/admin/scriptures/parse-file`)

Implemented in [`src/app/api/admin/scriptures/parse-file/route.ts`](src/app/api/admin/scriptures/parse-file/route.ts) to support both `multipart/form-data` (`file` field) and JSON (`{ filename, content }`) uploads:

- **Authorization**: requires `scriptures.create` via `requireAdmin()`.
- **Allowed extensions**: `.txt`, `.md`, `.json` (UTF-8).
- **Size limit**: `2 MB` (`MAX_UPLOAD_BYTES = 2 * 1024 * 1024`); empty files rejected (`400`).
- **Filename sanitization**: strips path separators, Windows-reserved characters, control characters, and truncates to `120` chars.
- **Binary/executable defense**: inspects leading magic bytes (`hasExecutableSignature`) to reject PE/EXE (`MZ`), ELF (`0x7F ELF`), and ZIP/JAR (`PK\x03\x04`) payloads even if renamed to `.txt`.
- **Unicode & BOM handling**: strips UTF-8 BOM (`\uFEFF`), normalizes `\r\n` → `\n`, preserves Devanagari/Sanskrit Unicode intact.
- **Structured JSON parsing**: extracts `title`, `category`, `deity`, `originalLanguage`, `summary`, and `verses[]` (supporting both `camelCase` and `snake_case` field names such as `originalText`/`original_text`, `meaningEn`/`meaning_en`, etc.).
- **Plain text / Markdown parsing**: extracts optional leading `# Heading` as `title` and splits verse blocks on blank lines (`\n{2,}`).

## Audio Asset URL Linking (`src/app/api/admin/scriptures/[id]/audio/route.ts`)

- Enforces strict `https:` protocol, rejects embedded credentials (`!p.username && !p.password`), and requires an audio extension (`.mp3`, `.m4a`, `.wav`, `.ogg`, `.opus`, `.aac`).
- Validates `durationSeconds` (`0..86400`), parent scripture existence (`404`), and UUID format (`400`).
- Writes `scripture.audio_created` and `scripture.audio_deleted` audit logs.

## Bulk Import File Defenses (`src/lib/bulk/parsers.ts`)

- `10 MB` cap (`MAX_IMPORT_BYTES`) for CSV/JSON/XLSX bulk imports.
- UTF-8 BOM stripping and RFC 4180 quoted multi-line CSV preservation.
- XLSX parsing via `readXlsxBuffer()` includes zip-bomb and prototype-pollution defenses.

## Limitations

- Audio assets are validated external HTTPS URLs rather than binary uploads to object storage; direct server-side audio transcoding/storage is outside the current zero-cost architecture.
