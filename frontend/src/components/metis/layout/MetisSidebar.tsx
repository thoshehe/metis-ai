import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  Home,
  Calendar,
  Target,
  BarChart2,
  Brain,
  MessageSquare,
  Plus,
  Settings,
  LogOut,
  X,
} from 'lucide-react';
import { useShellData } from '../../../data/shell';

interface MetisSidebarProps {
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

interface NavItem {
  name: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
}

const navItems: NavItem[] = [
  { name: 'Home', path: '/', icon: Home },
  { name: 'Plan', path: '/plan', icon: Calendar },
  { name: 'Goals', path: '/goals', icon: Target },
  { name: 'Stats', path: '/stats', icon: BarChart2 },
  { name: 'What Metis learned', path: '/learned', icon: Brain },
  { name: 'AI Chat', path: '/chat', icon: MessageSquare },
];

interface SidebarContentProps {
  onNavClick?: () => void;
}

const SidebarContent: React.FC<SidebarContentProps> = ({ onNavClick }) => {
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useShellData();

  return (
    <div className="flex flex-col h-full justify-between font-metis-sans bg-metis-white select-none">
      {/* Top Header & Brand */}
      <div className="flex flex-col flex-1 overflow-y-auto">
        <div className="h-14 px-6 border-b border-metis-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-[17px] font-semibold text-metis-text tracking-tight">
              Metis •
            </span>
            <span className="text-xs font-medium text-metis-text-secondary bg-metis-surface-subtle border border-metis-border px-1.5 py-0.5 rounded-md font-metis-mono tabular-nums">
              V1.0
            </span>
          </div>

          {onNavClick && (
            <Dialog.Close asChild>
              <button
                type="button"
                className="lg:hidden p-1.5 text-metis-text-secondary hover:text-metis-text hover:bg-metis-surface-subtle rounded-lg transition-colors metis-focus-ring"
                aria-label="Close menu"
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          )}
        </div>

        {/* Action Button: + New task */}
        <div className="p-4 pb-2">
          <button
            type="button"
            onClick={() => {
              navigate('/new-task');
              if (onNavClick) onNavClick();
            }}
            className="w-full h-10 bg-metis-black hover:bg-metis-text-secondary text-metis-white rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors metis-focus-ring cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>+ New task</span>
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="px-3 py-2 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              onClick={onNavClick}
              className={({ isActive }) =>
                `relative flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                  isActive
                    ? 'bg-metis-surface-subtle text-metis-text font-semibold before:content-[\'\'] before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-[2px] before:bg-metis-black before:rounded-r'
                    : 'text-metis-text-secondary hover:text-metis-text hover:bg-metis-surface-subtle font-medium'
                } metis-focus-ring`
              }
            >
              <item.icon className="w-4 h-4 flex-shrink-0" />
              <span className="truncate">{item.name}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      {/* User Card with Accessible Dropdown Menu */}
      <div className="p-3 border-t border-metis-border">
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              className="w-full flex items-center justify-between p-2 rounded-lg hover:bg-metis-surface-subtle transition-colors cursor-pointer metis-focus-ring text-left"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-7 h-7 rounded-full bg-metis-black text-metis-white text-xs font-semibold flex items-center justify-center flex-shrink-0 font-metis-mono"
                  aria-hidden="true"
                >
                  {user.avatarText}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-metis-text truncate">{user.name}</p>
                  <p className="text-xs text-metis-text-secondary truncate">{user.plan}</p>
                </div>
              </div>
              <Settings aria-hidden="true" className="w-4 h-4 text-metis-text-secondary hover:text-metis-text flex-shrink-0 transition-colors" />
            </button>
          </DropdownMenu.Trigger>

          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              side="top"
              sideOffset={8}
              className="w-48 bg-metis-white border border-metis-border rounded-xl p-1 shadow-lg z-50 font-metis-sans focus:outline-none"
            >
              <DropdownMenu.Item
                onSelect={() => {
                  navigate('/settings');
                  if (onNavClick) onNavClick();
                }}
                className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-metis-text hover:bg-metis-surface-subtle rounded-lg cursor-pointer focus:bg-metis-surface-subtle focus:outline-none"
              >
                <Settings className="w-3.5 h-3.5 text-metis-text-secondary" />
                <span>Settings</span>
              </DropdownMenu.Item>

              {isAuthenticated && (
                <DropdownMenu.Item
                  onSelect={() => {
                    logout();
                    navigate('/auth');
                  }}
                  className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-metis-text hover:bg-metis-surface-subtle rounded-lg cursor-pointer focus:bg-metis-surface-subtle focus:outline-none"
                >
                  <LogOut className="w-3.5 h-3.5 text-metis-text-secondary" />
                  <span>Sign out</span>
                </DropdownMenu.Item>
              )}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </div>
  );
};

export const MetisSidebar: React.FC<MetisSidebarProps> = ({
  isOpen = false,
  onOpenChange,
}) => {
  return (
    <>
      {/* Desktop Fixed Sidebar (1024px and up) */}
      <aside
        id="metis-sidebar-desktop"
        className="hidden lg:flex fixed top-0 left-0 bottom-0 w-[240px] bg-metis-white border-r border-metis-border z-40 flex-col justify-between font-metis-sans"
      >
        <SidebarContent />
      </aside>

      {/* Mobile / Tablet Drawer (< 1024px) via Radix Dialog */}
      <Dialog.Root open={isOpen} onOpenChange={onOpenChange}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/40 z-50 lg:hidden transition-opacity duration-200" />
          <Dialog.Content
            id="metis-sidebar-mobile"
            className="fixed top-0 left-0 bottom-0 w-[240px] bg-metis-white border-r border-metis-border z-50 flex flex-col justify-between focus:outline-none lg:hidden shadow-2xl transition-transform duration-200"
            aria-describedby={undefined}
          >
            <Dialog.Title className="sr-only">Metis Navigation Menu</Dialog.Title>
            <SidebarContent onNavClick={() => onOpenChange?.(false)} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
};
