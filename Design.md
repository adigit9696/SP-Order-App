# Sarita Pharmacy — Design Context & UI System (`Design.md`)

> **Implementation:** Tailwind CSS + React (`src/index.css`, `tailwind.config.js`, `src/components/`, `src/pages/`)  
> **Design System:** Clinical Precision (guided by [`clinical_precision/DESIGN.md`](file:///d:/Projects/SP%20-%20Order%20App/sarita_pharmacy_order_app_ui/clinical_precision/DESIGN.md) and [`sarita_pharmacy_order_app_ui`](file:///d:/Projects/SP%20-%20Order%20App/sarita_pharmacy_order_app_ui))  
> **v2 Feature Reference:** [`sarita_order_latest updated.html`](file:///d:/Projects/SP%20-%20Order%20App/test%20files/sarita_order_latest%20updated.html)

---

## 1. Design Philosophy & Aesthetic Direction

All v2 capabilities—multi-order history, offline PDF bill scanning, AI photo scanning, supplier auto-tagging & dispatch, Carry Forward & Frequency analytics, and PeerJS 2-PC syncing—are seamlessly woven into the **Clinical Precision** design language without altering the core layout or introducing visual noise:

- **Calm Clinical Authority:** Cool-slate light canvas (`#F8FAFC`) paired with elevated `#FFFFFF` cards and `#E2E8F0` hairline borders.
- **Brand Anchor:** Deep clinical teal (`#0F766E`) with `#0D9488` hover states and soft `#F0FDFA` / `#CCFBF1` tints.
- **Typographic Pairing:** `Plus Jakarta Sans` for headings, tabs, buttons, and labels paired with `JetBrains Mono` (`tabular-nums`) for quantities, stock counts, Order numbers (`Order #N`), pairing codes (`000000`), and bill match percentages.
- **Non-Blocking Modal Replacement:** Native `alert()` / `confirm()` dialogs are replaced across all v2 flows (Retire Carry Forward, Delete `Order #N`, Reset Supplier History, Reset Frequency Data, Archive Cleanup, Backup Restore) by elevated Tailwind modals.

---

## 2. Color System & Semantic Tokens

| Semantic State | Foreground | Surface Tint | Border | Used For |
| :--- | :--- | :--- | :--- | :--- |
| **Brand Primary** | `#0F766E` | `#F0FDFA` / `#CCFBF1` | `#99F6E4` | Active nav, primary CTAs, sort toggle active pills, letterhead |
| **Critical / Not Received / Red Dot** | `#B91C1C` / `#E11D48` | `#FFF1F2` | `#FECDD3` | `ZERO` stock, `Important`, `Not Received · Xd+`, Carry Forward badge counter, bill strength conflict Red Dot (`billMismatch`), `Bahut Purana` stale row |
| **Warning / Partial / Retry** | `#B45309` / `#D97706` | `#FFFBEB` | `#FDE68A` | `LOW` stock, `Medium`, `Partial`, `50–89% Confirm karein`, offline/429 AI photo chips, 2-min Undo buttons |
| **Success / Synced / Match** | `#15803D` / `#059669` | `#ECFDF5` | `#A7F3D0` | `OK` stock, `Received`, PeerJS `Synced` topbar pill, `Match: 90%+`, WhatsApp dispatch CTA |
| **Supplier / Sort Highlight** | `#1D4ED8` | `#EFF6FF` | `#BFDBFE` | Clickable medicine row supplier pill, Page 4 active `Sort by Supplier` banner and matched rows |

---

## 3. New & Upgraded UI Surface Inventory

1. **Topbar Network Sync Pill (`Topbar.tsx` & `NetworkModal.tsx`):**
   - Live status pill in header (`Standalone` slate dot · `Connecting…` pulsing amber dot · `Synced` emerald dot · `Disconnected` rose dot).
   - Clicking opens the 2-column role selector (`Shop PC Host` 6-digit readout with copy vs `Owner PC Join` 6-digit numeric input) with live status strip and Reset action.
2. **Order Sheet Header, Scanned Photos Strip & Multi-Tier Toolbar (`OrderSheetPage.tsx`):**
   - Compact Clinical header actions: `Today's Snapshot`, `Carry Forward` (with `#B91C1C` live counter pill), split `Photo Scan | Settings` pill, conditional `Undo Photo Scan` / `Undo Bill Scan` buttons (`120s` TTL), and `Scan PDF Bill`.
   - Conditional `Scanned Photos (N)` horizontal strip showing 60px thumbnails and status tags (`Offline — retry hoga` with cancel button, `AI busy — Xs mein retry`, `Retry ho rahi hai…`, `Fail ho gayi`).
   - Second toolbar strip with toggleable pills (`Group Selected`, `Carry Forward Top`, `Sort by Supplier`) plus `Assign Supplier` and `Import Purchase History` buttons.
   - Row cells display `Not Received · Xd+` tags, clickable blue supplier chips (or `+ Supplier` trigger), and clickable `#DC2626` strength-mismatch Red Dots.
3. **Enhanced Order History & Archive Suite (`OrderHistoryPanel.tsx` & `HistoryToolsModals.tsx`):**
   - Search bar (`Medicine, date ya Order #`), date-grouped cards showing `Order #N` with `Load`, `Duplicate`, and `Delete`, 7-day volume sparkline across daily totals, and quick utility bar (`Compare Orders`, `Archive Old Orders`, `Backup All Data`, `Restore from Backup`).
   - Clean 3-band diff view (`+ Added`, `- Removed`, `~ Changed`) inside `CompareOrdersModal`.
4. **Carry Forward, Frequency Report & Today's Snapshot (`CarryForwardModal.tsx` & `SnapshotModal.tsx`):**
   - Segmented modal tabs (`Abhi Pending (N)` vs `Frequency Report`) with inline stale-day threshold input, live search, `Bahut Purana` row highlights, `Print / Export` HTML output, and two-step Excel-before-reset archiving.
   - `SnapshotModal` provides a 3-card daily summary (stale carry-forward count, Top 5 repeat Not-Received medicines, today's saved orders) with direct drill-down buttons.
5. **Page 4 Supplier Print, Dense A4 Pagination & Dispatch (`PdfPrintPage.tsx`, `printEngine.ts` & `SupplierModals.tsx`):**
   - `Sort by Supplier` blue banner with `Clear Sort`, minimal 3-column `Print Supplier PDF`, WhatsApp/Email contact manager modal, and scope-choice dialog (`Sirf Is Supplier Ki Dawaiyan` vs `Poora Order`).
   - Full-width compact A4 print layout (`@page { margin: 8mm 8mm; size: A4; }`, `width: 194mm` screen / `100%` print, `SAFETY_MARGIN = 36`, compact horizontal letterhead with circular logo crest and inline Order Date / Item / Strip totals, and `Supplier: <Name>` subtitle beneath medicine names) preserving **Sarita Pharmacy · 5/1/1 Madhokunj Katra, Prayagraj - 211002**.
6. **Splash, Lock & Low-Spec Win7 GPU Safety (`SplashLockGate.tsx`, `ErrorBoundary.tsx`, `BrandMark.tsx`, `index.html`):**
   - Circular **Sarita Pharmacy** store logo (`sarita-logo.png`) on a crisp `#0F766E` Splash screen (`900ms` / click-to-skip) transitioning cleanly to a light `#F8FAFC` Lock Screen card (no dark `#042F2E` full-screen blackout surface, zero `blur-2xl`, and zero `backdrop-blur-*` across overlays/modals so older Windows 7 Pentium GPUs render crisply without compositor blackouts).
   - Pure HTML `#preboot-screen` loading card and React `<ErrorBoundary>` recovery view on `#F8FAFC` guarantee readable feedback if any script error occurs.
7. **Continuous Keyboard Quantity Entry (`OrderSheetPage.tsx`):**
   - Pressing `Enter` on a focused row opens its `.qty-inp` buffered draft and highlights the input (`ring-2`); pressing `Enter` again commits the new quantity cleanly, flashes emerald confirmation, and immediately restores focus to the parent `<tr>` for uninterrupted `↑` / `↓` / `Space` keyboard navigation (`Escape` cancels).
