import React from 'react';
import { Outlet } from 'react-router-dom';

// Authenticated routes share a content-only shell. The global mobile dock
// already reserves its own safe-area space in index.css; no marketing footer.
export default function FinancialPageLayout() {
  return (
    <div className='flex min-h-[calc(100dvh-4.5rem)] min-w-0 flex-col bg-slate-50 dark:bg-gray-900'>
      <div className='min-w-0 flex-1'>
        <Outlet />
      </div>
    </div>
  );
}
