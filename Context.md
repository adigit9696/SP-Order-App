# Sarita Pharmacy — Application Context (`Context.md`)

> **Primary Application:** Modern React + TypeScript + Vite Web Application (`src/`)  
> **Feature Parity Reference (v2):** [`sarita_order_latest updated.html`](file:///d:/Projects/SP%20-%20Order%20App/test%20files/sarita_order_latest%20updated.html)  
> **Legacy Reference:** [`sarita_order_app.html`](file:///d:/Projects/SP%20-%20Order%20App/sarita_order_app.html)  
> **UI Reference Assets:** [`sarita_pharmacy_order_app_ui`](file:///d:/Projects/SP%20-%20Order%20App/sarita_pharmacy_order_app_ui)  
> **Application Title:** Sarita Pharmacy — Order & Stock Management System  
> **Establishment Details:** 5/1/1 Madhokunj Katra, Prayagraj - 211002 · Est. 2024

---

## 1. Executive Summary

**Sarita Pharmacy Order App** is a client-side **React 18 + TypeScript + Vite + Tailwind CSS** pharmacy inventory replenishment, supplier coordination, and purchase-reconciliation application. Operating with zero server setup required, it persists operational data locally in `localStorage` and `sessionStorage`, reads/writes Marg ERP spreadsheets via `xlsx` (SheetJS), scans digital supplier bills offline via `pdfjs-dist`, reads handwritten printout photos via Google's **Gemini Vision API**, and synchronizes data live between two store PCs over WebRTC via **PeerJS**.

Its core workflow bridges daily **Marg ERP** exports (*Stock & Sales Analysis*, *Bill/Item Wise Purchase Statements*, and *Party & Product Wise Purchase* reports) with distributor assignment, Carry Forward tracking, A4 print/PDF generation, WhatsApp/Email dispatch, and real-time P2P syncing across terminals—preserving the store's **bilingual English + Hinglish** prompts.

---

## 2. Main Goals & Problems Solved

1. **Automated Stock-to-Order Conversion:** Parse Marg ERP Stock & Sales spreadsheets (`IN/OUT & CLOSING STATEMENT`), convert `strips:loose` (`X:Y`) notations accurately, alert on `ZERO` and `LOW` stock (`<N` days remaining), and build prioritized purchase orders (`I` / `M` / `R`).
2. **Pre-Seeded Supplier Intelligence & Purchase History Learning:** Out-of-the-box 136-distributor + medicine purchase history seed (`SEED_SUPPLIER_HISTORY` & `SEED_SUPPLIER_NAMES`) plus Marg *Party & Product Wise Purchase* `.xls`/`.xlsx` importer (`CASH` rows skipped, repeated page-header rows ignored) and permanent per-medicine manual overrides (`sarita_manual_supplier_override`) auto-tag medicines with their top supplier.
3. **Multi-Order-Per-Day History, Search, Diff & Backup:** Supports saving multiple numbered snapshots (`Order #1`, `Order #2`, …) per day (`sarita_orders` array-per-date with transparent legacy single-object migration), searching by medicine/date/Order #, comparing any two Order Numbers (`CompareOrdersModal`), archiving old orders to Excel before cleanup (`ArchiveOrdersModal`), and full 15-key JSON backup/restore (`BACKUP_KEYS`).
4. **Persistent Carry Forward & Frequency Analytics:** Tracks unreceived medicines continuously in `sarita_pending_since` (`{ since, ordQty }`), automatically prepends pending items on new/duplicated orders (`injectCarryForwardItems`), flags items exceeding the configurable stale threshold (default `15` days), logs total historical Not-Received occurrences in `sarita_not_received_log` (*Frequency Report* with Excel archive/reset & print), and keeps the 1-click **Carry Forward Not Received** button in Page 5 (`PurchaseTrackerPage`) that pins missing items directly to the top of Page 3.
5. **Offline Supplier Bill PDF Reconciliation (`pdfjs-dist`):** Extracts digital text lines locally (zero internet required) using Y-coordinate grouping, matches with Bigram Dice similarity (`>=90%` pre-checked for removal, `50–89%` manual confirm, `<50%` ignored), guards against strength/dosage mismatches (`MG`/`MCG`/`GM`/`ML`/`%`/`IU`/`MEQ`) via persistent clickable Red Dots (`billMismatch`), clears resolved Carry-Forward statuses, and offers a 2-minute **Undo Bill Scan**.
6. **Gemini Vision AI Photo Scan:** Reads single or batched photos of hand-marked paper printouts (struck-out skips and handwritten quantities), compresses client-side (`1600px` JPEG + 60px thumbnails), prevents duplicate scans (`simpleHash`), handles offline queuing (`online` auto-retry), retries HTTP 429 limits automatically (`10s / 20s / 40s`), plays a Web Audio chime + browser `Notification` when a multi-photo batch finishes, opens a review modal before mutating items, and offers a 2-minute **Undo Photo Scan**.
7. **Supplier-Specific Print & WhatsApp/Email Dispatch:** Filter/highlight a single supplier on Page 4 (`Sort by Supplier`), print a minimal 3-column sheet (`#`, `Medicine Name`, `Order Qty (Strips)`) via `Print Supplier PDF`, and open WhatsApp Web or `mailto:` with scoped summaries (`Sirf Is Supplier Ki Dawaiyan` vs `Poora Order`).
8. **Zero-Server 2-PC Live P2P Sync (`PeerJS`):** One Shop PC hosts with a 6-digit pairing code (`sarita-shop-XXXXXX`), and an Owner PC joins in real time—synchronizing live Order Sheet drafts, Order History (`orderNo` additive merge + explicit `hist-delete`), Activity Log, Carry Forward pending entries, and the Frequency Report.

---

## 3. Key Roles & Stakeholders

| Role | Primary Responsibilities | Key Modules / Screens Used |
| :--- | :--- | :--- |
| **Pharmacy Owner / Manager** | Secures access via SHA-256 lock (`sarita2024`); pairs **Owner PC (Join)** over PeerJS to inspect live orders; monitors **Today's Snapshot**, `15+` day stale carry-forwards, and **Frequency Report** repeat non-deliveries; runs Order Diffs, Archives, and full JSON Backups. | Topbar Network Modal, `SnapshotModal`, `CarryForwardModal`, `HistoryToolsModals`, `StockReportPage`. |
| **Order / Billing Staff** | Uploads Marg Stock Reports; toggles multi-tier sorts (`Group Selected`, `Carry Forward Top`, `Sort by Supplier`); assigns distributors per-row or in bulk; scans marked printouts with **Photo Scan** or delivered supplier bills with **Scan PDF Bill**; saves numbered `Order #N` snapshots; prints supplier-sorted PDFs or dispatches orders via WhatsApp/Email. | `FileUploadPage`, `StockReportPage`, `OrderSheetPage`, `OrderHistoryPanel`, `AddMedicinePanel`, `PdfPrintPage`, `FilterOrdersPage`. |
| **Receiving / Purchase Clerk** | Reconciles Marg *Bill/Item Wise Purchase Statements* against placed orders; manages `Received`, `Partial`, `Not Received`, `Review`, and `Extra Items`; triggers 1-click **Carry Forward Not Received** to move shortfalls to top of Order Sheet; imports multi-month Marg *Party & Product Wise Purchase* reports to refine distributor suggestions. | `PurchaseTrackerPage`, `ImportPurchaseHistoryModal`, `OrderSheetPage`. |

---

## 4. Technical Architecture & Source Map

- **Runtime & Packages:** React `18`, TypeScript `5`, Vite `5` (`@vitejs/plugin-legacy` + `terser`), Tailwind CSS `3` + `@tailwindcss/forms`, `lucide-react`, `xlsx` (`0.18.5`), `pdfjs-dist` (`legacy/build` lazy-loaded), `peerjs` (lazy-loaded), `vitest`.
- **Source Modules (`src/`):**
  - [`src/utils/polyfills.ts`](file:///d:/Projects/SP%20-%20Order%20App/src/utils/polyfills.ts) — Defensive runtime polyfills loaded at app entry for Windows 7 browsers (`Chrome/Edge ≤ 109`, `Firefox ESR ≤ 115`): `Promise.withResolvers`, `Object.hasOwn`, `Array/String.prototype.at`, `findLast`, `Map/WeakMap.prototype.getOrInsertComputed`, `URL.parse`, and `structuredClone`.
  - [`src/components/ErrorBoundary.tsx`](file:///d:/Projects/SP%20-%20Order%20App/src/components/ErrorBoundary.tsx) & [`index.html`](file:///d:/Projects/SP%20-%20Order%20App/index.html) — React ErrorBoundary + ES5 startup boot watchdog so no PC renders a silent blank/black screen.
  - [`src/types/pharmacy.ts`](file:///d:/Projects/SP%20-%20Order%20App/src/types/pharmacy.ts) — Typed interfaces (`OrderItem` with `carried`/`supplier`/`billMismatch`, `OrderHistoryRecord` with `orderNo`, `OrderHistoryMap`, `Supplier`, `PhotoLogEntry`, `AIPendingChange`, `BillMatchCandidate`, `NetStatus`, `OrderSortOptions`).
  - [`src/data/medicines.ts`](file:///d:/Projects/SP%20-%20Order%20App/src/data/medicines.ts) — 5,111-item `MEDICINE_DATABASE` readonly array (code-split inside lazy `OrderSheetPage`).
  - [`src/data/supplierSeed.ts`](file:///d:/Projects/SP%20-%20Order%20App/src/data/supplierSeed.ts) — Pre-loaded `SEED_SUPPLIER_HISTORY` and `SEED_SUPPLIER_NAMES` (136 distributors, lazy-loaded asynchronously after unlock).
  - [`src/data/printLogo.ts`](file:///d:/Projects/SP%20-%20Order%20App/src/data/printLogo.ts) & [`src/assets/sarita-logo.png`](file:///d:/Projects/SP%20-%20Order%20App/src/assets/sarita-logo.png) / [`public/sarita-logo.png`](file:///d:/Projects/SP%20-%20Order%20App/public/sarita-logo.png) — Circular Sarita Pharmacy emblem across Splash, Lock Card, Sidebar BrandMark, Favicon, and inline base64 `PRINT_LOGO_DATA_URL` for offline print/PDF exports.
  - [`src/utils/storage.ts`](file:///d:/Projects/SP%20-%20Order%20App/src/utils/storage.ts) — 15+ persistent keys (`BACKUP_KEYS`), pure-JS `pureSha256Hex` fallback when WebCrypto is unavailable, `getOrderHistory` legacy migration, `markPendingStatus(name, isPending, ordQty)` + `recordNotReceivedEvent`, single-write batched `applySupplierHistorySeedIfNeeded`, `repairDuplicateSupplierIds`, manual overrides, AI settings, and `createBackupPayload` / `applyBackupData`.
  - [`src/utils/margParsers.ts`](file:///d:/Projects/SP%20-%20Order%20App/src/utils/margParsers.ts) — Stock/Purchase CSV & Excel parsers, 4-tier `sortOrderItems` (`carryForwardTop > groupByChecked > sortBySupplier > alphabetical`), `injectCarryForwardItems`, `autoAssignSuppliersToItems`, `parsePartyProductPurchaseRows`, `applyCarryForwardItems`, and `extractFilterOrders`.
  - [`src/utils/billScanner.ts`](file:///d:/Projects/SP%20-%20Order%20App/src/utils/billScanner.ts) — Demand-loaded `pdfjs-dist/legacy/build/pdf.mjs` extraction (`pdf.worker.min.mjs?url`), `stringSimilarity` (Bigram Dice), `extractStrengthTokens`, `strengthsConflict`, and `matchPdfBillToOrder`.
  - [`src/utils/aiPhotoScanner.ts`](file:///d:/Projects/SP%20-%20Order%20App/src/utils/aiPhotoScanner.ts) — JPEG compression/thumbnailing (`resizeImageToBase64`), `simpleHash`, `callGeminiPhotoScan`, `buildAIChangesFromResults`, `playBatchCompleteSound`, and `notifyBatchComplete`.
  - [`src/utils/networkSync.ts`](file:///d:/Projects/SP%20-%20Order%20App/src/utils/networkSync.ts) — Lazy-loaded `NetworkSyncClient` PeerJS wrapper (`sarita-shop-XXXXXX`, `NET_SYNC_KEYS`, `hist-delete`, `activity-add`).
  - [`src/utils/excelExports.ts`](file:///d:/Projects/SP%20-%20Order%20App/src/utils/excelExports.ts) — `exportStockExcel`, `exportOrderExcel` (sort-aware), `exportPurchaseExcel`, `exportArchiveOrdersExcel`, `exportFreqLogExcel`.
  - [`src/utils/printEngine.ts`](file:///d:/Projects/SP%20-%20Order%20App/src/utils/printEngine.ts) — Full-width compact A4 printouts (`@page { margin: 8mm 8mm; size: A4; }`, `width: 194mm` / `100%` print, `SAFETY_MARGIN = 36`, inline logo crest) across `getOrderPrintHTML`, `getSupplierPrintHTML`, `getPurchasePrintHTML`, and `buildSimpleListPrintHTML`.
  - [`src/context/AppContext.tsx`](file:///d:/Projects/SP%20-%20Order%20App/src/context/AppContext.tsx) — Unified state orchestration with deferred idle supplier seeding, lazy PeerJS initialization, lazy Excel importer, batch/offline queues, and undo timers.
  - [`src/components/modals/`](file:///d:/Projects/SP%20-%20Order%20App/src/components/modals) — Lazy-loaded `NetworkModal.tsx`, `CarryForwardModal.tsx`, `SnapshotModal.tsx`, `SupplierModals.tsx`, `HistoryToolsModals.tsx`, `ScanModals.tsx`.
  - [`src/components/`](file:///d:/Projects/SP%20-%20Order%20App/src/components) & [`src/pages/`](file:///d:/Projects/SP%20-%20Order%20App/src/pages) — `ErrorBoundary.tsx`, `Topbar.tsx`, `Sidebar.tsx`, `OrderHistoryPanel.tsx`, `AddMedicinePanel.tsx`, `Overlays.tsx`, `SplashLockGate.tsx`, and code-split Pages 1–6.

---

## 5. Browser Storage Schema (`localStorage` & `sessionStorage`)

| Storage | Key | Format / Purpose |
| :--- | :--- | :--- |
| `sessionStorage` | `sarita_auth_ts` | Epoch timestamp of last unlock; valid for 8 hours. |
| `localStorage` | `sarita_order_autosave_draft` | Live Order Sheet draft (`{ savedAt, fileName, blankMode, items }`); synced via PeerJS. |
| `localStorage` | `sarita_orders` | Date-keyed (`DD/MM/YYYY`) array of numbered orders (`{ orderNo, items, savedAt, fileName, total, count }`); auto-migrates legacy single-object entries; synced via PeerJS. |
| `localStorage` | `sarita_order_counter` | Auto-incrementing integer sequence for `Order #N`. |
| `localStorage` | `sarita_activity_log` | Up to 100 `{ staffName, date, action, itemCount }` counter actions; synced via PeerJS. |
| `localStorage` | `sarita_staff_name` | Active staff operator name (default `'Staff'`). |
| `localStorage` | `sarita_pending_since` | `{ UPPER_NAME: { since, ordQty } }` active Carry-Forward tracker; synced via PeerJS. |
| `localStorage` | `sarita_stale_days_threshold` | Purchase Tracker `Xd+` alert threshold (default `'3'`). |
| `localStorage` | `sarita_cf_stale_days_threshold` | Carry-Forward panel stale threshold (default `'15'`). |
| `localStorage` | `sarita_not_received_log` | `{ UPPER_NAME: { count, lastDate } }` cumulative Frequency Report log; synced via PeerJS. |
| `localStorage` | `sarita_carry_forward_queue` | Page 5-to-Page 3 carry-forward bridge queue (`{ createdAt, items }`). |
| `localStorage` | `sarita_low_stock_threshold` | Stock Report low-stock threshold in days (default `'3'`). |
| `localStorage` | `sarita_suppliers` | Saved suppliers (`{ id, name, whatsapp, email }`). |
| `localStorage` | `sarita_supplier_id_counter` | Collision-free sequential ID generator (`sup_1`, `sup_2`, …). |
| `localStorage` | `sarita_supplier_purchase_history` | Medicine-to-distributor frequency map imported from Marg or seeded via `supplierSeed.ts`. |
| `localStorage` | `sarita_manual_supplier_override` | Permanent user-chosen supplier overrides per medicine name. |
| `localStorage` | `sarita_supplier_seed_v1_applied` | `'1'` flag preventing duplicate re-seeding after first run. |
| `localStorage` | `sarita_gemini_api_key` | Browser-only Google Gemini API key for AI Photo Scan. |
| `localStorage` | `sarita_gemini_model` | Gemini model ID (default `'gemini-3.6-flash'`). |
