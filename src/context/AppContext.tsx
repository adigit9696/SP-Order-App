import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  ActivityLogEntry,
  AIPendingChange,
  BillMatchCandidate,
  CarryForwardItem,
  CarryForwardQueue,
  ExtraPurchaseItem,
  NetStatus,
  NotReceivedLogEntry,
  OrderDraft,
  OrderHistoryMap,
  OrderHistoryRecord,
  OrderItem,
  OrderSortOptions,
  PageNumber,
  PhotoLogEntry,
  Priority,
  PriorityFilter,
  PurchaseFilterKey,
  PurchaseItem,
  PurchaseRow,
  StockRecord,
  Supplier,
} from '../types/pharmacy';
import {
  AI_BATCH_STAGGER_MS,
  AI_QUOTA_MAX_RETRIES,
  AI_QUOTA_RETRY_DELAYS,
  buildAIChangesFromResults,
  callGeminiPhotoScan,
  GeminiScanError,
  isLikelyUnsupportedImageFormat,
  notifyBatchComplete,
  resizeImageToBase64,
  simpleHash,
} from '../utils/aiPhotoScanner';
import {
  extractPdfLines,
  matchPdfBillToOrder,
} from '../utils/billScanner';
import {
  applyCarryForwardItems,
  autoAssignSuppliersToItems,
  buildOrderItemsFromStock,
  buildPurchaseComparison,
  computeDefaultOrderQty,
  getTodayDateKey,
  normalizeItemName,
  parsePartyProductPurchaseRows,
  parseQty,
  sortOrderItems,
} from '../utils/margParsers';
import type { NetRole, NetworkSyncClient } from '../utils/networkSync';
import {
  appendActivityLog,
  applyBackupData,
  applySupplierHistorySeedIfNeeded,
  clearAutoSavedDraftStorage,
  clearCarryForwardQueue,
  clearSessionAuth,
  createBackupPayload,
  findHistRecordByOrderNo,
  getActivityLog,
  getAIKey,
  getAIModel,
  getAutoSavedDraft,
  getCarryForwardQueue,
  getCFStaleThresholdDays,
  getLowStockThreshold,
  getNextOrderNumber,
  getNextSupplierId,
  getNotReceivedLog,
  getOrderHistory,
  getPendingMap,
  getStaffName,
  getSupplierHistory,
  getSuppliers,
  isSessionAuthenticated,
  markPendingStatus,
  pendingDaysFor,
  recordManualSupplierOverride,
  repairDuplicateSupplierIds,
  retirePendingEntriesBulk,
  saveAISettings,
  saveAutoSavedDraft,
  saveCarryForwardQueue,
  saveNotReceivedLog,
  saveOrderHistory,
  saveSupplierHistory,
  saveSuppliers,
  setCFStaleThresholdDaysStorage,
  setLowStockThresholdStorage,
  setStaffNameStorage,
  STORAGE_KEYS,
} from '../utils/storage';

interface LiveCache {
  data: StockRecord[];
  items: OrderItem[];
  fileName: string;
  blankMode: boolean;
}

export interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
}

export interface DuplicatePhotoPrompt {
  label: string;
  base64: string;
  mimeType: 'image/jpeg';
  thumb: string;
  hash: string;
}

export interface RestorePendingState {
  count: number;
  whenTxt: string;
  data: Record<string, string>;
}

interface AILastSnapshotEntry {
  idx: number;
  name: string;
  prevChecked: boolean;
  prevOrderQty: number;
}

interface OfflinePhotoEntry {
  base64: string;
  mimeType: 'image/jpeg';
  logEntry: PhotoLogEntry;
}

interface AppContextValue {
  // Auth & Splash
  splashVisible: boolean;
  skipSplash: () => void;
  isUnlocked: boolean;
  unlockApp: () => void;
  lockApp: () => void;

  // Navigation
  currentPage: PageNumber;
  goPage: (n: PageNumber) => void;
  completedPages: Set<PageNumber>;
  mobileNavOpen: boolean;
  setMobileNavOpen: React.Dispatch<React.SetStateAction<boolean>>;

  // Core data & Order Sheet
  data: StockRecord[];
  items: OrderItem[];
  fileName: string;
  orderMeta: string;
  setOrderMeta: (msg: string) => void;
  blankMode: boolean;
  pf: PriorityFilter;
  setPf: (p: PriorityFilter) => void;
  orderSearch: string;
  setOrderSearch: (q: string) => void;

  // Order Sheet Multi-Tier Sort Toggles
  groupByChecked: boolean;
  carryForwardTop: boolean;
  sortBySupplier: boolean;
  toggleGroupByChecked: () => void;
  toggleCarryForwardTop: () => void;
  toggleSortBySupplier: () => void;

  // Stock page state
  lowStockThreshold: number;
  setLowStockThreshold: (days: number) => void;
  stockSearch: string;
  setStockSearch: (q: string) => void;
  lowStockOnly: boolean;
  setLowStockOnly: React.Dispatch<React.SetStateAction<boolean>>;

  // Order Sheet Actions
  loadStockData: (parsed: StockRecord[], fname: string) => void;
  loadImportedOrder: (
    importedItems: OrderItem[],
    fname: string,
    sourceType: string
  ) => void;
  startBlankOrder: () => void;
  updateOrderItemCheck: (idx: number, checked: boolean) => void;
  updateOrderItemQty: (idx: number, qty: number) => void;
  updateOrderItemPri: (idx: number, pri: Priority) => void;
  updateOrderItemNotes: (idx: number, notes: string) => void;
  deleteOrderItem: (idx: number) => void;
  setAllOrderChecked: (checked: boolean) => void;
  resetOrderQuantities: () => void;
  addManualMedicine: (name: string, qty: number, pri: Priority) => void;
  clearBillMismatch: (idx: number) => void;

  // AutoSave
  pendingDraft: OrderDraft | null;
  resumeDraft: () => void;
  discardDraft: () => void;
  autoSaveBadge: { visible: boolean; saving: boolean; text: string };

  // Order History, Compare, Archive, Backup & Activity
  staffName: string;
  setStaffName: (name: string) => void;
  historyMap: OrderHistoryMap;
  activityLog: ActivityLogEntry[];
  histSearch: string;
  setHistSearch: (q: string) => void;
  histViewingDate: string | null;
  histViewingOrderNo: number | null;
  saveOrderToHistory: () => void;
  loadHistoryOrder: (orderNo: number) => void;
  duplicateHistoryOrder: (orderNo: number) => void;
  clearHistoryView: () => void;
  deleteHistoryOrder: (orderNo: number) => void;
  compareModalOpen: boolean;
  openCompareModal: () => void;
  closeCompareModal: () => void;
  archiveModalOpen: boolean;
  openArchiveModal: () => void;
  closeArchiveModal: () => void;
  deleteArchivedOrders: (
    matches: Array<{ dateKey: string; rec: OrderHistoryRecord }>
  ) => void;
  backupAllDataFile: () => void;
  restorePendingData: RestorePendingState | null;
  stageRestoreBackupFile: (file: File) => void;
  confirmRestoreBackup: () => void;
  cancelRestoreBackup: () => void;

  // Purchase Tracker
  purItems: PurchaseItem[];
  purRows: PurchaseRow[];
  purExtra: ExtraPurchaseItem[];
  purFilter: PurchaseFilterKey;
  setPurFilter: (key: PurchaseFilterKey) => void;
  purSearch: string;
  setPurSearch: (q: string) => void;
  purGroupByBill: boolean;
  setPurGroupByBill: (v: boolean) => void;
  loadPurchaseData: (parsedItems: PurchaseItem[]) => void;
  changePurchaseStatus: (
    idx: number,
    newStatus: 'received' | 'partial' | 'pending' | 'review'
  ) => void;
  resetPurchaseTracker: () => void;
  carryForwardNotReceived: () => void;
  carryForwardQueue: CarryForwardQueue | null;
  applySavedCarryForwardQueue: () => void;
  dismissCarryForwardQueue: () => void;

  // Persistent Carry Forward, Frequency Report & Today's Snapshot
  pendingVersion: number;
  pendingCount: number;
  cfStaleThresholdDays: number;
  setCFStaleThresholdDays: (days: number) => void;
  cfModalOpen: boolean;
  cfModalTab: 'pending' | 'report';
  setCfModalTab: (tab: 'pending' | 'report') => void;
  openCarryForwardModal: (tab?: 'pending' | 'report') => void;
  closeCarryForwardModal: () => void;
  deleteCarryForwardEntry: (key: string) => void;
  deleteCarryForwardEntriesBulk: (keys: string[]) => number;
  resetFrequencyLog: (mode: 'all' | 'older', cutoffStr?: string) => number;
  snapshotModalOpen: boolean;
  openSnapshotModal: () => void;
  closeSnapshotModal: () => void;
  jumpToHistoryTrigger: number;
  jumpToHistoryPanel: () => void;
  jumpToOrderTableTrigger: number;
  jumpToOrderTable: () => void;

  // Suppliers, Per-Row Picker, Purchase History Import & Page 4 Dispatch
  suppliers: Supplier[];
  supplierNamesMap: Record<string, string>;
  refreshSuppliers: () => void;
  addSupplier: (name: string, whatsapp: string, email: string) => Supplier | null;
  deleteSupplier: (id: string) => void;
  rowSupplierTargetIdx: number | null;
  openRowSupplierModal: (idx: number) => void;
  closeRowSupplierModal: () => void;
  assignSupplierToRow: (supplierId: string) => void;
  assignSupplierByNameToRow: (name: string) => void;
  clearSupplierFromRow: () => void;
  assignSupplierModalOpen: boolean;
  openAssignSupplierModal: () => void;
  closeAssignSupplierModal: () => void;
  assignSupplierToChecked: (supplierId: string) => void;
  clearSupplierFromChecked: () => void;
  importPurchaseHistoryModalOpen: boolean;
  openImportPurchaseHistoryModal: () => void;
  closeImportPurchaseHistoryModal: () => void;
  importSupplierPurchaseFiles: (files: File[]) => Promise<{
    totalRows: number;
    skippedCash: number;
    filesDone: number;
    filesFailed: number;
    summaryText: string;
  }>;
  resetSupplierHistoryData: () => void;
  pdfSortSupplierId: string | null;
  pdfSupplierSortModal: { open: boolean; mode: 'sort' | 'print' };
  openPdfSupplierSortModal: (mode: 'sort' | 'print') => void;
  closePdfSupplierSortModal: () => void;
  choosePdfSupplierSort: (id: string) => string; // returns selected mode 'sort' | 'print'
  clearPdfSupplierSort: () => void;
  sendModalMode: 'whatsapp' | 'email' | null;
  openSendModal: (mode: 'whatsapp' | 'email') => void;
  closeSendModal: () => void;
  pendingSendSupplierId: string | null;
  selectSendSupplier: (id: string) => void;
  doSendWithScope: (scope: 'supplier' | 'full') => void;
  cancelSendScope: () => void;

  // Offline Scan PDF Bill
  billLoading: boolean;
  billReviewOpen: boolean;
  billCandidates: BillMatchCandidate[];
  billRedDotCount: number;
  scanBillFile: (file: File) => void;
  toggleBillCandidateAccept: (idx: number, accept: boolean) => void;
  applyBillScanRemovals: () => void;
  closeBillReviewModal: () => void;
  canUndoBillScan: boolean;
  undoBillScanRemoval: () => void;

  // AI Photo Scan (Gemini API)
  aiSettingsOpen: boolean;
  openAISettingsModal: () => void;
  closeAISettingsModal: () => void;
  aiKeyValue: string;
  aiModelValue: string;
  saveAIConfig: (key: string, model: string) => boolean;
  aiLoading: boolean;
  aiPhotoLog: PhotoLogEntry[];
  aiDuplicatePrompt: DuplicatePhotoPrompt | null;
  confirmDuplicatePhoto: () => void;
  cancelDuplicatePhoto: () => void;
  aiReviewOpen: boolean;
  aiPendingChanges: AIPendingChange[];
  updateAIReviewQty: (idx: number, qty: number) => void;
  updateAIReviewAccept: (idx: number, accept: boolean) => void;
  applyAIChanges: () => void;
  closeAIReviewModal: () => void;
  canUndoAIScan: boolean;
  undoLastAIApply: () => void;
  handleAIPhotoFiles: (files: File[]) => void;
  cancelOfflineQueuedPhoto: (hash: string) => void;

  // P2P Network Sync (PeerJS)
  netStatus: NetStatus;
  netRole: NetRole;
  netHostCode: string;
  netHostHint: string;
  networkModalOpen: boolean;
  openNetworkModal: () => void;
  closeNetworkModal: () => void;
  netStartHost: () => void;
  netStartJoin: (code: string) => void;
  netDisconnect: () => void;

  // Modals & Toasts
  newOrderModalOpen: boolean;
  openNewOrderModal: () => void;
  closeNewOrderModal: () => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  confirmDialog: ConfirmDialogState | null;
  setConfirmDialog: React.Dispatch<
    React.SetStateAction<ConfirmDialogState | null>
  >;
}

const AppContext = createContext<AppContextValue | null>(null);

function computeOrderSignature(items: OrderItem[]): string {
  return items
    .filter((i) => i.checked && i.orderQty > 0)
    .map((i) => `${normalizeItemName(i.name)}:${i.orderQty}`)
    .join('|');
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  // Splash & Auth
  const [splashVisible, setSplashVisible] = useState(true);
  const [isUnlocked, setIsUnlocked] = useState(() => isSessionAuthenticated());

  useEffect(() => {
    const t = window.setTimeout(() => {
      setSplashVisible(false);
    }, 900);
    return () => window.clearTimeout(t);
  }, []);

  const skipSplash = useCallback(() => {
    setSplashVisible(false);
  }, []);

  const unlockApp = useCallback(() => {
    setIsUnlocked(true);
  }, []);

  const lockApp = useCallback(() => {
    clearSessionAuth();
    setIsUnlocked(false);
  }, []);

  // Navigation
  const [currentPage, setCurrentPage] = useState<PageNumber>(1);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Core State
  const [data, setData] = useState<StockRecord[]>([]);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [fileName, setFileName] = useState('');
  const [orderMeta, setOrderMeta] = useState(
    'Edit quantities and priorities, then generate PDF'
  );
  const [blankMode, setBlankMode] = useState(false);
  const [forceRebuild, setForceRebuild] = useState(false);
  const [pf, setPf] = useState<PriorityFilter>('all');
  const [orderSearch, setOrderSearch] = useState('');

  // Order Sheet Multi-Tier Sort Toggles
  const [groupByChecked, setGroupByChecked] = useState(false);
  const [carryForwardTop, setCarryForwardTop] = useState(false);
  const [sortBySupplier, setSortBySupplier] = useState(false);

  // Stock Report state
  const [lowStockThreshold, setLowStockThresholdState] = useState<number>(() =>
    getLowStockThreshold()
  );
  const [stockSearch, setStockSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  // AutoSave
  const [pendingDraft, setPendingDraft] = useState<OrderDraft | null>(() =>
    getAutoSavedDraft()
  );
  const [autoSaveBadge, setAutoSaveBadge] = useState({
    visible: false,
    saving: false,
    text: 'Saved',
  });
  const autoSaveTimerRef = useRef<number | null>(null);
  const autoSaveHideTimerRef = useRef<number | null>(null);

  // Order History, Archive, Compare, Backup & Activity Log
  const [staffName, setStaffNameState] = useState<string>(() => getStaffName());
  const [historyMap, setHistoryMap] = useState<OrderHistoryMap>(() =>
    getOrderHistory()
  );
  const [activityLog, setActivityLog] = useState<ActivityLogEntry[]>(() =>
    getActivityLog()
  );
  const [histSearch, setHistSearch] = useState('');
  const [histViewingDate, setHistViewingDate] = useState<string | null>(null);
  const [histViewingOrderNo, setHistViewingOrderNo] = useState<number | null>(
    null
  );
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [archiveModalOpen, setArchiveModalOpen] = useState(false);
  const [restorePendingData, setRestorePendingData] =
    useState<RestorePendingState | null>(null);
  const liveCacheRef = useRef<LiveCache | null>(null);

  // Purchase Tracker & Persistent Carry-Forward State
  const [purItems, setPurItems] = useState<PurchaseItem[]>([]);
  const [purRows, setPurRows] = useState<PurchaseRow[]>([]);
  const [purExtra, setPurExtra] = useState<ExtraPurchaseItem[]>([]);
  const [purFilter, setPurFilterState] = useState<PurchaseFilterKey>('all');
  const [purSearch, setPurSearch] = useState('');
  const [purGroupByBill, setPurGroupByBill] = useState(false);
  const [purSourceSig, setPurSourceSig] = useState<string>('');
  const [carryForwardQueue, setCarryForwardQueue] =
    useState<CarryForwardQueue | null>(() => getCarryForwardQueue());
  const [pendingVersion, setPendingVersion] = useState(0);
  const [cfStaleThresholdDays, setCFStaleThresholdDaysState] = useState<number>(
    () => getCFStaleThresholdDays()
  );
  const [cfModalOpen, setCfModalOpen] = useState(false);
  const [cfModalTab, setCfModalTab] = useState<'pending' | 'report'>('pending');
  const [snapshotModalOpen, setSnapshotModalOpen] = useState(false);
  const [jumpToHistoryTrigger, setJumpToHistoryTrigger] = useState(0);
  const [jumpToOrderTableTrigger, setJumpToOrderTableTrigger] = useState(0);
  const cfStaleNoticeShownRef = useRef(false);

  // Suppliers & Page 4 Dispatch
  const [suppliers, setSuppliers] = useState<Supplier[]>(() => getSuppliers());
  const [rowSupplierTargetIdx, setRowSupplierTargetIdx] = useState<
    number | null
  >(null);
  const [assignSupplierModalOpen, setAssignSupplierModalOpen] = useState(false);
  const [importPurchaseHistoryModalOpen, setImportPurchaseHistoryModalOpen] =
    useState(false);
  const [pdfSortSupplierId, setPdfSortSupplierId] = useState<string | null>(
    null
  );
  const [pdfSupplierSortModal, setPdfSupplierSortModal] = useState<{
    open: boolean;
    mode: 'sort' | 'print';
  }>({ open: false, mode: 'sort' });
  const [sendModalMode, setSendModalMode] = useState<
    'whatsapp' | 'email' | null
  >(null);
  const [pendingSendSupplierId, setPendingSendSupplierId] = useState<
    string | null
  >(null);

  // Offline Scan PDF Bill
  const [billLoading, setBillLoading] = useState(false);
  const [billReviewOpen, setBillReviewOpen] = useState(false);
  const [billCandidates, setBillCandidates] = useState<BillMatchCandidate[]>(
    []
  );
  const [billRedDotItems, setBillRedDotItems] = useState<
    Array<{ item: OrderItem; line: string }>
  >([]);
  const [canUndoBillScan, setCanUndoBillScan] = useState(false);
  const billPrevSnapshotRef = useRef<OrderItem[] | null>(null);
  const billUndoTimerRef = useRef<number | null>(null);

  // AI Photo Scan (Gemini API)
  const [aiSettingsOpen, setAiSettingsOpen] = useState(false);
  const [aiKeyValue, setAiKeyValue] = useState(() => getAIKey());
  const [aiModelValue, setAiModelValue] = useState(() => getAIModel());
  const [aiLoading, setAiLoading] = useState(false);
  const [aiPhotoLog, setAiPhotoLog] = useState<PhotoLogEntry[]>([]);
  const [aiDuplicatePrompt, setAiDuplicatePrompt] =
    useState<DuplicatePhotoPrompt | null>(null);
  const [aiReviewOpen, setAiReviewOpen] = useState(false);
  const [aiPendingChanges, setAiPendingChanges] = useState<AIPendingChange[]>(
    []
  );
  const [canUndoAIScan, setCanUndoAIScan] = useState(false);
  const aiPhotoQueueRef = useRef<File[]>([]);
  const aiPhotoQueueTotalRef = useRef(0);
  const aiOfflineQueueRef = useRef<OfflinePhotoEntry[]>([]);
  const aiPhotoCounterRef = useRef(0);
  const aiLastSnapshotRef = useRef<AILastSnapshotEntry[] | null>(null);
  const aiUndoTimerRef = useRef<number | null>(null);

  // P2P Network Sync (PeerJS)
  const [netStatus, setNetStatus] = useState<NetStatus>('idle');
  const [netRole, setNetRole] = useState<NetRole>(null);
  const [netHostCode, setNetHostCode] = useState('');
  const [netHostHint, setNetHostHint] = useState('');
  const [networkModalOpen, setNetworkModalOpen] = useState(false);
  const netClientRef = useRef<NetworkSyncClient | null>(null);
  const netLastTsRef = useRef<Record<string, number>>({});

  // Modals & Toasts
  const [newOrderModalOpen, setNewOrderModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [confirmDialog, setConfirmDialog] =
    useState<ConfirmDialogState | null>(null);

  // Live Refs for async handlers
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const aiPhotoLogRef = useRef(aiPhotoLog);
  aiPhotoLogRef.current = aiPhotoLog;
  const sortOptsRef = useRef<OrderSortOptions>({
    carryForwardTop,
    groupByChecked,
    sortBySupplier,
  });
  sortOptsRef.current = { carryForwardTop, groupByChecked, sortBySupplier };

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  const supplierNamesMap = useMemo(() => {
    const map: Record<string, string> = {};
    suppliers.forEach((s) => {
      map[s.id] = s.name;
    });
    return map;
  }, [suppliers]);

  const refreshSuppliers = useCallback(() => {
    setSuppliers(getSuppliers());
  }, []);

  const pendingCount = useMemo(() => {
    void pendingVersion;
    return Object.keys(getPendingMap()).length;
  }, [pendingVersion]);

  const bumpPendingVersion = useCallback(() => {
    setPendingVersion((v) => v + 1);
  }, []);

  // Seed supplier database & repair duplicates lazily after unlock without blocking splash/first paint
  useEffect(() => {
    if (!isUnlocked) return;
    let cancelled = false;
    const runSeed = () => {
      void applySupplierHistorySeedIfNeeded().then(() => {
        if (cancelled) return;
        const repaired = repairDuplicateSupplierIds();
        refreshSuppliers();
        if (repaired > 0) {
          showToast(
            `${repaired} duplicate supplier ID theek ki gayi — kripya tagged medicines check kar lein`
          );
        }
      });
    };

    const win = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const idleId = win.requestIdleCallback(runSeed, { timeout: 600 });
      return () => {
        cancelled = true;
        win.cancelIdleCallback?.(idleId);
      };
    }
    const timer = window.setTimeout(runSeed, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isUnlocked, refreshSuppliers, showToast]);

  // Helper to broadcast a synced localStorage key
  const netBroadcastKey = useCallback((key: string) => {
    netClientRef.current?.broadcastKey(key);
  }, []);

  // Lazy-instantiate PeerJS Network Sync client only when user opens Network Settings
  const ensureNetClient = useCallback(async (): Promise<NetworkSyncClient> => {
    if (netClientRef.current) return netClientRef.current;
    const { NetworkSyncClient: SyncClientCtor } = await import(
      '../utils/networkSync'
    );
    if (netClientRef.current) return netClientRef.current;
    const client = new SyncClientCtor({
      onStatusChange: (status) => setNetStatus(status),
      onRoleChange: (role) => setNetRole(role),
      onHostCodeReady: (code, hint) => {
        setNetHostCode(code);
        setNetHostHint(hint);
      },
      onToast: (msg) => showToast(msg),
      onRemoteFull: (key, value, ts) => {
        if (key === STORAGE_KEYS.AUTOSAVE_DRAFT) {
          if (netLastTsRef.current[key] && ts <= netLastTsRef.current[key]) {
            return;
          }
          netLastTsRef.current[key] = ts;
          if (!value) {
            clearAutoSavedDraftStorage();
            setPendingDraft(null);
            return;
          }
          try {
            const draft = JSON.parse(value) as OrderDraft;
            if (!draft || !Array.isArray(draft.items)) return;
            localStorage.setItem(STORAGE_KEYS.AUTOSAVE_DRAFT, value);
            setItems(sortOrderItems(draft.items, sortOptsRef.current));
            setFileName(draft.fileName || '');
            setBlankMode(true);
            setPendingDraft(null);
            showToast('Order sheet dusre PC se sync hua');
          } catch {
            // ignore
          }
        } else if (key === STORAGE_KEYS.ORDER_HISTORY) {
          if (!value) return;
          try {
            const incoming = JSON.parse(value) as Record<string, unknown>;
            const local = getOrderHistory();
            const localOrderNos = new Set<number>();
            Object.keys(local).forEach((dk) => {
              (local[dk] || []).forEach((r) => localOrderNos.add(r.orderNo));
            });
            let changed = false;
            let maxOrderNoSeen = 0;
            Object.keys(incoming).forEach((dk) => {
              const arr = (
                Array.isArray(incoming[dk]) ? incoming[dk] : [incoming[dk]]
              ) as OrderHistoryRecord[];
              arr.forEach((rec) => {
                if (!rec.orderNo) rec.orderNo = getNextOrderNumber();
                if (rec.orderNo > maxOrderNoSeen) maxOrderNoSeen = rec.orderNo;
                if (localOrderNos.has(rec.orderNo)) return;
                if (!local[dk]) local[dk] = [];
                local[dk].push(rec);
                localOrderNos.add(rec.orderNo);
                changed = true;
              });
            });
            if (changed) {
              const savedHist = saveOrderHistory(local);
              const curCounter =
                parseInt(
                  localStorage.getItem(STORAGE_KEYS.ORDER_COUNTER) || '0',
                  10
                ) || 0;
              if (maxOrderNoSeen > curCounter) {
                localStorage.setItem(
                  STORAGE_KEYS.ORDER_COUNTER,
                  String(maxOrderNoSeen)
                );
              }
              setHistoryMap({ ...savedHist });
              showToast('Order history dusre PC se sync hui');
            }
          } catch {
            // ignore
          }
        } else if (key === STORAGE_KEYS.PENDING_SINCE) {
          if (netLastTsRef.current[key] && ts <= netLastTsRef.current[key]) {
            return;
          }
          netLastTsRef.current[key] = ts;
          if (value === null) return;
          try {
            localStorage.setItem(STORAGE_KEYS.PENDING_SINCE, value);
          } catch {
            // ignore
          }
          setPendingVersion((v) => v + 1);
        } else if (key === STORAGE_KEYS.NOT_RECEIVED_LOG) {
          if (!value) return;
          try {
            const incomingLog = JSON.parse(value) as Record<
              string,
              NotReceivedLogEntry
            >;
            const localLog = getNotReceivedLog();
            let logChanged = false;
            Object.keys(incomingLog).forEach((k) => {
              const inc = incomingLog[k];
              const loc = localLog[k];
              if (!loc || inc.count > loc.count) {
                const pickLastDate =
                  !loc ||
                  !loc.lastDate ||
                  (inc.lastDate &&
                    new Date(inc.lastDate) > new Date(loc.lastDate))
                    ? inc.lastDate
                    : loc.lastDate;
                localLog[k] = { count: inc.count, lastDate: pickLastDate };
                logChanged = true;
              } else if (
                loc &&
                inc.lastDate &&
                (!loc.lastDate ||
                  new Date(inc.lastDate) > new Date(loc.lastDate))
              ) {
                loc.lastDate = inc.lastDate;
                logChanged = true;
              }
            });
            if (logChanged) {
              saveNotReceivedLog(localLog);
              setPendingVersion((v) => v + 1);
            }
          } catch {
            // ignore
          }
        } else if (key === STORAGE_KEYS.ACTIVITY_LOG) {
          if (!value) return;
          try {
            const incomingLog = JSON.parse(value) as ActivityLogEntry[];
            let localLog = getActivityLog();
            const seen = new Set(
              localLog.map((a) => `${a.staffName}|${a.date}|${a.action}`)
            );
            incomingLog.forEach((a) => {
              const k = `${a.staffName}|${a.date}|${a.action}`;
              if (!seen.has(k)) {
                localLog.push(a);
                seen.add(k);
              }
            });
            if (localLog.length > 100) localLog = localLog.slice(0, 100);
            localStorage.setItem(
              STORAGE_KEYS.ACTIVITY_LOG,
              JSON.stringify(localLog)
            );
            setActivityLog([...localLog]);
          } catch {
            // ignore
          }
        }
      },
      onRemoteHistDelete: (orderNo) => {
        const found = findHistRecordByOrderNo(orderNo);
        if (!found) return;
        const hist = found.hist;
        hist[found.dateKey] = hist[found.dateKey].filter(
          (r) => r.orderNo !== found.rec.orderNo
        );
        if (!hist[found.dateKey].length) delete hist[found.dateKey];
        const savedHist = saveOrderHistory(hist);
        setHistoryMap({ ...savedHist });
        setHistViewingOrderNo((prev) => {
          if (prev === orderNo) {
            setHistViewingDate(null);
            return null;
          }
          return prev;
        });
        showToast(`Order #${orderNo} dusre PC se delete hua`);
      },
      onRemoteActivityAdd: (entry) => {
        if (!entry) return;
        let log = getActivityLog();
        const k = `${entry.staffName}|${entry.date}|${entry.action}`;
        if (log.some((a) => `${a.staffName}|${a.date}|${a.action}` === k)) {
          return;
        }
        log = [entry, ...log].slice(0, 100);
        try {
          localStorage.setItem(STORAGE_KEYS.ACTIVITY_LOG, JSON.stringify(log));
        } catch {
          // ignore
        }
        setActivityLog(log);
      },
    });
    netClientRef.current = client;
    return client;
  }, [showToast]);

  useEffect(() => {
    return () => {
      netClientRef.current?.teardown();
      netClientRef.current = null;
    };
  }, []);

  const netStartHost = useCallback(() => {
    void ensureNetClient().then((c) => c.startHost());
  }, [ensureNetClient]);

  const netStartJoin = useCallback(
    (code: string) => {
      void ensureNetClient().then((c) => c.startJoin(code));
    },
    [ensureNetClient]
  );

  const netDisconnect = useCallback(() => {
    netClientRef.current?.disconnect();
  }, []);

  const hideAIUndoButton = useCallback(() => {
    aiLastSnapshotRef.current = null;
    if (aiUndoTimerRef.current) {
      window.clearTimeout(aiUndoTimerRef.current);
      aiUndoTimerRef.current = null;
    }
    setCanUndoAIScan(false);
  }, []);

  const hideBillScanUndoButton = useCallback(() => {
    billPrevSnapshotRef.current = null;
    if (billUndoTimerRef.current) {
      window.clearTimeout(billUndoTimerRef.current);
      billUndoTimerRef.current = null;
    }
    setCanUndoBillScan(false);
  }, []);

  const showAIUndoButton = useCallback(
    (snapshot: AILastSnapshotEntry[]) => {
      aiLastSnapshotRef.current = snapshot;
      setCanUndoAIScan(true);
      if (aiUndoTimerRef.current) window.clearTimeout(aiUndoTimerRef.current);
      aiUndoTimerRef.current = window.setTimeout(hideAIUndoButton, 120000);
    },
    [hideAIUndoButton]
  );

  const showBillScanUndoButton = useCallback(() => {
    setCanUndoBillScan(true);
    if (billUndoTimerRef.current) window.clearTimeout(billUndoTimerRef.current);
    billUndoTimerRef.current = window.setTimeout(
      hideBillScanUndoButton,
      120000
    );
  }, [hideBillScanUndoButton]);

  const resetAIPhotoLog = useCallback(() => {
    setAiPhotoLog([]);
    aiPhotoCounterRef.current = 0;
    aiPhotoQueueRef.current = [];
    aiPhotoQueueTotalRef.current = 0;
    aiOfflineQueueRef.current = [];
    hideAIUndoButton();
    hideBillScanUndoButton();
    cfStaleNoticeShownRef.current = false;
  }, [hideAIUndoButton, hideBillScanUndoButton]);

  const checkCFStaleNotice = useCallback(() => {
    if (cfStaleNoticeShownRef.current) return;
    const threshold = getCFStaleThresholdDays();
    const map = getPendingMap();
    const staleCount = Object.keys(map).filter((k) => {
      const d = pendingDaysFor(k);
      return d !== null && d >= threshold;
    }).length;
    if (staleCount > 0) {
      showToast(
        `${staleCount} medicine(s) ${threshold}+ din se carry-forward mein hain — Carry Forward panel check karein`
      );
      cfStaleNoticeShownRef.current = true;
    }
  }, [showToast]);

  const scheduleAutoSave = useCallback(
    (
      nextItems: OrderItem[],
      nextFileName = fileName,
      nextBlankMode = blankMode
    ) => {
      if (histViewingDate !== null) return;
      if (!nextItems.length) return;

      setAutoSaveBadge({ visible: true, saving: true, text: 'Saving…' });
      if (autoSaveTimerRef.current) {
        window.clearTimeout(autoSaveTimerRef.current);
      }
      if (autoSaveHideTimerRef.current) {
        window.clearTimeout(autoSaveHideTimerRef.current);
      }

      autoSaveTimerRef.current = window.setTimeout(() => {
        const now = Date.now();
        saveAutoSavedDraft({
          savedAt: now,
          fileName: nextFileName,
          blankMode: nextBlankMode,
          items: nextItems,
        });
        netBroadcastKey(STORAGE_KEYS.AUTOSAVE_DRAFT);
        const timeStr = new Date(now).toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        });
        setAutoSaveBadge({
          visible: true,
          saving: false,
          text: `Saved ${timeStr}`,
        });
        autoSaveHideTimerRef.current = window.setTimeout(() => {
          setAutoSaveBadge((prev) => ({ ...prev, visible: false }));
        }, 1500);
      }, 900);
    },
    [blankMode, fileName, histViewingDate, netBroadcastKey]
  );

  const clearAutoSave = useCallback(
    (broadcast = false) => {
      if (autoSaveTimerRef.current) window.clearTimeout(autoSaveTimerRef.current);
      clearAutoSavedDraftStorage();
      setPendingDraft(null);
      if (broadcast) netBroadcastKey(STORAGE_KEYS.AUTOSAVE_DRAFT);
    },
    [netBroadcastKey]
  );

  const setLowStockThreshold = useCallback(
    (days: number) => {
      const clamped = setLowStockThresholdStorage(days);
      setLowStockThresholdState(clamped);
      showToast(`Low-stock threshold set to ${clamped} days`);
    },
    [showToast]
  );

  const setCFStaleThresholdDays = useCallback((days: number) => {
    const clean = setCFStaleThresholdDaysStorage(days);
    setCFStaleThresholdDaysState(clean);
  }, []);

  const setStaffName = useCallback((name: string) => {
    const clean = setStaffNameStorage(name);
    setStaffNameState(clean);
  }, []);

  // Multi-tier sort toggles
  const toggleGroupByChecked = useCallback(() => {
    const next = !groupByChecked;
    setGroupByChecked(next);
    setItems((prev) =>
      sortOrderItems(prev, {
        carryForwardTop,
        groupByChecked: next,
        sortBySupplier,
        supplierNames: supplierNamesMap,
      })
    );
    showToast(
      next
        ? 'Selected medicines upar group ho gayi'
        : 'Normal (alphabetical) order wapas aa gaya'
    );
  }, [
    carryForwardTop,
    groupByChecked,
    showToast,
    sortBySupplier,
    supplierNamesMap,
  ]);

  const toggleCarryForwardTop = useCallback(() => {
    const next = !carryForwardTop;
    setCarryForwardTop(next);
    setItems((prev) =>
      sortOrderItems(prev, {
        carryForwardTop: next,
        groupByChecked,
        sortBySupplier,
        supplierNames: supplierNamesMap,
      })
    );
    showToast(
      next
        ? 'Carry-forward medicines sabse upar aa gayin'
        : 'Normal (alphabetical) order wapas aa gaya'
    );
  }, [
    carryForwardTop,
    groupByChecked,
    showToast,
    sortBySupplier,
    supplierNamesMap,
  ]);

  const toggleSortBySupplier = useCallback(() => {
    const next = !sortBySupplier;
    setSortBySupplier(next);
    setItems((prev) =>
      sortOrderItems(prev, {
        carryForwardTop,
        groupByChecked,
        sortBySupplier: next,
        supplierNames: supplierNamesMap,
      })
    );
    showToast(
      next
        ? 'Medicines supplier ke hisaab se group ho gayin'
        : 'Normal (alphabetical) order wapas aa gaya'
    );
  }, [
    carryForwardTop,
    groupByChecked,
    showToast,
    sortBySupplier,
    supplierNamesMap,
  ]);

  const goPage = useCallback(
    (n: PageNumber) => {
      setMobileNavOpen(false);
      if (n === 3) {
        if (!blankMode && data.length && (!items.length || forceRebuild)) {
          const builtRaw = buildOrderItemsFromStock(data);
          const built = sortOrderItems(builtRaw, {
            carryForwardTop,
            groupByChecked,
            sortBySupplier,
            supplierNames: supplierNamesMap,
          });
          setItems(built);
          refreshSuppliers();
          setForceRebuild(false);
          setOrderSearch('');
          setPf('all');
          setOrderMeta('Edit quantities and priorities, then generate PDF');
          resetAIPhotoLog();
          checkCFStaleNotice();
          if (built.length) {
            scheduleAutoSave(built, fileName, false);
          }
        }
      }

      if (n === 4) {
        const activeItems =
          !blankMode && data.length && (!items.length || forceRebuild)
            ? sortOrderItems(buildOrderItemsFromStock(data), {
                carryForwardTop,
                groupByChecked,
                sortBySupplier,
                supplierNames: supplierNamesMap,
              })
            : items;
        if (activeItems !== items && activeItems.length) {
          setItems(activeItems);
          refreshSuppliers();
          setForceRebuild(false);
        }
        const selected = activeItems.filter(
          (it) => it.checked && it.orderQty > 0
        );
        if (!selected.length) {
          showToast(
            'Koi medicine select nahi! Order Sheet mein kam se kam ek item select karein.'
          );
          setCurrentPage(3);
          return;
        }
      }

      setCurrentPage(n);
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [
      blankMode,
      carryForwardTop,
      checkCFStaleNotice,
      data,
      fileName,
      forceRebuild,
      groupByChecked,
      items,
      refreshSuppliers,
      resetAIPhotoLog,
      scheduleAutoSave,
      showToast,
      sortBySupplier,
      supplierNamesMap,
    ]
  );

  const loadStockData = useCallback(
    (parsed: StockRecord[], fname: string) => {
      setData(parsed);
      setItems([]);
      setFileName(fname);
      setForceRebuild(true);
      setBlankMode(false);
      setHistViewingDate(null);
      setHistViewingOrderNo(null);
      liveCacheRef.current = null;
      setPdfSortSupplierId(null);
      setStockSearch('');
      setLowStockOnly(false);
      setCurrentPage(2);
      showToast(`${parsed.length} medicines loaded successfully!`);
    },
    [showToast]
  );

  const loadImportedOrder = useCallback(
    (importedItems: OrderItem[], fname: string, sourceType: string) => {
      const assigned = autoAssignSuppliersToItems(importedItems);
      const sorted = sortOrderItems(assigned, {
        carryForwardTop,
        groupByChecked,
        sortBySupplier,
        supplierNames: supplierNamesMap,
      });
      refreshSuppliers();
      setData([]);
      setItems(sorted);
      setFileName(fname);
      setBlankMode(true);
      setForceRebuild(false);
      setHistViewingDate(null);
      setHistViewingOrderNo(null);
      liveCacheRef.current = null;
      setPdfSortSupplierId(null);
      setOrderSearch('');
      setPf('all');
      setOrderMeta(`Loaded from "${fname}" (${sourceType}) — edit as needed`);
      resetAIPhotoLog();
      checkCFStaleNotice();
      setCurrentPage(3);
      scheduleAutoSave(sorted, fname, true);
      showToast(`${sorted.length} medicines loaded from ${sourceType}!`);
    },
    [
      carryForwardTop,
      checkCFStaleNotice,
      groupByChecked,
      refreshSuppliers,
      resetAIPhotoLog,
      scheduleAutoSave,
      showToast,
      sortBySupplier,
      supplierNamesMap,
    ]
  );

  const startBlankOrder = useCallback(() => {
    clearAutoSave(true);
    setData([]);
    setItems([]);
    setFileName('');
    setForceRebuild(false);
    setBlankMode(true);
    setHistViewingDate(null);
    setHistViewingOrderNo(null);
    liveCacheRef.current = null;
    setPdfSortSupplierId(null);
    setOrderSearch('');
    setPf('all');
    setOrderMeta('Blank order — medicines add karein');
    resetAIPhotoLog();
    setCurrentPage(3);
    showToast('Blank order sheet ready — medicines add karein!');
  }, [clearAutoSave, resetAIPhotoLog, showToast]);

  const updateOrderItemCheck = useCallback(
    (idx: number, checked: boolean) => {
      setItems((prev) => {
        const next = prev.map((it, i) => (i === idx ? { ...it, checked } : it));
        scheduleAutoSave(next);
        return next;
      });
    },
    [scheduleAutoSave]
  );

  const updateOrderItemQty = useCallback(
    (idx: number, qty: number) => {
      const cleanQty = Math.max(0, isNaN(qty) ? 0 : qty);
      setItems((prev) => {
        const next = prev.map((it, i) =>
          i === idx ? { ...it, orderQty: cleanQty } : it
        );
        scheduleAutoSave(next);
        return next;
      });
    },
    [scheduleAutoSave]
  );

  const updateOrderItemPri = useCallback(
    (idx: number, pri: Priority) => {
      setItems((prev) => {
        const next = prev.map((it, i) => (i === idx ? { ...it, pri } : it));
        scheduleAutoSave(next);
        return next;
      });
    },
    [scheduleAutoSave]
  );

  const updateOrderItemNotes = useCallback(
    (idx: number, notes: string) => {
      setItems((prev) => {
        const next = prev.map((it, i) => (i === idx ? { ...it, notes } : it));
        scheduleAutoSave(next);
        return next;
      });
    },
    [scheduleAutoSave]
  );

  const deleteOrderItem = useCallback(
    (idx: number) => {
      setItems((prev) => {
        const target = prev[idx];
        const next = prev.filter((_, i) => i !== idx);
        if (target) showToast(`Removed: ${target.name}`);
        scheduleAutoSave(next);
        return next;
      });
    },
    [scheduleAutoSave, showToast]
  );

  const clearBillMismatch = useCallback(
    (idx: number) => {
      setItems((prev) => {
        const next = prev.map((it, i) =>
          i === idx ? { ...it, billMismatch: undefined } : it
        );
        scheduleAutoSave(next);
        return next;
      });
      showToast('Red dot hata diya gaya');
    },
    [scheduleAutoSave, showToast]
  );

  const setAllOrderChecked = useCallback(
    (checked: boolean) => {
      setItems((prev) => {
        const next = prev.map((it) => ({ ...it, checked }));
        scheduleAutoSave(next);
        return next;
      });
    },
    [scheduleAutoSave]
  );

  const resetOrderQuantities = useCallback(() => {
    setItems((prev) => {
      const next = prev.map((it) => {
        if (it.carried || it.carriedForward) return it;
        const saleNum = parseQty(it.sold, it.packing);
        const orderQty = computeDefaultOrderQty(it.sold, saleNum);
        return { ...it, orderQty };
      });
      scheduleAutoSave(next);
      return next;
    });
    showToast(
      'Reset ho gaya — exact sale qty restore! (Carry-forward qty untouched)'
    );
  }, [scheduleAutoSave, showToast]);

  const addManualMedicine = useCallback(
    (name: string, qty: number, pri: Priority) => {
      const cleanName = name.trim();
      const cleanQty = Math.max(1, qty || 1);
      setItems((prev) => {
        const existingIdx = prev.findIndex(
          (it) => it.name.toUpperCase() === cleanName.toUpperCase()
        );
        let next: OrderItem[];
        if (existingIdx >= 0) {
          next = prev.map((it, i) =>
            i === existingIdx
              ? {
                  ...it,
                  orderQty: it.orderQty + cleanQty,
                  checked: true,
                  pri,
                }
              : it
          );
          showToast(`List mein already tha — Qty +${cleanQty} kar diya!`);
        } else {
          const appended: OrderItem[] = autoAssignSuppliersToItems([
            ...prev,
            {
              name: cleanName,
              packing: '',
              sold: '0',
              stock: '0',
              orderQty: cleanQty,
              orderUnit: 'strips',
              pri,
              checked: true,
              notes: '(manually added)',
              carriedForward: false,
              carried: false,
            },
          ]);
          next = sortOrderItems(appended, sortOptsRef.current);
          showToast(`${cleanName} order mein add ho gaya!`);
        }
        scheduleAutoSave(next);
        return next;
      });
      refreshSuppliers();
    },
    [refreshSuppliers, scheduleAutoSave, showToast]
  );

  const resumeDraft = useCallback(() => {
    if (!pendingDraft) return;
    const assigned = autoAssignSuppliersToItems(pendingDraft.items);
    const restored = sortOrderItems(assigned, sortOptsRef.current);
    refreshSuppliers();
    setItems(restored);
    setFileName(pendingDraft.fileName || '');
    setBlankMode(true);
    setForceRebuild(false);
    setPendingDraft(null);
    setOrderMeta(
      'Resumed from auto-saved draft — edit quantities and priorities, then generate PDF'
    );
    checkCFStaleNotice();
    setCurrentPage(3);
    showToast(`Draft resume ho gaya — ${restored.length} items`);
  }, [checkCFStaleNotice, pendingDraft, refreshSuppliers, showToast]);

  const discardDraft = useCallback(() => {
    clearAutoSave(true);
    showToast('Draft discard kar diya');
  }, [clearAutoSave, showToast]);

  // Order History (Multi-Order per Day + Order #N + Compare + Archive + Backup/Restore)
  const saveOrderToHistory = useCallback(() => {
    if (!items.length) {
      showToast('Koi order data nahi — pehle file upload karo.');
      return;
    }
    const dateKey = getTodayDateKey();
    try {
      const hist = getOrderHistory();
      if (!Array.isArray(hist[dateKey])) hist[dateKey] = [];
      const orderNo = getNextOrderNumber();
      const checkedItems = items.filter((i) => i.checked);
      const total = checkedItems.reduce((s, i) => s + i.orderQty, 0);
      const rec: OrderHistoryRecord = {
        orderNo,
        items: items.map((it) => ({
          name: it.name,
          packing: it.packing || '',
          sold: it.sold,
          stock: it.stock,
          orderQty: it.orderQty,
          pri: it.pri,
          checked: it.checked,
          notes: it.notes || '',
          carriedForward: Boolean(it.carriedForward),
          carried: Boolean(it.carried),
          supplier: it.supplier || undefined,
        })),
        savedAt: new Date().toLocaleTimeString('en-IN'),
        fileName: fileName || '',
        total,
        count: checkedItems.length,
      };
      hist[dateKey].push(rec);
      const savedHist = saveOrderHistory(hist);
      setHistoryMap({ ...savedHist });
      netBroadcastKey(STORAGE_KEYS.ORDER_HISTORY);
      const updatedLog = appendActivityLog(
        `saved Order #${orderNo} for ${dateKey}`,
        checkedItems.length
      );
      setActivityLog(updatedLog);
      if (updatedLog[0]) netClientRef.current?.broadcastActivity(updatedLog[0]);
      clearAutoSave(true);
      hideAIUndoButton();
      hideBillScanUndoButton();
      showToast(`Order #${orderNo} saved — ${dateKey}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      showToast(`Save failed: ${msg}`);
    }
  }, [
    clearAutoSave,
    fileName,
    hideAIUndoButton,
    hideBillScanUndoButton,
    items,
    netBroadcastKey,
    showToast,
  ]);

  const loadHistoryOrder = useCallback(
    (orderNo: number) => {
      if (!orderNo) return;
      const found = findHistRecordByOrderNo(orderNo);
      if (!found) {
        showToast('Record not found');
        return;
      }
      const { rec, dateKey } = found;
      if (!liveCacheRef.current) {
        liveCacheRef.current = {
          data,
          items,
          fileName,
          blankMode,
        };
      }
      const loaded = sortOrderItems(
        (rec.items || []).map((it) => ({
          name: it.name,
          packing: it.packing || '',
          sold: it.sold || '0',
          stock: it.stock || '0',
          orderQty: it.orderQty,
          orderUnit: 'strips' as const,
          pri: it.pri,
          checked: it.checked,
          notes: it.notes || '',
          carriedForward: Boolean(it.carriedForward),
          carried: Boolean(it.carried),
          supplier: it.supplier || undefined,
        })),
        sortOptsRef.current
      );
      setItems(loaded);
      setBlankMode(true);
      setHistViewingDate(dateKey);
      setHistViewingOrderNo(rec.orderNo);
      setCurrentPage(3);
      setJumpToOrderTableTrigger((v) => v + 1);
      showToast(`Loaded Order #${rec.orderNo} from ${dateKey}`);
    },
    [blankMode, data, fileName, items, showToast]
  );

  const duplicateHistoryOrder = useCallback(
    (orderNo: number) => {
      if (!orderNo) return;
      const found = findHistRecordByOrderNo(orderNo);
      if (!found) {
        showToast('Record not found');
        return;
      }
      const { rec, dateKey } = found;
      const baseItems: OrderItem[] = (rec.items || []).map((it) => ({
        name: it.name,
        packing: it.packing || '',
        sold: it.sold || '0',
        stock: it.stock || '0',
        orderQty: it.orderQty,
        orderUnit: 'strips' as const,
        pri: it.pri,
        checked: true,
        notes: it.notes || '',
        carriedForward: Boolean(it.carriedForward),
        carried: Boolean(it.carried),
        supplier: it.supplier || undefined,
      }));
      // Pull in any Not Received medicines waiting to be carried forward, then auto-assign suppliers
      const { nextItems } = applyCarryForwardItems(
        baseItems,
        Object.keys(getPendingMap()).map((k) => {
          const entry = getPendingMap()[k];
          const qty =
            typeof entry === 'object' && entry.ordQty ? entry.ordQty : 1;
          return { name: k, stock: '-', ordQty: qty };
        }),
        false,
        sortOptsRef.current
      );
      const assigned = autoAssignSuppliersToItems(nextItems);
      const dup = sortOrderItems(assigned, sortOptsRef.current);
      refreshSuppliers();
      setItems(dup);
      setBlankMode(true);
      setHistViewingDate(null);
      setHistViewingOrderNo(null);
      liveCacheRef.current = null;
      resetAIPhotoLog();
      checkCFStaleNotice();
      setOrderMeta(
        `Duplicated from Order #${rec.orderNo} (${dateKey}) — edit freely and save as a new order`
      );
      const updatedLog = appendActivityLog(
        `duplicated Order #${rec.orderNo} (${dateKey})`,
        dup.length
      );
      setActivityLog(updatedLog);
      if (updatedLog[0]) netClientRef.current?.broadcastActivity(updatedLog[0]);
      setCurrentPage(3);
      setJumpToOrderTableTrigger((v) => v + 1);
      scheduleAutoSave(dup, fileName, true);
      showToast(
        `${rec.count} medicines copied from Order #${rec.orderNo} — ready to edit`
      );
    },
    [
      checkCFStaleNotice,
      fileName,
      refreshSuppliers,
      resetAIPhotoLog,
      scheduleAutoSave,
      showToast,
    ]
  );

  const clearHistoryView = useCallback(() => {
    setHistViewingDate(null);
    setHistViewingOrderNo(null);
    const cache = liveCacheRef.current;
    if (cache) {
      setData(cache.data);
      setItems(cache.items);
      setFileName(cache.fileName);
      setBlankMode(cache.blankMode);
      liveCacheRef.current = null;
      setOrderMeta('Edit quantities and priorities, then generate PDF');
    } else {
      setBlankMode(false);
      if (data.length) {
        setItems(sortOrderItems(buildOrderItemsFromStock(data), sortOptsRef.current));
      }
    }
    showToast('Back to current order');
  }, [data, showToast]);

  const deleteHistoryOrder = useCallback(
    (orderNo: number) => {
      const found = findHistRecordByOrderNo(orderNo);
      if (!found) {
        showToast('Record not found');
        return;
      }
      setConfirmDialog({
        title: `Delete Order #${found.rec.orderNo} (${found.dateKey})?`,
        message: `Are you sure you want to delete saved Order #${found.rec.orderNo} from ${found.dateKey}? This action cannot be undone.`,
        confirmLabel: 'Delete Order',
        danger: true,
        onConfirm: () => {
          const hist = found.hist;
          hist[found.dateKey] = hist[found.dateKey].filter(
            (r) => r.orderNo !== found.rec.orderNo
          );
          if (!hist[found.dateKey].length) delete hist[found.dateKey];
          const savedHist = saveOrderHistory(hist);
          setHistoryMap({ ...savedHist });
          netClientRef.current?.broadcastHistDelete(found.rec.orderNo);
          if (histViewingOrderNo === found.rec.orderNo) {
            setHistViewingDate(null);
            setHistViewingOrderNo(null);
          }
          const updatedLog = appendActivityLog(
            `deleted Order #${found.rec.orderNo}`,
            0
          );
          setActivityLog(updatedLog);
          if (updatedLog[0]) netClientRef.current?.broadcastActivity(updatedLog[0]);
          showToast(`Deleted Order #${found.rec.orderNo}`);
          setConfirmDialog(null);
        },
      });
    },
    [histViewingOrderNo, showToast]
  );

  const deleteArchivedOrders = useCallback(
    (matches: Array<{ dateKey: string; rec: OrderHistoryRecord }>) => {
      const hist = getOrderHistory();
      matches.forEach((m) => {
        if (hist[m.dateKey]) {
          hist[m.dateKey] = hist[m.dateKey].filter(
            (r) => r.orderNo !== m.rec.orderNo
          );
          if (!hist[m.dateKey].length) delete hist[m.dateKey];
        }
      });
      const savedHist = saveOrderHistory(hist);
      setHistoryMap({ ...savedHist });
      matches.forEach((m) => {
        netClientRef.current?.broadcastHistDelete(m.rec.orderNo);
      });
      showToast(`${matches.length} purane order(s) local storage se hata diye gaye`);
    },
    [showToast]
  );

  const backupAllDataFile = useCallback(() => {
    const payload = createBackupPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const d = new Date();
    a.href = url;
    a.download = `Sarita-Pharmacy-Backup-${d.getDate()}-${d.getMonth() + 1}-${d.getFullYear()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(
      'Poora data backup ho gaya (file mein aapki Gemini API key bhi hai — is file ko safe rakhein)'
    );
  }, [showToast]);

  const stageRestoreBackupFile = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const parsed = JSON.parse(String(ev.target?.result || '')) as {
            data?: Record<string, string>;
            exportedAt?: string;
          };
          if (!parsed || !parsed.data || typeof parsed.data !== 'object') {
            showToast('Ye file valid backup nahi hai');
            return;
          }
          const count = Object.keys(parsed.data).length;
          const whenTxt = parsed.exportedAt
            ? new Date(parsed.exportedAt).toLocaleString('en-IN')
            : 'pata nahi';
          setRestorePendingData({ count, whenTxt, data: parsed.data });
        } catch {
          showToast('Ye file valid backup nahi hai');
        }
      };
      reader.readAsText(file);
    },
    [showToast]
  );

  const confirmRestoreBackup = useCallback(() => {
    if (!restorePendingData) return;
    applyBackupData(restorePendingData.data);
    setRestorePendingData(null);
    showToast('Data restore ho gaya — page reload ho rahi hai…');
    window.setTimeout(() => {
      window.location.reload();
    }, 1200);
  }, [restorePendingData, showToast]);

  const cancelRestoreBackup = useCallback(() => {
    setRestorePendingData(null);
  }, []);

  // Purchase Tracker
  const syncCarryForwardQueue = useCallback((rows: PurchaseRow[]) => {
    const pendingItems: CarryForwardItem[] = rows
      .filter((r) => r.cls === 'row-pending')
      .map((r) => ({
        name: r.name,
        stock: r.stock,
        ordQty: r.ordQty,
      }));
    if (pendingItems.length) {
      const q: CarryForwardQueue = {
        createdAt: Date.now(),
        items: pendingItems,
      };
      saveCarryForwardQueue(q);
      setCarryForwardQueue(q);
    } else {
      clearCarryForwardQueue();
      setCarryForwardQueue(null);
    }
  }, []);

  const loadPurchaseData = useCallback(
    (parsedItems: PurchaseItem[]) => {
      const { rows, extraItems } = buildPurchaseComparison(
        items,
        parsedItems,
        true
      );
      setPurItems(parsedItems);
      setPurRows(rows);
      setPurExtra(extraItems);
      setPurFilterState('all');
      setPurSearch('');
      setPurSourceSig(computeOrderSignature(items));
      syncCarryForwardQueue(rows);
      bumpPendingVersion();
      netBroadcastKey(STORAGE_KEYS.PENDING_SINCE);
      netBroadcastKey(STORAGE_KEYS.NOT_RECEIVED_LOG);
      showToast(`${parsedItems.length} purchase items loaded!`);
    },
    [bumpPendingVersion, items, netBroadcastKey, showToast, syncCarryForwardQueue]
  );

  const setPurFilter = useCallback((key: PurchaseFilterKey) => {
    setPurFilterState((prev) => (prev === key ? 'all' : key));
  }, []);

  const changePurchaseStatus = useCallback(
    (
      idx: number,
      newStatus: 'received' | 'partial' | 'pending' | 'review'
    ) => {
      setPurRows((prev) => {
        const clsMap: Record<typeof newStatus, PurchaseRow['cls']> = {
          received: 'row-received',
          partial: 'row-partial',
          pending: 'row-pending',
          review: 'row-review',
        };
        const statusMap: Record<typeof newStatus, PurchaseRow['status']> = {
          received: 'Received',
          partial: 'Partial',
          pending: 'Not Received',
          review: 'Review',
        };
        const next = prev.map((r, i) => {
          if (i !== idx) return r;
          markPendingStatus(r.name, newStatus === 'pending', r.ordQty);
          return {
            ...r,
            cls: clsMap[newStatus],
            status: statusMap[newStatus],
          };
        });
        syncCarryForwardQueue(next);
        return next;
      });
      bumpPendingVersion();
      netBroadcastKey(STORAGE_KEYS.PENDING_SINCE);
      netBroadcastKey(STORAGE_KEYS.NOT_RECEIVED_LOG);
      showToast('Status update ho gaya!');
    },
    [bumpPendingVersion, netBroadcastKey, showToast, syncCarryForwardQueue]
  );

  const resetPurchaseTracker = useCallback(() => {
    setPurItems([]);
    setPurRows([]);
    setPurExtra([]);
    setPurFilterState('all');
    setPurSearch('');
  }, []);

  const carryForwardNotReceived = useCallback(() => {
    const notReceivedList: CarryForwardItem[] = purRows
      .filter((r) => r.cls === 'row-pending')
      .map((r) => ({
        name: r.name,
        stock: r.stock,
        ordQty: r.ordQty,
      }));

    if (!notReceivedList.length) {
      showToast('Koi Not Received medicine nahi mili!');
      return;
    }

    const currentSig = computeOrderSignature(items);
    const isSameTrackedOrder =
      Boolean(purSourceSig) && purSourceSig === currentSig;

    setCarryForwardTop(true);
    const { nextItems, addedCount, updatedCount } = applyCarryForwardItems(
      items,
      notReceivedList,
      isSameTrackedOrder,
      {
        carryForwardTop: true,
        groupByChecked,
        sortBySupplier,
        supplierNames: supplierNamesMap,
      }
    );
    const assigned = autoAssignSuppliersToItems(nextItems);
    const sorted = sortOrderItems(assigned, {
      carryForwardTop: true,
      groupByChecked,
      sortBySupplier,
      supplierNames: supplierNamesMap,
    });
    refreshSuppliers();
    setItems(sorted);
    setBlankMode(true);
    setForceRebuild(false);
    setHistViewingDate(null);
    setHistViewingOrderNo(null);
    setOrderSearch('');
    setPf('all');
    setOrderMeta(
      `Carried forward ${notReceivedList.length} Not Received medicine(s) to top of order — review and print PDF`
    );

    clearCarryForwardQueue();
    setCarryForwardQueue(null);

    const updatedLog = appendActivityLog(
      'carried forward Not Received medicines',
      notReceivedList.length
    );
    setActivityLog(updatedLog);
    if (updatedLog[0]) netClientRef.current?.broadcastActivity(updatedLog[0]);
    scheduleAutoSave(sorted, fileName, true);
    setCurrentPage(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const parts: string[] = [];
    if (updatedCount > 0) parts.push(`${updatedCount} pinned to top`);
    if (addedCount > 0) parts.push(`${addedCount} added`);
    showToast(
      `${notReceivedList.length} Not Received medicine(s) Order Sheet ke top par add ho gayi (${parts.join(', ')})!`
    );
  }, [
    fileName,
    groupByChecked,
    items,
    purRows,
    purSourceSig,
    refreshSuppliers,
    scheduleAutoSave,
    showToast,
    sortBySupplier,
    supplierNamesMap,
  ]);

  const applySavedCarryForwardQueue = useCallback(() => {
    if (!carryForwardQueue || !carryForwardQueue.items.length) return;
    setCarryForwardTop(true);
    const { nextItems } = applyCarryForwardItems(
      items,
      carryForwardQueue.items,
      false,
      {
        carryForwardTop: true,
        groupByChecked,
        sortBySupplier,
        supplierNames: supplierNamesMap,
      }
    );
    const assigned = autoAssignSuppliersToItems(nextItems);
    const sorted = sortOrderItems(assigned, {
      carryForwardTop: true,
      groupByChecked,
      sortBySupplier,
      supplierNames: supplierNamesMap,
    });
    refreshSuppliers();
    setItems(sorted);
    setBlankMode(true);
    setForceRebuild(false);
    setOrderSearch('');
    setPf('all');
    setOrderMeta(
      `Added ${carryForwardQueue.items.length} Not Received medicine(s) from Purchase Tracker to top of order`
    );
    const updatedLog = appendActivityLog(
      'applied saved Not Received carry-forward list',
      carryForwardQueue.items.length
    );
    setActivityLog(updatedLog);
    if (updatedLog[0]) netClientRef.current?.broadcastActivity(updatedLog[0]);
    scheduleAutoSave(sorted, fileName, true);
    showToast(
      `${carryForwardQueue.items.length} Not Received medicine(s) top par add ho gayi!`
    );
    clearCarryForwardQueue();
    setCarryForwardQueue(null);
  }, [
    carryForwardQueue,
    fileName,
    groupByChecked,
    items,
    refreshSuppliers,
    scheduleAutoSave,
    showToast,
    sortBySupplier,
    supplierNamesMap,
  ]);

  const dismissCarryForwardQueue = useCallback(() => {
    clearCarryForwardQueue();
    setCarryForwardQueue(null);
  }, []);

  // Carry-Forward Panel & Frequency Report
  const deleteCarryForwardEntry = useCallback(
    (key: string) => {
      setConfirmDialog({
        title: `Retire Carry-Forward (${key})?`,
        message: `"${key}" ko carry-forward list se permanently hatayein? Ye ab kisi bhi naye order sheet mein automatically nahi aayegi.`,
        confirmLabel: 'Permanently Remove',
        danger: true,
        onConfirm: () => {
          retirePendingEntriesBulk([key]);
          bumpPendingVersion();
          netBroadcastKey(STORAGE_KEYS.PENDING_SINCE);
          setItems((prev) => {
            const next = prev.filter(
              (it) => !(it.carried && it.name.toUpperCase() === key)
            );
            scheduleAutoSave(next);
            return next;
          });
          showToast(`Removed from carry-forward: ${key}`);
          setConfirmDialog(null);
        },
      });
    },
    [bumpPendingVersion, netBroadcastKey, scheduleAutoSave, showToast]
  );

  const deleteCarryForwardEntriesBulk = useCallback(
    (keys: string[]): number => {
      if (!keys.length) return 0;
      const keySet = new Set(keys.map((k) => k.toUpperCase()));
      const { removedCount } = retirePendingEntriesBulk([...keySet]);
      bumpPendingVersion();
      netBroadcastKey(STORAGE_KEYS.PENDING_SINCE);
      setItems((prev) => {
        const next = prev.filter(
          (it) => !(it.carried && keySet.has(it.name.toUpperCase()))
        );
        scheduleAutoSave(next);
        return next;
      });
      const finalCount = removedCount || keySet.size;
      showToast(`Removed ${finalCount} medicine(s) from carry-forward`);
      return finalCount;
    },
    [bumpPendingVersion, netBroadcastKey, scheduleAutoSave, showToast]
  );

  const resetFrequencyLog = useCallback(
    (mode: 'all' | 'older', cutoffStr?: string): number => {
      let log = getNotReceivedLog();
      let removedCount = 0;
      if (mode === 'all') {
        removedCount = Object.keys(log).length;
        log = {};
      } else if (cutoffStr) {
        const cutoff = new Date(`${cutoffStr}T23:59:59`);
        Object.keys(log).forEach((k) => {
          const last = log[k].lastDate;
          if (last && new Date(last) <= cutoff) {
            delete log[k];
            removedCount++;
          }
        });
      }
      saveNotReceivedLog(log);
      bumpPendingVersion();
      netBroadcastKey(STORAGE_KEYS.NOT_RECEIVED_LOG);
      showToast(`${removedCount} medicine(s) ka frequency data reset ho gaya`);
      return removedCount;
    },
    [bumpPendingVersion, netBroadcastKey, showToast]
  );

  // Suppliers & Purchase History
  const addSupplier = useCallback(
    (name: string, whatsapp: string, email: string): Supplier | null => {
      const cleanName = name.trim();
      const cleanWa = whatsapp.trim();
      const cleanEmail = email.trim();
      if (!cleanName) {
        showToast('Supplier ka naam likhein');
        return null;
      }
      if (!cleanWa && !cleanEmail) {
        showToast('WhatsApp number ya Email mein se kam se kam ek daalein');
        return null;
      }
      const list = getSuppliers();
      const entry: Supplier = {
        id: getNextSupplierId(),
        name: cleanName,
        whatsapp: cleanWa,
        email: cleanEmail,
      };
      list.push(entry);
      saveSuppliers(list);
      setSuppliers([...list]);
      showToast('Supplier save ho gaya');
      return entry;
    },
    [showToast]
  );

  const deleteSupplier = useCallback(
    (id: string) => {
      const list = getSuppliers().filter((s) => s.id !== id);
      saveSuppliers(list);
      setSuppliers(list);
      showToast('Supplier delete ho gaya');
    },
    [showToast]
  );

  const assignSupplierToRow = useCallback(
    (supplierId: string) => {
      if (rowSupplierTargetIdx === null) return;
      const targetIdx = rowSupplierTargetIdx;
      const targetItem = items[targetIdx];
      if (!targetItem) {
        setRowSupplierTargetIdx(null);
        return;
      }
      recordManualSupplierOverride(targetItem.name, supplierId);
      setItems((prev) => {
        const next = prev.map((it, i) =>
          i === targetIdx ? { ...it, supplier: supplierId } : it
        );
        scheduleAutoSave(next);
        return next;
      });
      const supName = supplierNamesMap[supplierId] || '';
      setRowSupplierTargetIdx(null);
      showToast(`${targetItem.name} ko "${supName}" se tag kiya gaya`);
    },
    [
      items,
      rowSupplierTargetIdx,
      scheduleAutoSave,
      showToast,
      supplierNamesMap,
    ]
  );

  const assignSupplierByNameToRow = useCallback(
    (name: string) => {
      const list = getSuppliers();
      const existing = list.find(
        (s) => s.name.toUpperCase() === name.toUpperCase()
      );
      let id: string;
      if (existing) {
        id = existing.id;
      } else {
        id = getNextSupplierId();
        list.push({ id, name, whatsapp: '', email: '' });
        saveSuppliers(list);
        setSuppliers([...list]);
      }
      if (rowSupplierTargetIdx === null) return;
      const targetIdx = rowSupplierTargetIdx;
      const targetItem = items[targetIdx];
      if (!targetItem) {
        setRowSupplierTargetIdx(null);
        return;
      }
      recordManualSupplierOverride(targetItem.name, id);
      setItems((prev) => {
        const next = prev.map((it, i) =>
          i === targetIdx ? { ...it, supplier: id } : it
        );
        scheduleAutoSave(next);
        return next;
      });
      setRowSupplierTargetIdx(null);
      showToast(`${targetItem.name} ko "${name}" se tag kiya gaya`);
    },
    [items, rowSupplierTargetIdx, scheduleAutoSave, showToast]
  );

  const clearSupplierFromRow = useCallback(() => {
    if (rowSupplierTargetIdx === null) return;
    const targetIdx = rowSupplierTargetIdx;
    setItems((prev) => {
      const next = prev.map((it, i) =>
        i === targetIdx ? { ...it, supplier: undefined } : it
      );
      scheduleAutoSave(next);
      return next;
    });
    setRowSupplierTargetIdx(null);
    showToast('Supplier tag hata di gayi');
  }, [rowSupplierTargetIdx, scheduleAutoSave, showToast]);

  const openAssignSupplierModal = useCallback(() => {
    if (!items.some((it) => it.checked)) {
      showToast('Pehle kuch medicines check/select karein');
      return;
    }
    setAssignSupplierModalOpen(true);
  }, [items, showToast]);

  const assignSupplierToChecked = useCallback(
    (supplierId: string) => {
      let count = 0;
      setItems((prev) => {
        const next = prev.map((it) => {
          if (!it.checked) return it;
          count++;
          recordManualSupplierOverride(it.name, supplierId);
          return { ...it, supplier: supplierId };
        });
        scheduleAutoSave(next);
        return next;
      });
      setAssignSupplierModalOpen(false);
      const s = getSuppliers().find((x) => x.id === supplierId);
      showToast(
        `${count} medicine(s) ko "${s ? s.name : ''}" tag kiya gaya`
      );
    },
    [scheduleAutoSave, showToast]
  );

  const clearSupplierFromChecked = useCallback(() => {
    let count = 0;
    setItems((prev) => {
      const next = prev.map((it) => {
        if (it.checked && it.supplier) {
          count++;
          return { ...it, supplier: undefined };
        }
        return it;
      });
      scheduleAutoSave(next);
      return next;
    });
    setAssignSupplierModalOpen(false);
    showToast(`${count} medicine(s) se supplier tag hata di gayi`);
  }, [scheduleAutoSave, showToast]);

  const importSupplierPurchaseFiles = useCallback(
    async (files: File[]) => {
      const hist = getSupplierHistory();
      let totalRows = 0;
      let skippedCash = 0;
      let filesDone = 0;
      let filesFailed = 0;

      for (const file of files) {
        try {
          const XLSX = await import('xlsx');
          const buf = await file.arrayBuffer();
          const wb = XLSX.read(new Uint8Array(buf), { type: 'array' });
          const sheet = wb.Sheets[wb.SheetNames[0]];
          const rows = XLSX.utils.sheet_to_json(sheet, {
            header: 1,
            defval: '',
          }) as unknown[][];
          const res = parsePartyProductPurchaseRows(rows, hist);
          if (!res.found) {
            filesFailed++;
            showToast(
              `"${file.name}" mein "Party Name" / "Product Name" columns nahi mile — skip kar diya`
            );
          } else {
            totalRows += res.addedRows;
            skippedCash += res.skippedCash;
            filesDone++;
          }
        } catch {
          filesFailed++;
          showToast(`"${file.name}" padhne mein error aayi`);
        }
      }

      saveSupplierHistory(hist);
      setItems((prev) => {
        const updated = autoAssignSuppliersToItems(prev);
        scheduleAutoSave(updated);
        return updated;
      });
      refreshSuppliers();
      showToast('Purchase history import ho gayi');
      const summaryText =
        `${filesDone} file(s) se ${totalRows} purchase record(s) add kiye gaye (${skippedCash} CASH row skip ki gayin)` +
        (filesFailed ? `, ${filesFailed} file(s) fail hui` : '') +
        '.';
      return { totalRows, skippedCash, filesDone, filesFailed, summaryText };
    },
    [refreshSuppliers, scheduleAutoSave, showToast]
  );

  const resetSupplierHistoryData = useCallback(() => {
    setConfirmDialog({
      title: 'Reset Purchase History Data?',
      message:
        'Poora purchase history data reset karein? Ye undo nahi ho sakta — dubara sirf files re-upload karke banega.',
      confirmLabel: 'Reset History',
      danger: true,
      onConfirm: () => {
        try {
          localStorage.removeItem(STORAGE_KEYS.SUPPLIER_HISTORY);
        } catch {
          // ignore
        }
        showToast('Purchase history reset ho gayi');
        setConfirmDialog(null);
      },
    });
  }, [showToast]);

  // Page 4 PDF Supplier Sort & WhatsApp/Email Send
  const openPdfSupplierSortModal = useCallback((mode: 'sort' | 'print') => {
    setPdfSupplierSortModal({ open: true, mode });
  }, []);

  const closePdfSupplierSortModal = useCallback(() => {
    setPdfSupplierSortModal((prev) => ({ ...prev, open: false }));
  }, []);

  const choosePdfSupplierSort = useCallback(
    (id: string) => {
      const mode = pdfSupplierSortModal.mode;
      setPdfSortSupplierId(id);
      setPdfSupplierSortModal({ open: false, mode: 'sort' });
      if (mode === 'sort') {
        const s = suppliers.find((x) => x.id === id);
        showToast(`${s ? s.name : 'Supplier'} ki medicines upar sort ho gayin`);
      }
      return mode;
    },
    [pdfSupplierSortModal.mode, showToast, suppliers]
  );

  const clearPdfSupplierSort = useCallback(() => {
    setPdfSortSupplierId(null);
    setPdfSupplierSortModal({ open: false, mode: 'sort' });
    showToast('Supplier sort hata diya gaya — normal (A-Z) order wapas');
  }, [showToast]);

  const buildOrderSummaryMessage = useCallback(
    (supplierId: string | null): string => {
      const checked = items.filter((it) => {
        if (!(it.checked && it.orderQty > 0)) return false;
        return supplierId ? it.supplier === supplierId : true;
      });
      const totalQ = checked.reduce((s, it) => s + it.orderQty, 0);
      const d = new Date();
      const dateStr =
        String(d.getDate()).padStart(2, '0') +
        '/' +
        String(d.getMonth() + 1).padStart(2, '0') +
        '/' +
        d.getFullYear();
      const scopeNote = supplierId ? ' (aapke naam tag ki gayi dawaiyan)' : '';
      return (
        `Namaste, kripya humara aaj ka order${scopeNote} dekhein.\n` +
        `Order Date: ${dateStr}\n` +
        `Items: ${checked.length}\n` +
        `Total Strips: ${totalQ}\n\n` +
        `(Order sheet PDF is message ke saath manually attach ki gayi hai${supplierId ? ' — is se sirf aapke items check karein' : ''}.)`
      );
    },
    [items]
  );

  const doSendWithScopeForId = useCallback(
    (
      id: string,
      mode: 'whatsapp' | 'email',
      scope: 'supplier' | 'full'
    ) => {
      const supplier = getSuppliers().find((s) => s.id === id);
      setPendingSendSupplierId(null);
      if (!supplier) return;
      const msg = buildOrderSummaryMessage(scope === 'supplier' ? id : null);
      if (mode === 'whatsapp') {
        if (!supplier.whatsapp) {
          showToast('Is supplier ka WhatsApp number save nahi hai');
          return;
        }
        const num = supplier.whatsapp.replace(/[^0-9]/g, '');
        window.open(
          `https://wa.me/${num}?text=${encodeURIComponent(msg)}`,
          '_blank'
        );
      } else {
        if (!supplier.email) {
          showToast('Is supplier ka Email save nahi hai');
          return;
        }
        const subject = `Order Sheet — ${new Date().toLocaleDateString('en-IN')}`;
        window.location.href = `mailto:${encodeURIComponent(supplier.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(msg)}`;
      }
      setSendModalMode(null);
      showToast('Apni saved PDF file ko manually attach karna na bhoolein');
    },
    [buildOrderSummaryMessage, showToast]
  );

  const selectSendSupplier = useCallback(
    (id: string) => {
      if (!sendModalMode) return;
      const taggedCount = items.filter(
        (it) => it.supplier === id && it.checked && it.orderQty > 0
      ).length;
      if (taggedCount > 0) {
        setPendingSendSupplierId(id);
        return;
      }
      doSendWithScopeForId(id, sendModalMode, 'full');
    },
    [doSendWithScopeForId, items, sendModalMode]
  );

  const doSendWithScope = useCallback(
    (scope: 'supplier' | 'full') => {
      if (!pendingSendSupplierId || !sendModalMode) return;
      doSendWithScopeForId(pendingSendSupplierId, sendModalMode, scope);
    },
    [doSendWithScopeForId, pendingSendSupplierId, sendModalMode]
  );

  // Offline Scan PDF Bill
  const scanBillFile = useCallback(
    (file: File) => {
      if (!items.length) {
        showToast('Pehle Order Sheet mein medicines add karein');
        return;
      }
      const reader = new FileReader();
      reader.onload = async (ev) => {
        setBillLoading(true);
        try {
          const buf = ev.target?.result as ArrayBuffer;
          const lines = await extractPdfLines(new Uint8Array(buf));
          setBillLoading(false);
          if (lines.join('').length < 20) {
            showToast(
              'Is PDF mein text nahi mila (shayad ye scanned/photo bill hai) — abhi is tarah ki PDF scan nahi ho sakti.'
            );
            return;
          }
          const { combined, redDot } = matchPdfBillToOrder(
            lines,
            itemsRef.current
          );
          if (!combined.length && !redDot.length) {
            showToast(
              'Is bill mein order sheet ki koi medicine clearly match nahi hui'
            );
            return;
          }
          setBillCandidates(combined);
          setBillRedDotItems(redDot);
          setBillReviewOpen(true);
        } catch (err) {
          setBillLoading(false);
          const msg =
            err instanceof Error && err.message
              ? err.message
              : 'ye file shayad valid PDF nahi hai';
          showToast(`PDF padhne mein error: ${msg}`);
        }
      };
      reader.onerror = () => showToast('PDF file read nahi ho payi');
      reader.readAsArrayBuffer(file);
    },
    [items.length, showToast]
  );

  const toggleBillCandidateAccept = useCallback(
    (idx: number, accept: boolean) => {
      setBillCandidates((prev) =>
        prev.map((c, i) => (i === idx ? { ...c, accept } : c))
      );
    },
    []
  );

  const applyBillScanRemovals = useCallback(() => {
    const toRemove = billCandidates.filter((c) => c.accept);
    if (!toRemove.length && !billRedDotItems.length) {
      setBillReviewOpen(false);
      showToast('Koi changes nahi kiye gaye');
      return;
    }

    billPrevSnapshotRef.current = itemsRef.current.map((it) => ({ ...it }));
    const toRemoveSet = new Set(toRemove.map((c) => c.item));
    const redDotSet = new Set(billRedDotItems.map((r) => r.item));

    toRemove.forEach((c) => markPendingStatus(c.item.name, false));
    if (toRemove.length) {
      bumpPendingVersion();
      netBroadcastKey(STORAGE_KEYS.PENDING_SINCE);
    }

    const nextItems = itemsRef.current
      .filter((it) => !toRemoveSet.has(it))
      .map((it) => (redDotSet.has(it) ? { ...it, billMismatch: true } : it));

    setItems(nextItems);
    scheduleAutoSave(nextItems);
    setBillCandidates([]);
    setBillRedDotItems([]);
    setBillReviewOpen(false);
    showToast(
      `${toRemove.length} medicine(s) delivered maan kar hata di gayin` +
        (billRedDotItems.length
          ? `, ${billRedDotItems.length} pe red dot laga diya gaya`
          : '')
    );
    showBillScanUndoButton();
  }, [
    billCandidates,
    billRedDotItems,
    bumpPendingVersion,
    netBroadcastKey,
    scheduleAutoSave,
    showBillScanUndoButton,
    showToast,
  ]);

  const undoBillScanRemoval = useCallback(() => {
    const snap = billPrevSnapshotRef.current;
    if (!snap) {
      hideBillScanUndoButton();
      return;
    }
    setItems(snap);
    scheduleAutoSave(snap);
    hideBillScanUndoButton();
    showToast('Bill Scan ke changes wapas ho gaye');
  }, [hideBillScanUndoButton, scheduleAutoSave, showToast]);

  // AI Photo Scan (Gemini API)
  const saveAIConfig = useCallback(
    (key: string, model: string): boolean => {
      const cleanKey = key.trim();
      if (!cleanKey) {
        showToast('Pehle apni Gemini API Key paste karein');
        return false;
      }
      saveAISettings(cleanKey, model);
      setAiKeyValue(getAIKey());
      setAiModelValue(getAIModel());
      setAiSettingsOpen(false);
      showToast('Settings save ho gayi — ab "Photo Scan" use kar sakte hain');
      return true;
    },
    [showToast]
  );

  const updatePhotoLogStatus = useCallback(
    (
      hash: string,
      status: PhotoLogEntry['status'],
      waitSec?: number
    ) => {
      setAiPhotoLog((prev) =>
        prev.map((p) => (p.hash === hash ? { ...p, status, waitSec } : p))
      );
    },
    []
  );

  const processNextQueuedRef = useRef<() => void>(() => {});

  const runAIPhotoScan = useCallback(
    async (
      base64: string,
      mimeType: 'image/jpeg',
      logHash: string,
      retryCount = 0
    ) => {
      setAiLoading(true);
      try {
        const names = itemsRef.current.map((it) => it.name);
        const results = await callGeminiPhotoScan(
          getAIKey(),
          getAIModel(),
          base64,
          mimeType,
          names
        );
        setAiLoading(false);
        updatePhotoLogStatus(logHash, 'done');
        const changes = buildAIChangesFromResults(results, itemsRef.current);
        if (!changes.length) {
          showToast('Photo mein kuch ya cross/quantity nahi mili');
          processNextQueuedRef.current();
          return;
        }
        setAiPendingChanges(changes);
        setAiReviewOpen(true);
      } catch (err) {
        setAiLoading(false);
        const m = err instanceof Error ? err.message : '';
        const httpStatus =
          err instanceof GeminiScanError ? err.httpStatus : undefined;

        if (m === 'EMPTY_RESPONSE') {
          showToast('AI se koi jawaab nahi mila — dobara try karein');
          updatePhotoLogStatus(logHash, 'failed');
          processNextQueuedRef.current();
          return;
        }
        if (m === 'INVALID_JSON') {
          showToast('AI ka response samajh nahi aaya — dobara try karein');
          updatePhotoLogStatus(logHash, 'failed');
          processNextQueuedRef.current();
          return;
        }
        if (m === 'EMPTY_ARRAY') {
          showToast('Photo mein kuch samajh nahi aaya — dobara try karein');
          updatePhotoLogStatus(logHash, 'failed');
          processNextQueuedRef.current();
          return;
        }

        const isOfflineFailure =
          !navigator.onLine ||
          /Failed to fetch|NetworkError|network error|ERR_INTERNET/i.test(m);
        if (isOfflineFailure) {
          setAiPhotoLog((prev) => {
            const found = prev.find((p) => p.hash === logHash);
            if (found) {
              aiOfflineQueueRef.current.push({
                base64,
                mimeType,
                logEntry: { ...found, status: 'offline' },
              });
            }
            return prev.map((p) =>
              p.hash === logHash ? { ...p, status: 'offline' } : p
            );
          });
          showToast(
            'Internet nahi hai — ye photo queue mein rakh di gayi hai, connection aate hi automatically try hogi'
          );
          processNextQueuedRef.current();
          return;
        }

        const isQuotaFailure = /quota|rate/i.test(m) || httpStatus === 429;
        if (isQuotaFailure && retryCount < AI_QUOTA_MAX_RETRIES) {
          const waitSec =
            AI_QUOTA_RETRY_DELAYS[retryCount] ||
            AI_QUOTA_RETRY_DELAYS[AI_QUOTA_RETRY_DELAYS.length - 1];
          updatePhotoLogStatus(logHash, 'waiting', waitSec);
          showToast(
            `AI free limit abhi busy hai — ${waitSec} second mein automatically dobara try hoga…`
          );
          window.setTimeout(() => {
            void runAIPhotoScan(base64, mimeType, logHash, retryCount + 1);
          }, waitSec * 1000);
          return;
        }

        if (/no longer available|not found|NOT_FOUND/i.test(m)) {
          showToast(
            'AI model purana ho gaya hai — Settings mein jaake naya model naam daalein'
          );
          setAiSettingsOpen(true);
        } else if (/api.?key/i.test(m) || /API_KEY_INVALID/i.test(m)) {
          showToast('API Key invalid lag rahi hai — Settings mein check karein');
        } else if (isQuotaFailure) {
          showToast(
            `AI free limit ${AI_QUOTA_MAX_RETRIES + 1} koshishon ke baad bhi busy hai — thodi der baad manually try karein`
          );
        } else {
          showToast(`Photo analyze nahi ho payi: ${m || 'unknown error'}`);
        }
        updatePhotoLogStatus(logHash, 'failed');
        processNextQueuedRef.current();
      }
    },
    [showToast, updatePhotoLogStatus]
  );

  const appendPhotoLog = useCallback(
    (thumb: string, hash: string): PhotoLogEntry => {
      aiPhotoCounterRef.current += 1;
      const entry: PhotoLogEntry = {
        label: `Photo ${aiPhotoCounterRef.current}`,
        thumb,
        hash,
        status: 'done',
      };
      setAiPhotoLog((prev) => [...prev, entry]);
      return entry;
    },
    []
  );

  const processQueuedPhoto = useCallback(
    async (file: File) => {
      try {
        const img = await resizeImageToBase64(file, 1600, 0.82);
        const hash = simpleHash(img.base64);
        const duplicateExisting = aiPhotoLogRef.current.find(
          (p) => p.hash === hash
        );
        if (duplicateExisting) {
          setAiDuplicatePrompt({
            label: duplicateExisting.label,
            base64: img.base64,
            mimeType: img.mimeType,
            thumb: img.thumb,
            hash,
          });
          return;
        }
        appendPhotoLog(img.thumb, hash);
        await runAIPhotoScan(img.base64, img.mimeType, hash);
      } catch {
        if (isLikelyUnsupportedImageFormat(file)) {
          showToast(
            'Ye photo format (HEIC/HEIF) is browser mein support nahi hai. Please JPEG ya PNG format mein photo bhejein.'
          );
        } else {
          showToast('Photo read nahi ho payi — dobara try karein');
        }
        processNextQueuedRef.current();
      }
    },
    [appendPhotoLog, runAIPhotoScan, showToast]
  );

  const processNextOfflineQueuedPhoto = useCallback(() => {
    if (!aiOfflineQueueRef.current.length) return;
    const next = aiOfflineQueueRef.current.shift();
    if (!next) return;
    updatePhotoLogStatus(next.logEntry.hash, 'retrying');
    void runAIPhotoScan(next.base64, next.mimeType, next.logEntry.hash);
  }, [runAIPhotoScan, updatePhotoLogStatus]);

  const advancePhotoQueue = useCallback(() => {
    if (aiPhotoQueueRef.current.length) {
      const next = aiPhotoQueueRef.current.shift();
      const doneSoFar =
        aiPhotoQueueTotalRef.current - aiPhotoQueueRef.current.length;
      showToast(
        `Photo ${doneSoFar} of ${aiPhotoQueueTotalRef.current} process ho rahi hai…`
      );
      if (next) {
        window.setTimeout(() => {
          void processQueuedPhoto(next);
        }, AI_BATCH_STAGGER_MS);
      }
      return;
    }
    if (aiPhotoQueueTotalRef.current > 1) {
      showToast(`Saari ${aiPhotoQueueTotalRef.current} photos process ho gayi!`);
      notifyBatchComplete(aiPhotoQueueTotalRef.current);
      aiPhotoQueueTotalRef.current = 0;
    }
    if (aiOfflineQueueRef.current.length && navigator.onLine) {
      processNextOfflineQueuedPhoto();
    }
  }, [processNextOfflineQueuedPhoto, processQueuedPhoto, showToast]);

  processNextQueuedRef.current = advancePhotoQueue;

  // Listen for browser 'online' event to retry offline-queued photos automatically
  useEffect(() => {
    const onOnline = () => {
      if (!aiOfflineQueueRef.current.length || !navigator.onLine) return;
      showToast(
        `Internet wapas aa gaya — ${aiOfflineQueueRef.current.length} photo(s) dobara try ho rahi hain…`
      );
      processNextOfflineQueuedPhoto();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [processNextOfflineQueuedPhoto, showToast]);

  const handleAIPhotoFiles = useCallback(
    (files: File[]) => {
      if (!items.length) {
        showToast('Pehle Order Sheet mein medicines add karein');
        return;
      }
      if (!getAIKey()) {
        setAiSettingsOpen(true);
        return;
      }
      if (!files.length) return;
      aiPhotoQueueRef.current = files.slice(1);
      aiPhotoQueueTotalRef.current = files.length;
      if (files.length > 1) {
        showToast(`Photo 1 of ${files.length} process ho rahi hai…`);
      }
      void processQueuedPhoto(files[0]);
    },
    [items.length, processQueuedPhoto, showToast]
  );

  const confirmDuplicatePhoto = useCallback(() => {
    if (aiDuplicatePrompt) {
      const p = aiDuplicatePrompt;
      appendPhotoLog(p.thumb, p.hash);
      void runAIPhotoScan(p.base64, p.mimeType, p.hash);
    }
    setAiDuplicatePrompt(null);
  }, [aiDuplicatePrompt, appendPhotoLog, runAIPhotoScan]);

  const cancelDuplicatePhoto = useCallback(() => {
    setAiDuplicatePrompt(null);
    if (aiPhotoQueueTotalRef.current > 0) {
      aiPhotoQueueTotalRef.current = Math.max(
        0,
        aiPhotoQueueTotalRef.current - 1
      );
    }
    advancePhotoQueue();
  }, [advancePhotoQueue]);

  const cancelOfflineQueuedPhoto = useCallback(
    (hash: string) => {
      const beforeLen = aiOfflineQueueRef.current.length;
      aiOfflineQueueRef.current = aiOfflineQueueRef.current.filter(
        (p) => p.logEntry.hash !== hash
      );
      setAiPhotoLog((prev) => prev.filter((p) => p.hash !== hash));
      if (
        aiOfflineQueueRef.current.length < beforeLen &&
        aiPhotoQueueTotalRef.current > 0
      ) {
        aiPhotoQueueTotalRef.current = Math.max(
          0,
          aiPhotoQueueTotalRef.current - 1
        );
      }
      showToast('Photo cancel kar di gayi');
    },
    [showToast]
  );

  const updateAIReviewQty = useCallback((idx: number, val: number) => {
    const q = Math.max(0, isNaN(val) ? 0 : Math.round(val));
    setAiPendingChanges((prev) =>
      prev.map((c, i) =>
        i === idx ? { ...c, qty: q, accept: q <= 0 ? false : c.accept } : c
      )
    );
  }, []);

  const updateAIReviewAccept = useCallback((idx: number, accept: boolean) => {
    setAiPendingChanges((prev) =>
      prev.map((c, i) => {
        if (i !== idx) return c;
        const bumpedQty =
          accept && !c.crossed && (!c.qty || c.qty <= 0) ? 1 : c.qty;
        return { ...c, accept, qty: bumpedQty };
      })
    );
  }, []);

  const closeAIReviewModal = useCallback(() => {
    setAiReviewOpen(false);
    setAiPendingChanges([]);
    advancePhotoQueue();
  }, [advancePhotoQueue]);

  const applyAIChanges = useCallback(() => {
    const accepted = aiPendingChanges.filter((c) => c.accept);
    const snapshot: AILastSnapshotEntry[] = [];
    const currentItems = itemsRef.current;

    const updates = new Map<
      number,
      { checked: boolean; orderQty?: number }
    >();
    let applied = 0;

    for (const c of accepted) {
      const it = currentItems[c.idx];
      if (!it) continue;
      snapshot.push({
        idx: c.idx,
        name: it.name,
        prevChecked: it.checked,
        prevOrderQty: it.orderQty,
      });
      if (c.crossed) {
        updates.set(c.idx, { checked: false });
      } else if (c.qty !== null && c.qty > 0) {
        updates.set(c.idx, { checked: true, orderQty: c.qty });
      }
      applied++;
    }

    const next = currentItems.map((it, i) => {
      const u = updates.get(i);
      if (!u) return it;
      return {
        ...it,
        checked: u.checked,
        orderQty: u.orderQty !== undefined ? u.orderQty : it.orderQty,
      };
    });

    setItems(next);
    scheduleAutoSave(next);
    setAiReviewOpen(false);
    setAiPendingChanges([]);
    advancePhotoQueue();
    showToast(`${applied} medicine(s) update ho gayi photo ke hisaab se`);
    if (snapshot.length) showAIUndoButton(snapshot);
  }, [
    advancePhotoQueue,
    aiPendingChanges,
    scheduleAutoSave,
    showAIUndoButton,
    showToast,
  ]);

  const undoLastAIApply = useCallback(() => {
    const snap = aiLastSnapshotRef.current;
    if (!snap || !snap.length) {
      hideAIUndoButton();
      return;
    }
    setItems((prev) => {
      const next = [...prev];
      for (const s of snap) {
        const targetIdx =
          next[s.idx]?.name === s.name
            ? s.idx
            : next.findIndex((x) => x.name === s.name);
        if (targetIdx > -1) {
          next[targetIdx] = {
            ...next[targetIdx],
            checked: s.prevChecked,
            orderQty: s.prevOrderQty,
          };
        }
      }
      scheduleAutoSave(next);
      return next;
    });
    const count = snap.length;
    hideAIUndoButton();
    showToast(`${count} medicine(s) wapas pehle jaisi ho gayi`);
  }, [hideAIUndoButton, scheduleAutoSave, showToast]);

  const completedPages = useMemo(() => {
    const done = new Set<PageNumber>();
    if (data.length > 0 || items.length > 0) done.add(1);
    if (data.length > 0 && currentPage > 2) done.add(2);
    if (items.length > 0 && currentPage > 3) done.add(3);
    if (purRows.length > 0) done.add(5);
    return done;
  }, [currentPage, data.length, items.length, purRows.length]);

  const value: AppContextValue = {
    splashVisible,
    skipSplash,
    isUnlocked,
    unlockApp,
    lockApp,
    currentPage,
    goPage,
    completedPages,
    mobileNavOpen,
    setMobileNavOpen,
    data,
    items,
    fileName,
    orderMeta,
    setOrderMeta,
    blankMode,
    pf,
    setPf,
    orderSearch,
    setOrderSearch,
    groupByChecked,
    carryForwardTop,
    sortBySupplier,
    toggleGroupByChecked,
    toggleCarryForwardTop,
    toggleSortBySupplier,
    lowStockThreshold,
    setLowStockThreshold,
    stockSearch,
    setStockSearch,
    lowStockOnly,
    setLowStockOnly,
    loadStockData,
    loadImportedOrder,
    startBlankOrder,
    updateOrderItemCheck,
    updateOrderItemQty,
    updateOrderItemPri,
    updateOrderItemNotes,
    deleteOrderItem,
    setAllOrderChecked,
    resetOrderQuantities,
    addManualMedicine,
    clearBillMismatch,
    pendingDraft,
    resumeDraft,
    discardDraft,
    autoSaveBadge,
    staffName,
    setStaffName,
    historyMap,
    activityLog,
    histSearch,
    setHistSearch,
    histViewingDate,
    histViewingOrderNo,
    saveOrderToHistory,
    loadHistoryOrder,
    duplicateHistoryOrder,
    clearHistoryView,
    deleteHistoryOrder,
    compareModalOpen,
    openCompareModal: () => setCompareModalOpen(true),
    closeCompareModal: () => setCompareModalOpen(false),
    archiveModalOpen,
    openArchiveModal: () => setArchiveModalOpen(true),
    closeArchiveModal: () => setArchiveModalOpen(false),
    deleteArchivedOrders,
    backupAllDataFile,
    restorePendingData,
    stageRestoreBackupFile,
    confirmRestoreBackup,
    cancelRestoreBackup,
    purItems,
    purRows,
    purExtra,
    purFilter,
    setPurFilter,
    purSearch,
    setPurSearch,
    purGroupByBill,
    setPurGroupByBill,
    loadPurchaseData,
    changePurchaseStatus,
    resetPurchaseTracker,
    carryForwardNotReceived,
    carryForwardQueue,
    applySavedCarryForwardQueue,
    dismissCarryForwardQueue,
    pendingVersion,
    pendingCount,
    cfStaleThresholdDays,
    setCFStaleThresholdDays,
    cfModalOpen,
    cfModalTab,
    setCfModalTab,
    openCarryForwardModal: (tab = 'pending') => {
      setCfModalTab(tab);
      setCfModalOpen(true);
    },
    closeCarryForwardModal: () => setCfModalOpen(false),
    deleteCarryForwardEntry,
    deleteCarryForwardEntriesBulk,
    resetFrequencyLog,
    snapshotModalOpen,
    openSnapshotModal: () => setSnapshotModalOpen(true),
    closeSnapshotModal: () => setSnapshotModalOpen(false),
    jumpToHistoryTrigger,
    jumpToHistoryPanel: () => {
      setSnapshotModalOpen(false);
      setJumpToHistoryTrigger((v) => v + 1);
    },
    jumpToOrderTableTrigger,
    jumpToOrderTable: () => {
      setJumpToOrderTableTrigger((v) => v + 1);
    },
    suppliers,
    supplierNamesMap,
    refreshSuppliers,
    addSupplier,
    deleteSupplier,
    rowSupplierTargetIdx,
    openRowSupplierModal: (idx: number) => setRowSupplierTargetIdx(idx),
    closeRowSupplierModal: () => setRowSupplierTargetIdx(null),
    assignSupplierToRow,
    assignSupplierByNameToRow,
    clearSupplierFromRow,
    assignSupplierModalOpen,
    openAssignSupplierModal,
    closeAssignSupplierModal: () => setAssignSupplierModalOpen(false),
    assignSupplierToChecked,
    clearSupplierFromChecked,
    importPurchaseHistoryModalOpen,
    openImportPurchaseHistoryModal: () =>
      setImportPurchaseHistoryModalOpen(true),
    closeImportPurchaseHistoryModal: () =>
      setImportPurchaseHistoryModalOpen(false),
    importSupplierPurchaseFiles,
    resetSupplierHistoryData,
    pdfSortSupplierId,
    pdfSupplierSortModal,
    openPdfSupplierSortModal,
    closePdfSupplierSortModal,
    choosePdfSupplierSort,
    clearPdfSupplierSort,
    sendModalMode,
    openSendModal: (mode) => setSendModalMode(mode),
    closeSendModal: () => {
      setSendModalMode(null);
      setPendingSendSupplierId(null);
    },
    pendingSendSupplierId,
    selectSendSupplier,
    doSendWithScope,
    cancelSendScope: () => setPendingSendSupplierId(null),
    billLoading,
    billReviewOpen,
    billCandidates,
    billRedDotCount: billRedDotItems.length,
    scanBillFile,
    toggleBillCandidateAccept,
    applyBillScanRemovals,
    closeBillReviewModal: () => {
      setBillReviewOpen(false);
      setBillCandidates([]);
      setBillRedDotItems([]);
    },
    canUndoBillScan,
    undoBillScanRemoval,
    aiSettingsOpen,
    openAISettingsModal: () => {
      setAiKeyValue(getAIKey());
      setAiModelValue(getAIModel());
      setAiSettingsOpen(true);
    },
    closeAISettingsModal: () => setAiSettingsOpen(false),
    aiKeyValue,
    aiModelValue,
    saveAIConfig,
    aiLoading,
    aiPhotoLog,
    aiDuplicatePrompt,
    confirmDuplicatePhoto,
    cancelDuplicatePhoto,
    aiReviewOpen,
    aiPendingChanges,
    updateAIReviewQty,
    updateAIReviewAccept,
    applyAIChanges,
    closeAIReviewModal,
    canUndoAIScan,
    undoLastAIApply,
    handleAIPhotoFiles,
    cancelOfflineQueuedPhoto,
    netStatus,
    netRole,
    netHostCode,
    netHostHint,
    networkModalOpen,
    openNetworkModal: () => setNetworkModalOpen(true),
    closeNetworkModal: () => setNetworkModalOpen(false),
    netStartHost,
    netStartJoin,
    netDisconnect,
    newOrderModalOpen,
    openNewOrderModal: () => setNewOrderModalOpen(true),
    closeNewOrderModal: () => setNewOrderModalOpen(false),
    toastMessage,
    showToast,
    confirmDialog,
    setConfirmDialog,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
