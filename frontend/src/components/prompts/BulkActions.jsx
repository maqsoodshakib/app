import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Trash2, FolderOpen, Hash, Star, Share2 } from 'lucide-react';
import { useToast } from '@/contexts/ToastContext';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator, DropdownMenuLabel
} from '@/components/ui/dropdown-menu';
import * as api from '@/lib/api';

export default function BulkActions({
  selectedIds, categories, tags, onClear, onComplete
}) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const count = selectedIds.length;

  const handleBulkDelete = async () => {
    if (!window.confirm(`Delete ${count} prompt${count > 1 ? 's' : ''}? This cannot be undone.`)) return;
    setLoading(true);
    try {
      await api.bulkDeletePrompts(selectedIds);
      toast.success(`Deleted ${count} prompt${count > 1 ? 's' : ''}`);
      onComplete();
    } catch {
      toast.error('Failed to delete prompts');
    } finally {
      setLoading(false);
    }
  };

  const handleBulkMove = async (categoryId) => {
    setLoading(true);
    try {
      await api.bulkMovePrompts(selectedIds, categoryId === 'none' ? null : categoryId);
      const cat = categories.find(c => c.id === categoryId);
      toast.success(`Moved ${count} prompt${count > 1 ? 's' : ''} to ${cat?.name || 'Uncategorized'}`);
      onComplete();
    } catch {
      toast.error('Failed to move prompts');
    } finally {
      setLoading(false);
    }
  };

  const handleBulkTag = async (tagId) => {
    setLoading(true);
    try {
      await api.bulkTagPrompts(selectedIds, [tagId]);
      const tag = tags.find(t => t.id === tagId);
      toast.success(`Tagged ${count} prompt${count > 1 ? 's' : ''} with #${tag?.name}`);
      onComplete();
    } catch {
      toast.error('Failed to tag prompts');
    } finally {
      setLoading(false);
    }
  };

  const handleBulkFavorite = async () => {
    setLoading(true);
    try {
      await api.bulkFavoritePrompts(selectedIds);
      toast.success(`Favorited ${count} prompt${count > 1 ? 's' : ''}`);
      onComplete();
    } catch {
      toast.error('Failed to favorite prompts');
    } finally {
      setLoading(false);
    }
  };

  const handleShare = async () => {
    try {
      const text = `I've selected ${count} prompt${count > 1 ? 's' : ''} from Musalas Prompt`;
      if (navigator.share) {
        await navigator.share({ title: 'Musalas Prompt', text });
      } else {
        await navigator.clipboard.writeText(text);
        toast.success('Share text copied to clipboard');
      }
    } catch {
      toast.info('Sharing cancelled');
    }
  };

  if (count === 0) return null;

  return (
    <AnimatePresence>
      <motion.div
        data-testid="bulk-actions-bar"
        initial={{ y: 60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 60, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
        className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-background/95 backdrop-blur-xl border shadow-lg"
      >
        <span className="text-sm font-medium tabular-nums mr-2" data-testid="bulk-count">
          {count} selected
        </span>

        {/* Move to category */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              data-testid="bulk-move-btn"
              disabled={loading}
              className="h-8 px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 hover:bg-muted transition-colors disabled:opacity-50"
            >
              <FolderOpen className="w-3.5 h-3.5" /> Move
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="center" className="w-44">
            <DropdownMenuLabel className="text-xs">Move to category</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => handleBulkMove('none')} data-testid="bulk-move-uncategorized">
              Uncategorized
            </DropdownMenuItem>
            {categories.map(cat => (
              <DropdownMenuItem key={cat.id} onClick={() => handleBulkMove(cat.id)} data-testid={`bulk-move-${cat.id}`}>
                <div className="w-2 h-2 rounded-full mr-2" style={{ backgroundColor: cat.color }} />
                {cat.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Add tag */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              data-testid="bulk-tag-btn"
              disabled={loading}
              className="h-8 px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 hover:bg-muted transition-colors disabled:opacity-50"
            >
              <Hash className="w-3.5 h-3.5" /> Tag
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="center" className="w-44">
            <DropdownMenuLabel className="text-xs">Add tag</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {tags.map(tag => (
              <DropdownMenuItem key={tag.id} onClick={() => handleBulkTag(tag.id)} data-testid={`bulk-tag-${tag.id}`}>
                <Hash className="w-3 h-3 mr-2" style={{ color: tag.color }} />
                {tag.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Favorite */}
        <button
          data-testid="bulk-favorite-btn"
          onClick={handleBulkFavorite}
          disabled={loading}
          className="h-8 px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 hover:bg-muted transition-colors disabled:opacity-50"
        >
          <Star className="w-3.5 h-3.5" /> Favorite
        </button>

        {/* Share */}
        <button
          data-testid="bulk-share-btn"
          onClick={handleShare}
          disabled={loading}
          className="h-8 px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 hover:bg-muted transition-colors disabled:opacity-50"
        >
          <Share2 className="w-3.5 h-3.5" /> Share
        </button>

        {/* Delete */}
        <button
          data-testid="bulk-delete-btn"
          onClick={handleBulkDelete}
          disabled={loading}
          className="h-8 px-3 rounded-lg border border-red-500/20 text-red-500 text-xs font-medium flex items-center gap-1.5 hover:bg-red-500/10 transition-colors disabled:opacity-50"
        >
          <Trash2 className="w-3.5 h-3.5" /> Delete
        </button>

        {/* Clear selection */}
        <button
          data-testid="bulk-clear-btn"
          onClick={onClear}
          className="h-8 w-8 rounded-lg flex items-center justify-center hover:bg-muted transition-colors ml-1"
        >
          <X className="w-4 h-4 text-muted-foreground" />
        </button>
      </motion.div>
    </AnimatePresence>
  );
}
