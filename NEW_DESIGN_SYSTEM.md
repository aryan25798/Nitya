# New Design System — NityaDham Dual-Portal Architecture

## 1. Visual Architecture Overview
One cohesive brand ecosystem (`NityaDham / नित्यधाम`) expressed through three purpose-tuned surfaces:
1. **User Portal — Day Mode ("Warm Sanctuary Parchment")**: Tactile ivory, parchment, sandalwood, muted antique gold, and vermilion inspired by printed sacred editions.
2. **User Portal — Evening Mode ("Temple Stone")**: Deep warm stone charcoal (`#161210` / `#201A16`), warm parchment ink (`#F3ECE0`), and restrained diya-brass illumination (`#D4A853` / `#E06B3A`).
3. **Superadmin Portal — `.admin-portal` ("Warm Obsidian & Antique Brass")**: Dedicated high-density operational shell (`#12100E`, `#1A1613`, `#221D19`, `#332B24`, `#F2EAE0`, `#D4A853`) with clean contrast and remapped utility tokens across all 14 admin routes.

All tokens live in [tailwind.config.ts](file:///e:/Industry%20Grade%20projects/Spritual/tailwind.config.ts) and [globals.css](file:///e:/Industry%20Grade%20projects/Spritual/src/app/globals.css).

## 2. Pigment Palette & Semantic Tokens

| Token / Role | User Day Mode | User Evening Mode | Superadmin `.admin-portal` |
|---|---|---|---|
| Canvas / Background (`--bg-page`) | `#FAF7F1` (Warm Ivory) | `#161210` (Temple Stone) | `#12100E` (Warm Obsidian) |
| Surface (`--bg-surface`) | `#F3EBDD` (Parchment) | `#201A16` (Stone Surface) | `#1A1613` (Obsidian Panel) |
| Elevated Surface (`--bg-elevated`) | `#FFFDF9` (Cotton) | `#29211C` (Raised Stone) | `#221D19` (Raised Panel) |
| Primary Ink (`--text-primary`) | `#211B17` (Deep Charcoal) | `#F3ECE0` (Warm Ivory Ink) | `#F2EAE0` (Warm Bone) |
| Primary Accent (`--accent-primary`) | `#C74732` (Vermilion / Kumkum) | `#E06B3A` (Diya Flame) | `#D4A853` (Antique Brass) |
| Secondary / Brass | `#C59A45` (Antique Gold) | `#D4A853` (Warm Brass) | `#D4A853` (Antique Brass) |
| Earth / Wood | `#8B6951` (Sandalwood) | `#B6997D` (Warm Sandalwood) | `#332B24` (Border Bronze) |
| Saffron / Maroon | `#D98A36` / `#7A2422` | `#E09B4B` / `#9E3A36` | — |

## 3. Typography System
- **Editorial Headings**: `Cormorant Garamond` / `Lora` (high-contrast literary serif).
- **UI & Controls**: `Plus Jakarta Sans` (crisp modern sans-serif with balanced numerals).
- **Devanagari & Sanskrit**: `Noto Serif Devanagari` / `Noto Sans Devanagari` (verified shaping, generous line height to prevent clipped matras).
- **Accessibility Scaling**: Varishtha (`A+`) Senior Mode via `document.documentElement.setAttribute('data-mode', 'senior')`.

## 4. Shared Primitives & Surface Patterns
- [BrandMark.tsx](file:///e:/Industry%20Grade%20projects/Spritual/src/components/ui/BrandMark.tsx): Typographic wordmark with `variant="user" | "admin"` and `compact` collapsed-rail mode.
- [BrandLogos.tsx](file:///e:/Industry%20Grade%20projects/Spritual/src/components/ui/BrandLogos.tsx): `GoogleBrandMark` (official 4-color SVG for Google OAuth) and `ProviderBadge` (honest typographic badge for AI providers).
- [Primitives.tsx](file:///e:/Industry%20Grade%20projects/Spritual/src/components/ui/Primitives.tsx): `PageHeader`, `StatusBadge`, `EmptyState`, and `LoadingSkeleton`.
- Utility classes in [globals.css](file:///e:/Industry%20Grade%20projects/Spritual/src/app/globals.css): `.manuscript-frame`, `.sanctuary-hairline`, `.sanctuary-enter`, and `prefers-reduced-motion` guardrails.
