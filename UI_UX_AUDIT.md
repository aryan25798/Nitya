# UI/UX Engineering Audit — Digital Pooja Ghar (NityaDham)

## 1. Problems Identified Before Final Composition Refactor
1. **Excessive Card Wrapping**: Repeated `rounded-2xl` bordered white containers wrapped individual prayers, settings groups, Puja steps, Sankalpa vows, AI transcripts, and prahar status chips — flattening hierarchy and creating a generic SaaS appearance.
2. **Home Band 1 Alignment**: Asymmetric hero alignment (`items-end`) left awkward vertical whitespace above the sculptural Panchang slab.
3. **Panchang Navigation**: Lacked an interactive multi-day browsing strip; calculation notes added unnecessary visual weight to the footer.
4. **Admin Module Consistency**: Secondary Superadmin modules (`users`, `audit`, `scriptures`) still used default rounded dark slate headers/inputs rather than **The Brass Ledger** serif/underline editorial language.

## 2. Structural Resolutions Applied
- **Card Elimination**: Removed boxed containers from `PraharHomeStrip`, Home Spotlight folio, `My Nitya` routines & Sankalpa ledger, `Settings` (5 cards → numbered 2-column hairline sheet), `Puja Detail` (sticky Samagri + continuous numbered Vidhi), and `AI Companion` (open-prose transcript with left brass border).
- **Panchang Broadsheet**: Added an interactive **7-Day Lunar Week Strip** + expandable `<details>` calculation-provenance disclosure + `pb-16` bottom clearance so the floating Companion trigger never crowds timings.
- **Global Companion Polish**: Restyled the floating trigger as a compact **Temple Stone & Antique Brass pill** (`bg-[#1b1612] border-[#d4a853]/45`) with clean `bottom-24 lg:bottom-6` clearance.
- **Superadmin Ledger Parity**: Elevated `scriptures`, `users`, and `audit` pages with `Cormorant Garamond` headings, brass eyebrows, and underline editorial search inputs while keeping all `md:hidden` mobile cards.
