# 12 — Legacy UI theme alignment

Status: verified_local; local only. Requested while completing Studio tasks 08–11. Do not push until the complete work is finished.

## Scope
Unify shared app controls and older Studio block editors, utility panels, dialogs, upload controls, wallet chrome and public utility dialogs with the Obsidian/Base Blue design system. Preserve saved profile theme choices, color swatches, token/chain logos and all existing utilities.

## Architecture
Define shared Chakra component themes for fields, menus, dialogs, focus states and choice controls; reuse CSS `--bt-*` tokens. Replace explicit legacy chrome colors in old editors/dialogs. Keep saved/custom profile variants and appearance previews independent from app chrome. Fix shared responsive controls rather than adding per-editor CSS overrides.

## Studio/UI Polish
Space Grotesk headings, DM Sans body, Space Mono addresses. Consistent 44px controls, 9–12px radii, visible focus, muted helper labels, flat groups and safe mobile widths. Remove old decorative gradients from editor actions; preserve actual user-selected profile backgrounds and swatches. Respect reduced motion.

## Required Tests
Representative old heading/link/PDF/payment/NFT/embed editors, appearance controls, upload/icon dialogs, assistant advanced settings and wallet menu at 1440px/390px and narrow widths. Verify controlled fields survive Undo/Redo, no overflow/console errors, all utilities remain reachable, and public light/custom profiles retain their choices. Run automated tests, type-check, production build and live route/API checks.

## Definition of Done
App chrome and legacy editor controls share the same tokens, typography, spacing, focus and interaction states. No feature or saved appearance option is removed. Verification evidence and any owner-wallet acceptance limits are recorded. No push/deploy during this task.

## Local implementation evidence
Shared Chakra themes now cover fields, menus, dialogs, popovers, switches, checkbox/radio controls, sliders and visible focus. Older editor labels, upload/icon controls and dialog surfaces use the same tokens; public rich text respects profile light/dark mode and inherited font. Controlled sliders/selects respond to history. The narrow wallet wrapper was corrected, and icon search renders bounded results while retaining the complete searchable icon set. All 19 legacy editors pass desktop/mobile regression coverage with zero console errors/overflow. Production build and all local route/API gates pass; no pushes.
