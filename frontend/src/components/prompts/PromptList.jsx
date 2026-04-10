import React from 'react';
import { AnimatePresence } from 'framer-motion';
import PromptCard from './PromptCard';
import { FileText, Plus } from 'lucide-react';

export default function PromptList({ prompts, viewMode, onPromptClick, onToggleFavorite, onCopy, onDuplicate, onDelete, onNewPrompt, loading }) {
  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="w-6 h-6 border-2 border-muted-foreground/30 border-t-foreground rounded-full animate-spin" />
      </div>
    );
  }

  if (!prompts || prompts.length === 0) {
    return (
      <div data-testid="empty-state" className="flex flex-col items-center justify-center py-24 px-8 text-center">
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

  if (viewMode === 'list') {
    return (
      <div data-testid="prompt-list-view" className="border rounded-xl overflow-hidden">
        <AnimatePresence mode="popLayout">
          {prompts.map(prompt => (
            <PromptCard
              key={prompt.id}
              prompt={prompt}
              viewMode="list"
              onClick={onPromptClick}
              onToggleFavorite={onToggleFavorite}
              onCopy={onCopy}
              onDuplicate={onDuplicate}
              onDelete={onDelete}
            />
          ))}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div data-testid="prompt-grid-view" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 stagger-children">
      <AnimatePresence mode="popLayout">
        {prompts.map(prompt => (
          <PromptCard
            key={prompt.id}
            prompt={prompt}
            viewMode="grid"
            onClick={onPromptClick}
            onToggleFavorite={onToggleFavorite}
            onCopy={onCopy}
            onDuplicate={onDuplicate}
            onDelete={onDelete}
          />
        ))}
      </AnimatePresence>
    </div>
  );
}
