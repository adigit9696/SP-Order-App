import React from 'react';
import {
  AutoSaveBanner,
  ConfirmModal,
  FloatingOverlays,
  NewOrderModal,
} from './components/Overlays';
import { CarryForwardModal } from './components/modals/CarryForwardModal';
import {
  ArchiveOrdersModal,
  CompareOrdersModal,
  RestoreBackupConfirmModal,
} from './components/modals/HistoryToolsModals';
import { NetworkModal } from './components/modals/NetworkModal';
import {
  AIDuplicateModal,
  AILoadingModal,
  AIReviewModal,
  AISettingsModal,
  BillLoadingModal,
  BillReviewModal,
} from './components/modals/ScanModals';
import { SnapshotModal } from './components/modals/SnapshotModal';
import {
  AssignSupplierModal,
  ImportPurchaseHistoryModal,
  PdfSupplierSortModal,
  RowSupplierModal,
  SendScopeModal,
  SendSupplierModal,
} from './components/modals/SupplierModals';
import { Sidebar } from './components/Sidebar';
import { SplashLockGate } from './components/SplashLockGate';
import { Topbar } from './components/Topbar';
import { AppProvider, useApp } from './context/AppContext';
import { FileUploadPage } from './pages/FileUploadPage';
import { FilterOrdersPage } from './pages/FilterOrdersPage';
import { OrderSheetPage } from './pages/OrderSheetPage';
import { PdfPrintPage } from './pages/PdfPrintPage';
import { PurchaseTrackerPage } from './pages/PurchaseTrackerPage';
import { StockReportPage } from './pages/StockReportPage';

const WorkspaceShell: React.FC = () => {
  const { currentPage } = useApp();

  return (
    <>
      <SplashLockGate />
      <div className="min-h-screen bg-[#F8FAFC] lg:pl-64 print-container">
        <Sidebar />
        <div className="flex min-h-screen flex-col">
          <Topbar />
          <AutoSaveBanner />
          <main className="flex-1 p-4 sm:p-6 lg:p-8">
            {currentPage === 1 && <FileUploadPage />}
            {currentPage === 2 && <StockReportPage />}
            {currentPage === 3 && <OrderSheetPage />}
            {currentPage === 4 && <PdfPrintPage />}
            {currentPage === 5 && <PurchaseTrackerPage />}
            {currentPage === 6 && <FilterOrdersPage />}
          </main>
        </div>
      </div>

      <NewOrderModal />
      <ConfirmModal />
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
      <FloatingOverlays />
    </>
  );
};

export function App() {
  return (
    <AppProvider>
      <WorkspaceShell />
    </AppProvider>
  );
}

export default App;
