import React, { useState, useRef } from 'react';
import { MetisSidebar } from './MetisSidebar';
import { MetisHeader } from './MetisHeader';
import { TooltipProvider } from '../ui/Tooltip';

interface MetisShellProps {
  children: React.ReactNode;
  isChatPage?: boolean;
}

export const MetisShell: React.FC<MetisShellProps> = ({
  children,
  isChatPage = false,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const handleOpenChange = (open: boolean) => {
    setSidebarOpen(open);
    if (!open) {
      // Return focus to menu button when drawer closes
      setTimeout(() => {
        menuButtonRef.current?.focus();
      }, 0);
    }
  };

  return (
    <TooltipProvider delayDuration={200}>
      <div className="metis-app bg-metis-page min-h-screen flex flex-col text-metis-text antialiased">
        {/* Skip to Content Accessible Link */}
        <a
          href="#metis-main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-metis-black focus:text-metis-white focus:text-xs focus:font-medium focus:rounded-lg metis-focus-ring"
        >
          Skip to content
        </a>

        {/* Sidebar: Fixed desktop aside + Radix Dialog mobile drawer */}
        <MetisSidebar
          isOpen={sidebarOpen}
          onOpenChange={handleOpenChange}
        />

        {/* Fixed Header */}
        <MetisHeader
          isMenuOpen={sidebarOpen}
          onMenuClick={() => setSidebarOpen(true)}
          menuButtonRef={menuButtonRef}
        />

        {/* Main Content Area */}
        <main
          id="metis-main-content"
          tabIndex={-1}
          className="lg:pl-[240px] pt-14 flex-1 flex flex-col min-w-0 focus:outline-none"
        >
          <div
            className={`w-full mx-auto p-8 flex-1 ${
              isChatPage ? 'max-w-[720px]' : 'max-w-[1200px]'
            }`}
          >
            {children}
          </div>
        </main>
      </div>
    </TooltipProvider>
  );
};
