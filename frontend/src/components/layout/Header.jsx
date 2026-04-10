import React from 'react';
import { Search, Plus, Sun, Moon, LayoutGrid, List, ArrowDownAZ, Clock, Star, Download } from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator, DropdownMenuLabel
} from '@/components/ui/dropdown-menu';

export default function Header({
  onSearchOpen, onNewPrompt, onExport,
  viewMode, setViewMode,
  sortBy, setSortBy
}) {
  const { theme, toggleTheme } = useTheme();

  const sortOptions = [
    { value: 'updated_at', label: 'Last Modified', icon: <Clock className="w-3.5 h-3.5" /> },
    { value: 'created_at', label: 'Date Created', icon: <Clock className="w-3.5 h-3.5" /> },
    { value: 'title', label: 'Title A-Z', icon: <ArrowDownAZ className="w-3.5 h-3.5" /> },
  ];

  return (
    <header data-testid="app-header" className="h-16 border-b bg-background/80 backdrop-blur-xl sticky top-0 z-30 flex items-center px-6 gap-4">
      {/* Search */}
      <button
        data-testid="search-trigger-btn"
        onClick={onSearchOpen}
        className="flex items-center gap-3 h-9 px-4 rounded-lg border bg-muted/50 text-muted-foreground text-sm hover:bg-muted transition-colors flex-1 max-w-md"
      >
        <Search className="w-4 h-4 shrink-0" />
        <span className="flex-1 text-left">Search prompts...</span>
        <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-background border text-[10px] font-mono text-muted-foreground">
          <span className="text-xs">Cmd</span>K
        </kbd>
      </button>

      {/* Right Side */}
      <div className="flex items-center gap-1.5 ml-auto">
        {/* View Toggle */}
        <div className="flex items-center border rounded-lg p-0.5">
          <button
            data-testid="view-grid-btn"
            onClick={() => setViewMode('grid')}
            className={`p-1.5 rounded-md transition-colors ${viewMode === 'grid' ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            data-testid="view-list-btn"
            onClick={() => setViewMode('list')}
            className={`p-1.5 rounded-md transition-colors ${viewMode === 'list' ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
          >
            <List className="w-4 h-4" />
          </button>
        </div>

        {/* Sort */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button data-testid="sort-dropdown-btn" className="h-8 px-2.5 rounded-lg border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors flex items-center gap-1.5 text-sm">
              <ArrowDownAZ className="w-4 h-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuLabel className="text-xs">Sort by</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {sortOptions.map(opt => (
              <DropdownMenuItem
                key={opt.value}
                data-testid={`sort-option-${opt.value}`}
                onClick={() => setSortBy(opt.value)}
                className={sortBy === opt.value ? 'bg-accent' : ''}
              >
                {opt.icon}
                <span className="ml-2">{opt.label}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Export */}
        <button
          data-testid="export-btn"
          onClick={onExport}
          className="h-8 px-2.5 rounded-lg border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
        >
          <Download className="w-4 h-4" />
        </button>

        {/* Theme Toggle */}
        <button
          data-testid="theme-toggle-btn"
          onClick={toggleTheme}
          className="h-8 w-8 rounded-lg border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors flex items-center justify-center"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* New Prompt */}
        <button
          data-testid="new-prompt-header-btn"
          onClick={onNewPrompt}
          className="h-8 px-3.5 rounded-lg bg-[var(--color-accent)] text-white font-medium text-sm hover:brightness-110 active:scale-[0.98] transition-all flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          <span className="hidden sm:inline">New Prompt</span>
        </button>
      </div>
    </header>
  );
}
