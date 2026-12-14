import React, { Suspense, lazy } from 'react';
import { AutoSaveBanner, ConfirmModal, FloatingOverlays, NewOrderModal } from './components/Overlays';
import { Sidebar } from './components/Sidebar';
import { SplashLockGate } from './components/SplashLockGate';
import { Topbar } from './components/Topbar';
import { AppProvider, useApp } from './context/AppContext';
import { SidebarProvider, useSidebar } from './context/SidebarContext';
import { FileUploadPage } from './pages/FileUploadPage';

const StockReportPage = lazy(() =>
  import('./pages/StockReportPage').then((m) => ({ default: m.StockReportPage }))
);
const OrderSheetPage = lazy(() =>
  import('./pages/OrderSheetPage').then((m) => ({ default: m.OrderSheetPage }))
);
const PdfPrintPage = lazy(() =>
  import('./pages/PdfPrintPage').then((m) => ({ default: m.PdfPrintPage }))
);
const PurchaseTrackerPage = lazy(() =>
  import('./pages/PurchaseTrackerPage').then((m) => ({
    default: m.PurchaseTrackerPage,
  }))
);
const FilterOrdersPage = lazy(() =>
  import('./pages/FilterOrdersPage').then((m) => ({
    default: m.FilterOrdersPage,
  }))
);

const NetworkModal = lazy(() =>
  import('./components/modals/NetworkModal').then((m) => ({
    default: m.NetworkModal,
  }))
);
const CarryForwardModal = lazy(() =>
  import('./components/modals/CarryForwardModal').then((m) => ({
    default: m.CarryForwardModal,
  }))
);
const SnapshotModal = lazy(() =>
  import('./components/modals/SnapshotModal').then((m) => ({
    default: m.SnapshotModal,
  }))
);
const AssignSupplierModal = lazy(() =>
  import('./components/modals/SupplierModals').then((m) => ({
    default: m.AssignSupplierModal,
  }))
);
const RowSupplierModal = lazy(() =>
  import('./components/modals/SupplierModals').then((m) => ({
    default: m.RowSupplierModal,
  }))
);
const ImportPurchaseHistoryModal = lazy(() =>
  import('./components/modals/SupplierModals').then((m) => ({
    default: m.ImportPurchaseHistoryModal,
  }))
);
const PdfSupplierSortModal = lazy(() =>
  import('./components/modals/SupplierModals').then((m) => ({
    default: m.PdfSupplierSortModal,
  }))
);
const SendSupplierModal = lazy(() =>
  import('./components/modals/SupplierModals').then((m) => ({
    default: m.SendSupplierModal,
  }))
);
const SendScopeModal = lazy(() =>
  import('./components/modals/SupplierModals').then((m) => ({
    default: m.SendScopeModal,
  }))
);
const CompareOrdersModal = lazy(() =>
  import('./components/modals/HistoryToolsModals').then((m) => ({
    default: m.CompareOrdersModal,
  }))
);
const ArchiveOrdersModal = lazy(() =>
  import('./components/modals/HistoryToolsModals').then((m) => ({
    default: m.ArchiveOrdersModal,
  }))
);
const RestoreBackupConfirmModal = lazy(() =>
  import('./components/modals/HistoryToolsModals').then((m) => ({
    default: m.RestoreBackupConfirmModal,
  }))
);
const AISettingsModal = lazy(() =>
  import('./components/modals/ScanModals').then((m) => ({
    default: m.AISettingsModal,
  }))
);
const AILoadingModal = lazy(() =>
  import('./components/modals/ScanModals').then((m) => ({
    default: m.AILoadingModal,
  }))
);
const AIReviewModal = lazy(() =>
  import('./components/modals/ScanModals').then((m) => ({
    default: m.AIReviewModal,
  }))
);
const AIDuplicateModal = lazy(() =>
  import('./components/modals/ScanModals').then((m) => ({
    default: m.AIDuplicateModal,
  }))
);
const BillLoadingModal = lazy(() =>
  import('./components/modals/ScanModals').then((m) => ({
    default: m.BillLoadingModal,
  }))
);
const BillReviewModal = lazy(() =>
  import('./components/modals/ScanModals').then((m) => ({
    default: m.BillReviewModal,
  }))
);

const PageFallback: React.FC = () => (
  <div className="flex min-h-[260px] items-center justify-center">
    <div className="rounded-xl border border-[#E2E8F0] bg-white px-5 py-3 text-xs font-semibold text-[#0F766E] shadow-card">
      Loading view…
    </div>
  </div>
);

const WorkspaceFrame: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { sidebarCollapsed } = useSidebar();

  return (
    <div
      className={`min-h-screen bg-[#EFF6F3] print-container ${
        sidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-64'
      }`}
    >
      <Sidebar />
      <div className="flex min-h-screen flex-col">
        <Topbar />
        <AutoSaveBanner />
        <main className="flex-1 p-4 sm:p-6 lg:p-7">{children}</main>
      </div>
    </div>
  );
};

const WorkspaceShell: React.FC = () => {
  const { currentPage, splashVisible, isUnlocked } = useApp();

  // Keep startup DOM lightweight on Windows 7 Pentium PCs until unlocked
  if (splashVisible || !isUnlocked) {
    return <SplashLockGate />;
  }

  return (
    <>
      <WorkspaceFrame>
        <Suspense fallback={<PageFallback />}>
          <div key={currentPage} className="animate-page-in">
            {currentPage === 1 && <FileUploadPage />}
            {currentPage === 2 && <StockReportPage />}
            {currentPage === 3 && <OrderSheetPage />}
            {currentPage === 4 && <PdfPrintPage />}
            {currentPage === 5 && <PurchaseTrackerPage />}
            {currentPage === 6 && <FilterOrdersPage />}
          </div>
        </Suspense>
      </WorkspaceFrame>

      <NewOrderModal />
      <Suspense fallback={null}>
        <NetworkModal />
        <CarryForwardModal />
        <SnapshotModal />
        <AssignSupplierModal />
        <RowSupplierModal />
        <ImportPurchaseHistoryModal />
        <PdfSupplierSortModal />
        <SendSupplierModal />
        <SendScopeModal />
        <CompareOrdersModal />
        <ArchiveOrdersModal />
        <RestoreBackupConfirmModal />
        <AISettingsModal />
        <AILoadingModal />
        <AIReviewModal />
        <AIDuplicateModal />
        <BillLoadingModal />
        <BillReviewModal />
      </Suspense>
      <ConfirmModal />
      <FloatingOverlays />
    </>
  );
};

export function App() {
  return (
    <SidebarProvider>
      <AppProvider>
        <WorkspaceShell />
      </AppProvider>
    </SidebarProvider>
  );
}

export default App;
