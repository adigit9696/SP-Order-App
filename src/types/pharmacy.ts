export type Priority = 'I' | 'M' | 'R';

export type PageNumber = 1 | 2 | 3 | 4 | 5 | 6;

export type PriorityFilter = 'all' | Priority;

export interface StockRecord {
  name: string;
  packing: string;
  purQty: number;
  saleQty: number;
  clsgQty: number;
  rawPur: string;
  rawSale: string;
  rawClsg: string;
}

export interface OrderItem {
  name: string;
  packing: string;
  sold: string;
  stock: string;
  orderQty: number;
  orderUnit: 'strips';
  pri: Priority;
  checked: boolean;
  notes: string;
  carriedForward?: boolean;
  carried?: boolean;
  supplier?: string;
  billMismatch?: boolean;
}

export interface OrderDraft {
  savedAt: number;
  fileName: string;
  blankMode: boolean;
  items: OrderItem[];
}

export interface OrderHistoryRecord {
  orderNo: number;
  items: Omit<OrderItem, 'orderUnit'>[];
  savedAt: string;
  fileName: string;
  total: number;
  count: number;
}

export type OrderHistoryMap = Record<string, OrderHistoryRecord[]>;

export interface ActivityLogEntry {
  staffName: string;
  date: string;
  action: string;
  itemCount: number;
}

export type PurchaseStatusClass =
  | 'row-received'
  | 'row-partial'
  | 'row-pending'
  | 'row-review';

export type PurchaseStatusLabel =
  | 'Received'
  | 'Partial'
  | 'Not Received'
  | 'Review';

export type PurchaseMatchType = 'exact' | 'truncated' | 'review' | 'none';

export type PurchaseFilterKey =
  | 'all'
  | 'received'
  | 'partial'
  | 'pending'
  | 'review'
  | 'extra';

export interface PurchaseItem {
  name: string;
  normKey: string;
  qty: number;
  paid: number;
  free: number;
  bills: string[];
}

export type ExtraPurchaseItem = PurchaseItem;

export interface PurchaseRow {
  name: string;
  stock: string;
  ordQty: number;
  recQty: number;
  freeQty: number;
  diff: number;
  status: PurchaseStatusLabel;
  cls: PurchaseStatusClass;
  billRef: string;
  matchType: PurchaseMatchType;
  reviewName: string | null;
  reviewScore: number | null;
}

export interface CarryForwardItem {
  name: string;
  stock: string;
  ordQty: number;
  notes?: string;
}

export interface CarryForwardQueue {
  createdAt: number;
  items: CarryForwardItem[];
}

export interface PendingEntry {
  since: string;
  ordQty: number;
}

export interface NotReceivedLogEntry {
  count: number;
  lastDate: string | null;
}

export interface Supplier {
  id: string;
  name: string;
  whatsapp: string;
  email: string;
}

export type SupplierHistoryMap = Record<string, Record<string, number>>;

export interface PhotoLogEntry {
  label: string;
  thumb: string;
  hash: string;
  status: 'done' | 'offline' | 'waiting' | 'retrying' | 'failed';
  waitSec?: number;
}

export interface AIPendingChange {
  idx: number;
  name: string;
  crossed: boolean;
  qty: number | null;
  uncertain: boolean;
  accept: boolean;
}

export interface BillMatchCandidate {
  item: OrderItem;
  name: string;
  line: string;
  score: number;
  accept: boolean;
}

export interface BillRedDotItem {
  item: OrderItem;
  line: string;
}

export type NetStatus = 'idle' | 'waiting' | 'connected' | 'disconnected';

export interface OrderSortOptions {
  carryForwardTop: boolean;
  groupByChecked: boolean;
  sortBySupplier: boolean;
  supplierNames?: Record<string, string>;
}
