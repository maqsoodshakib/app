import React, { useMemo, useRef, useCallback, useEffect, useState } from 'react';
import { List } from 'react-window';
import { AnimatePresence } from 'framer-motion';
import PromptCard from './PromptCard';
import { FileText, Plus, CheckSquare, Square } from 'lucide-react';

const GRID_ROW_HEIGHT = 260;
const LIST_ROW_HEIGHT = 60;
const GRID_GAP = 16;

function useContainerSize(ref) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(entries => {
      const entry = entries[0];
      if (entry) {
        setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
      }
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

function getColumnCount(width) {
  if (width >= 1280) return 3;
  if (width >= 768) return 2;
  return 1;
}

export default function PromptList({
  prompts, viewMode, onPromptClick, onToggleFavorite, onCopy, onDuplicate, onDelete, onNewPrompt, loading,
  selectedIds = [], onToggleSelect, selectionMode
}) {
  const containerRef = useRef(null);
  const { width, height } = useContainerSize(containerRef);
  const colCount = useMemo(() => getColumnCount(width), [width]);

  // Group prompts into rows for grid view
  const gridRows = useMemo(() => {
    if (viewMode !== 'grid') return [];
    const rows = [];
    for (let i = 0; i < prompts.length; i += colCount) {
      rows.push(prompts.slice(i, i + colCount));
    }
    return rows;
  }, [prompts, colCount, viewMode]);

  const GridRow = useCallback(({ index, style }) => {
    const row = gridRows[index];
    if (!row) return null;
    return (
      <div style={{ ...style, paddingBottom: GRID_GAP }} className="flex gap-4">
        {row.map(prompt => (
          <div key={prompt.id} style={{ flex: `0 0 calc(${100 / colCount}% - ${(GRID_GAP * (colCount - 1)) / colCount}px)` }}>
            <PromptCard
              prompt={prompt}
              viewMode="grid"
              onClick={onPromptClick}
              onToggleFavorite={onToggleFavorite}
              onDuplicate={onDuplicate}
              onDelete={onDelete}
              selectionMode={selectionMode}
              isSelected={selectedIds.includes(prompt.id)}
              onToggleSelect={onToggleSelect}
            />
          </div>
        ))}
        {/* Fill empty slots */}
        {Array.from({ length: colCount - row.length }).map((_, i) => (
          <div key={`empty-${i}`} style={{ flex: `0 0 calc(${100 / colCount}% - ${(GRID_GAP * (colCount - 1)) / colCount}px)` }} />
        ))}
      </div>
    );
  }, [gridRows, colCount, onPromptClick, onToggleFavorite, onDuplicate, onDelete, selectionMode, selectedIds, onToggleSelect]);

  const ListRow = useCallback(({ index, style }) => {
    const prompt = prompts[index];
    if (!prompt) return null;
    return (
      <div style={style}>
        <PromptCard
          prompt={prompt}
          viewMode="list"
          onClick={onPromptClick}
          onToggleFavorite={onToggleFavorite}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
          selectionMode={selectionMode}
          isSelected={selectedIds.includes(prompt.id)}
          onToggleSelect={onToggleSelect}
        />
      </div>
    );
  }, [prompts, onPromptClick, onToggleFavorite, onDuplicate, onDelete, selectionMode, selectedIds, onToggleSelect]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24" ref={containerRef}>
        <div className="w-6 h-6 border-2 border-muted-foreground/30 border-t-foreground rounded-full animate-spin" />
      </div>
    );
  }

  if (!prompts || prompts.length === 0) {
    return (
      <div data-testid="empty-state" className="flex flex-col items-center justify-center py-24 px-8 text-center" ref={containerRef}>
        <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mb-6">
          <FileText className="w-7 h-7 text-muted-foreground" />
        </div>
        <h3 className="text-lg font-semibold mb-2" style={{ fontFamily: 'var(--font-heading)' }}>No prompts found</h3>
        <p className="text-sm text-muted-foreground mb-6 max-w-sm">
          Create your first prompt to get started building your collection.
        </p>
        <button
          data-testid="empty-state-new-prompt-btn"
          onClick={onNewPrompt}
          className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--color-accent)] text-white font-medium text-sm hover:brightness-110 active:scale-[0.98] transition-all"
        >
          <Plus className="w-4 h-4" />
          Create Prompt
        </button>
      </div>
    );
  }

  // Use virtual scrolling for large lists (50+), normal render for small
  const useVirtualScroll = prompts.length >= 50;

  if (viewMode === 'list' && useVirtualScroll) {
    return (
      <div ref={containerRef} data-testid="prompt-list-view" className="border rounded-xl overflow-hidden" style={{ height: height || 'calc(100vh - 200px)' }}>
        <List
          height={Math.max(height - 20, 400)}
          itemCount={prompts.length}
          itemSize={LIST_ROW_HEIGHT}
          width="100%"
          overscanCount={10}
        >
          {ListRow}
        </List>
      </div>
    );
  }

  if (viewMode === 'list') {
    return (
      <div ref={containerRef} data-testid="prompt-list-view" className="border rounded-xl overflow-hidden">
        {prompts.map(prompt => (
          <PromptCard
            key={prompt.id}
            prompt={prompt}
            viewMode="list"
            onClick={onPromptClick}
            onToggleFavorite={onToggleFavorite}
            onDuplicate={onDuplicate}
            onDelete={onDelete}
            selectionMode={selectionMode}
            isSelected={selectedIds.includes(prompt.id)}
            onToggleSelect={onToggleSelect}
          />
        ))}
      </div>
    );
  }

  if (useVirtualScroll) {
    return (
      <div ref={containerRef} data-testid="prompt-grid-view" style={{ height: height || 'calc(100vh - 200px)' }}>
        <List
          height={Math.max(height - 20, 400)}
          itemCount={gridRows.length}
          itemSize={GRID_ROW_HEIGHT + GRID_GAP}
          width="100%"
          overscanCount={5}
        >
          {GridRow}
        </List>
      </div>
    );
  }

  return (
    <div ref={containerRef} data-testid="prompt-grid-view" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 stagger-children">
      <AnimatePresence mode="popLayout">
        {prompts.map(prompt => (
          <PromptCard
            key={prompt.id}
            prompt={prompt}
            viewMode="grid"
            onClick={onPromptClick}
            onToggleFavorite={onToggleFavorite}
            onDuplicate={onDuplicate}
            onDelete={onDelete}
            selectionMode={selectionMode}
            isSelected={selectedIds.includes(prompt.id)}
            onToggleSelect={onToggleSelect}
          />
        ))}
      </AnimatePresence>
    </div>
  );
}
