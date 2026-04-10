import React, { useState, memo } from 'react';
import { motion } from 'framer-motion';
import { Star, Copy, Check, MoreHorizontal, Trash2, Copy as CopyIcon, Hash, CheckSquare, Square } from 'lucide-react';
import { useToast } from '@/contexts/ToastContext';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator
} from '@/components/ui/dropdown-menu';

const PromptCard = memo(function PromptCard({ prompt, onClick, onToggleFavorite, onDuplicate, onDelete, viewMode, selectionMode, isSelected, onToggleSelect }) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const handleCopy = async (e) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(prompt.content);
      setCopied(true);
      toast.success('Copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy');
    }
  };

  const handleFavorite = (e) => {
    e.stopPropagation();
    onToggleFavorite(prompt.id);
  };

  const handleSelect = (e) => {
    e.stopPropagation();
    onToggleSelect?.(prompt.id);
  };

  const handleClick = () => {
    if (selectionMode) {
      onToggleSelect?.(prompt.id);
    } else {
      onClick(prompt);
    }
  };

  if (viewMode === 'list') {
    return (
      <div
        data-testid={`prompt-card-${prompt.id}`}
        onClick={handleClick}
        className={`group flex items-center gap-4 px-5 py-3.5 border-b cursor-pointer transition-colors ${
          isSelected ? 'bg-[var(--color-accent)]/5 border-l-2 border-l-[var(--color-accent)]' : 'hover:bg-muted/50'
        }`}
      >
        {/* Checkbox */}
        <button
          data-testid={`select-btn-${prompt.id}`}
          onClick={handleSelect}
          className="shrink-0"
        >
          {isSelected ? (
            <CheckSquare className="w-4 h-4 text-[var(--color-accent)]" />
          ) : (
            <Square className={`w-4 h-4 transition-colors ${selectionMode ? 'text-muted-foreground' : 'text-muted-foreground/30 opacity-0 group-hover:opacity-100'}`} />
          )}
        </button>

        <button
          data-testid={`favorite-btn-${prompt.id}`}
          onClick={handleFavorite}
          className="shrink-0"
        >
          <Star className={`w-4 h-4 transition-colors ${prompt.is_favorite ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground hover:text-amber-400'}`} />
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold truncate">{prompt.title}</h3>
            {prompt.category && (
              <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-medium" style={{ backgroundColor: `${prompt.category.color}15`, color: prompt.category.color }}>
                {prompt.category.name}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground truncate mt-0.5">{prompt.content}</p>
        </div>
        <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
          <button data-testid={`copy-btn-${prompt.id}`} onClick={handleCopy} className="p-1.5 rounded-md hover:bg-muted transition-colors">
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button data-testid={`more-btn-${prompt.id}`} onClick={(e) => e.stopPropagation()} className="p-1.5 rounded-md hover:bg-muted transition-colors">
                <MoreHorizontal className="w-3.5 h-3.5 text-muted-foreground" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onDuplicate(prompt.id); }} data-testid={`duplicate-btn-${prompt.id}`}>
                <CopyIcon className="w-3.5 h-3.5 mr-2" /> Duplicate
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onDelete(prompt.id); }} className="text-red-500" data-testid={`delete-btn-${prompt.id}`}>
                <Trash2 className="w-3.5 h-3.5 mr-2" /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    );
  }

  // Grid mode
  return (
    <motion.div
      data-testid={`prompt-card-${prompt.id}`}
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      whileHover={!selectionMode ? { y: -4, transition: { type: 'spring', stiffness: 400, damping: 25 } } : undefined}
      onClick={handleClick}
      className={`group relative flex flex-col justify-between rounded-xl border bg-card p-5 shadow-sm cursor-pointer transition-shadow overflow-hidden min-h-[220px] ${
        isSelected ? 'ring-2 ring-[var(--color-accent)] border-[var(--color-accent)]/30 shadow-[0_0_12px_rgba(59,130,246,0.15)]' : 'hover:shadow-lg hover:border-primary/20'
      }`}
    >
      {/* Selection checkbox - top left */}
      <button
        data-testid={`select-btn-${prompt.id}`}
        onClick={handleSelect}
        className={`absolute top-3 left-3 z-10 transition-opacity ${
          isSelected || selectionMode ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
        }`}
      >
        {isSelected ? (
          <CheckSquare className="w-4.5 h-4.5 text-[var(--color-accent)]" />
        ) : (
          <Square className="w-4.5 h-4.5 text-muted-foreground/50" />
        )}
      </button>

      {/* Actions - top right */}
      <div className="absolute top-3 right-3 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-10">
        <button data-testid={`copy-btn-${prompt.id}`} onClick={handleCopy} className="p-1.5 rounded-md bg-background/80 backdrop-blur-sm border hover:bg-muted transition-colors">
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button data-testid={`more-btn-${prompt.id}`} onClick={(e) => e.stopPropagation()} className="p-1.5 rounded-md bg-background/80 backdrop-blur-sm border hover:bg-muted transition-colors">
              <MoreHorizontal className="w-3.5 h-3.5 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onDuplicate(prompt.id); }} data-testid={`duplicate-btn-${prompt.id}`}>
              <CopyIcon className="w-3.5 h-3.5 mr-2" /> Duplicate
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onDelete(prompt.id); }} className="text-red-500" data-testid={`delete-btn-${prompt.id}`}>
              <Trash2 className="w-3.5 h-3.5 mr-2" /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Content */}
      <div className="space-y-3">
        <div className="flex items-start gap-2 pr-16 pl-6">
          <h3 className="text-base font-semibold tracking-tight line-clamp-2 leading-snug" style={{ fontFamily: 'var(--font-heading)' }}>
            {prompt.title}
          </h3>
        </div>

        {prompt.category && (
          <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-medium ml-6" style={{ backgroundColor: `${prompt.category.color}15`, color: prompt.category.color }}>
            {prompt.category.name}
          </span>
        )}

        <div className="content-fade">
          <p className="text-xs text-muted-foreground font-mono line-clamp-3 leading-relaxed bg-muted/30 p-2.5 rounded-md">
            {prompt.content}
          </p>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between mt-4 pt-3 border-t border-border/50">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(prompt.tags || []).slice(0, 2).map(tag => (
            <span key={tag.id} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px]" style={{ backgroundColor: `${tag.color}10`, color: tag.color }}>
              <Hash className="w-2.5 h-2.5" />
              {tag.name}
            </span>
          ))}
          {(prompt.tags || []).length > 2 && (
            <span className="text-[10px] text-muted-foreground">+{prompt.tags.length - 2}</span>
          )}
        </div>
        <button data-testid={`favorite-btn-${prompt.id}`} onClick={handleFavorite}>
          <motion.div whileTap={{ scale: 1.3 }} transition={{ duration: 0.2 }}>
            <Star className={`w-4 h-4 transition-colors ${prompt.is_favorite ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/40 hover:text-amber-400'}`} />
          </motion.div>
        </button>
      </div>
    </motion.div>
  );
});

export default PromptCard;
