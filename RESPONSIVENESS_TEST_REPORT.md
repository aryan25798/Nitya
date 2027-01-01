# Responsiveness Test Report

## 1. Tested Viewports

All automated responsiveness tests were executed in **Playwright Chromium** against the production Next.js build (`next start`) backed by an isolated PGlite database across all **11 required viewport widths**:

| Device Category | Width |
| --- | ---: |
| Small mobile | `320px` |
| Mobile | `360px` |
| Mobile | `375px` |
| Mobile | `390px` |
| Large mobile | `430px` |
| Tablet portrait | `768px` |
| Tablet landscape | `1024px` |
| Laptop | `1280px` |
| Desktop | `1440px` |
| Large desktop | `1920px` |
| Ultra-wide | `2560px` |

Horizontal overflow threshold: `document.documentElement.scrollWidth <= window.innerWidth + 1`.

## 2. Actual Execution Results

| Suite | Routes Checked | Result | Overflows |
| --- | --- | --- | ---: |
| Public Auth Pages (`auth-global-companion.spec.ts`) | `/login`, `/register`, `/privacy` across all 11 viewports | **PASS** (1.6s) | 0 |
| User Platform + Public Auth (`audit-responsive-a11y.spec.ts`) | `/login`, `/register`, `/reset-password` (all 11); `/`, `/library`, `/reader/hanuman-chalisa`, `/nitya`, `/japamala`, `/panchang`, `/festivals`, `/puja`, `/companion`, `/cards`, `/settings`, `/privacy`, `/terms` (320, 390, 768, 1440) + core matrix on all 11 | **PASS** (21.1s) | 0 |
| Global Companion on Reader (`auth-global-companion.spec.ts`) | `/`, `/library`, `/reader/hanuman-chalisa`, `/japamala`, `/panchang`, `/settings` across all 11 viewports after opening & closing Global Companion drawer | **PASS** (9.5s) | 0 |
| Superadmin Portal (`audit-responsive-a11y.spec.ts`) | `/superadmin`, `/superadmin/scriptures`, `/superadmin/bulk`, `/superadmin/users`, `/superadmin/ai/conversations`, `/superadmin/security`, `/superadmin/audit` (all 11 on core routes) | **PASS** (13.0s) | 0 |
| Preserved Superadmin Login (`auth-global-companion.spec.ts`) | `/superadmin` at `320px`, `768px`, `1280px`, `1920px` | **PASS** (1.2s) | 0 |
| Quick Smoke (`ecosystem.spec.ts`) | `/` at `320px` and `1440px` | **PASS** (0.97s) | 0 |

## 3. Notable Responsive Engineering Decisions

- **Global Companion Drawer**: Uses `w-full sm:w-[440px] max-w-[100vw] h-[100dvh]` with a fixed flex header, scrollable transcript, and shrink-0 keyboard-safe input bar.
- **Audio-Player Offset**: Floating `Ask Companion` button shifts from `bottom-20 lg:bottom-6` to `bottom-36 lg:bottom-24` whenever `hasBottomAudioPlayer` is active on `/reader/[slug]`.
- **Header Breakpoint**: Full horizontal nav switches cleanly to a slide-over drawer below `xl` (`1280px`) so intermediate tablet/laptop widths never wrap or overflow.
