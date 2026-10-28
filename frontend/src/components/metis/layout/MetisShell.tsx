import React, { useState } from 'react';
import { MetisSidebar } from './MetisSidebar';
import { MetisHeader } from './MetisHeader';

interface MetisShellProps {
  children: React.ReactNode;
  isChatPage?: boolean;
}

export const MetisShell: React.FC<MetisShellProps> = ({
  children,
  isChatPage = false,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="metis-app bg-[#FAF9F9] min-h-screen flex flex-col text-[#1A1C1C] antialiased">
      {/* 240px Fixed Sidebar */}
      <MetisSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* 56px Fixed Top Header */}
      <MetisHeader onMenuClick={() => setSidebarOpen(true)} />

      {/* Main Content Area */}
      <main className="lg:pl-[240px] pt-14 flex-1 flex flex-col min-w-0">
        <div
          className={`w-full mx-auto p-8 flex-1 ${
            isChatPage ? 'max-w-[720px]' : 'max-w-[1200px]'
          }`}
        >
          {children}
        </div>
      </main>
    </div>
  );
};
