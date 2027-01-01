# Multilingual UI Test Report

## 1. Automated Browser Tests (`tests/e2e/multilingual.spec.ts`)

| Test Scenario | Languages Tested | Result |
| --- | --- | --- |
| Public `/login` language switching & Devanagari/Roman headings | `hi`, `hinglish`, `sa`, `en` | **PASS** (510ms) |
| Zero horizontal overflow in Sanskrit (longest Devanagari strings) | `sa` at `320px`, `390px`, `768px`, `1440px` | **PASS** (0 overflows) |
| Authenticated preference persistence across reload | `hi` → `reload()` → `html[data-lang="hi"]` | **PASS** |
| Library multilingual search with Devanagari query (`हनुमान चालीसा खोजें`) | `hi` | **PASS** |
| Reader honest missing-translation banner (no silent English fallback) | `sa` | **PASS** |
| Global Companion in Hindi mode (`आज का पंचांग क्या है?`, zero MCP JSON) | `hi` | **PASS** |
| Superadmin preserved login (`admin` / `admin@123`) & Translation Coverage UI | `en` (UI badges `EN`, `HI`, `HGL`, `SA`) | **PASS** (617ms) |

## 2. Full 11-Viewport Responsiveness & Accessibility Regression

- `tests/e2e/audit-responsive-a11y.spec.ts` (**5/5 PASS**):
  - User Platform + Public Auth across 11 viewports (`320`–`2560px`): **0 overflows**.
  - Superadmin Portal across 11 viewports (`320`–`2560px`): **0 overflows**.
  - WCAG 2.2 AA automated DOM audit (landmarks, headings, labels, accessible names, alt text): **PASS**.
  - Core Web Vitals (`/` local prod build): `ttfbMs: 23`, `domInteractiveMs: 68`, `loadMs: 142`, `fcpMs: 160`, `transferBytes: 11755`.

## 3. Typography & Script Rendering Notes

- Added `Noto_Sans_Devanagari` webfont (`--font-noto-sans-devanagari`) via `next/font/google` for crisp Hindi/Sanskrit UI rendering alongside `Noto_Serif_Devanagari` and `Tiro_Devanagari_Hindi` for scripture reading.
- Applied generous line-height (`1.65` body, `1.38` headings) for `html[data-lang='hi']` and `html[data-lang='sa']` to prevent matra clipping.
