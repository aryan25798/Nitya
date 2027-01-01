# Global AI Spiritual Companion

## 1. Unified Architecture

Instead of rendering separate chatbot implementations on individual pages, NityaDham now uses a **single global companion instance** mounted once inside the authenticated shell (`src/components/user/UserShell.tsx`).

### Components
- **`src/components/user/CompanionContext.tsx`**
  - Single React context holding `isOpen`, `messages`, `conversationId`, `conversations`, `loading`, `draft`, `pageContext`, and `hasBottomAudioPlayer`.
  - Streams responses from `POST /api/ai/chat` with `stream: true`, parsing only `{ type: 'text', delta }` and `{ type: 'meta', conversationId, references }`.
  - Preserves conversation state when navigating across pages within the authenticated app.
  - Exposes `useCompanionPageContext(ctx)` for pages to report minimal, relevant context.
- **`src/components/user/GlobalCompanion.tsx`**
  - Floating sanctuary trigger button (`Ask Companion`) rendered in the bottom-right corner on all authenticated pages (hidden on the full-page `/companion` route to avoid duplication).
  - Automatically shifts upward (`bottom-36 lg:bottom-24`) when `hasBottomAudioPlayer` is active (e.g., inside Scripture Reader) so it never covers audio controls or mobile bottom navigation.
  - Keyboard-safe responsive slide-over drawer (`w-full sm:w-[440px] max-w-[100vw] h-[100dvh]`) with:
    - Subtle active-page context label (`Context: Hanuman Chalisa • Verse 1`).
    - Context-aware starter suggestions.
    - Safe Markdown rendering and clickable `ReferenceChip` cards.
    - Conversation history panel, New Chat, full-page link (`/companion`), Stop button, and `Escape` key closing.
- **`src/app/(user)/companion/page.tsx`**
  - Reuses `useCompanion()` directly in a full-page layout — zero duplicate fetch logic, zero duplicate state, and zero raw MCP JSON rendering.

## 2. Context Awareness Across All Pages

Every authenticated page reports only the minimum context needed:

| Route | Reported Context |
| --- | --- |
| `/` (Home) | `page: 'home'` |
| `/library` | `page: 'library'` |
| `/reader/[slug]` | `page: 'reader'`, `scriptureSlug`, `scriptureTitle`, `verseNumber` (plus `setHasBottomAudioPlayer(true)`) |
| `/japamala` | `page: 'japamala'`, `mantra`, `beadCount`, `completedMalas` |
| `/panchang` | `page: 'panchang'`, `panchangDate`, `panchangCity`, `tithi`, `nakshatra` |
| `/festivals` | `page: 'festivals'` |
| `/puja/[slug]` | `page: 'puja'`, `pujaSlug`, `pujaTitle` |
| `/nitya` | `page: 'nitya'` |
| `/cards` | `page: 'cards'` |
| `/settings` | `page: 'settings'` |
| `/companion` | `page: 'companion'` |

On `/reader/[slug]`, clicking **Explain** on a verse opens the single Global Companion drawer with that exact verse prefilled instead of rendering a separate inline drawer.

## 3. Security & Privacy Boundaries

- The floating companion is mounted strictly inside `src/app/(user)/layout.tsx`, which redirects unauthenticated users to `/login`.
- Every message is sent to `POST /api/ai/chat`, which independently enforces authentication and user-scoped conversation ownership on the backend.
- Conversation history is strictly isolated per authenticated `user_id`.
