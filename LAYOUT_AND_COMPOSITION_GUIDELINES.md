# Layout & Composition Guidelines — NityaDham

## 1. Anti-Card Rule (When to Use a Card vs. Open Section)
Every section defaults to **open typography + hairline dividers (`border-border-subtle`)** unless independent elevation genuinely improves comprehension:
- **Use a focal `.sanctuary-slab` (dark Temple Stone)** only once per screen for the primary astronomical/editorial anchor (e.g., Home Panchang plate, Panchang solar-lunar broadsheet, Auth sanctuary panel, Verse Card museum stage).
- **Use flush tonal surfaces (`bg-bg-surface/60 border-l-2`)** for secondary companion panels (Home Spotlight folio, My Nitya Sankalpa ledger, Puja mantra blocks).
- **Use hairline-divided rows (`divide-y divide-border-subtle`)** for lists, settings groups, library entries, Pancha-Anga timings, routines, and audit logs.
- **Never nest bordered rounded boxes inside other bordered rounded boxes.**

## 2. Grid & Spacing System
- **User Masthead & Canvas**: Sticky `72px` masthead (`max-w-[1440px]`), fluid editorial canvas (`max-w-[1380px]`, responsive `px-4 sm:px-8 lg:px-12`).
- **2-Column Editorial Patterns**:
  - Home Hero: `lg:grid-cols-12` (`7 / 5`, `items-center`).
  - Verse Card Atelier: `lg:grid-cols-12` (`5 / 7`, `items-start`).
  - My Nitya: `lg:grid-cols-12` (`7 / 5`, `items-start`).
  - Settings Sheet: `lg:grid-cols-12` (`4 / 8`, hairline rows).
  - Puja Detail: `lg:grid-cols-12` (`4` sticky Samagri / `8` continuous Vidhi).
  - Superadmin Overview: 4-column unified telemetry bar + `8 / 4` audit ledger & quick operations rail.

## 3. Navigation & Safe Clearances
- Desktop `xl+`: Calm icon-free horizontal nav in the sticky masthead with active bottom vermilion hairline (`h-[2px]`).
- Tablet/Mobile `< xl`: Slide-over Sanctuary Index drawer; `< lg` also includes a floating frosted-glass 5-item pill dock.
- Floating Companion Trigger: `bottom-24 lg:bottom-6 right-4 lg:right-6` (and `bottom-36 lg:bottom-24` when the Scripture Reader audio bar is mounted).
