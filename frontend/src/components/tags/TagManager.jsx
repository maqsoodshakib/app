import React, { useState } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Trash2, Plus, Hash } from 'lucide-react';
import { useToast } from '@/contexts/ToastContext';

const TAG_COLORS = [
  '#10B981', '#8B5CF6', '#F59E0B', '#3B82F6', '#EC4899',
  '#EF4444', '#06B6D4', '#F97316', '#6366F1', '#14B8A6',
  '#A855F7', '#EAB308'
];

export default function TagManager({ open, onOpenChange, tags, onCreate, onDelete }) {
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [color, setColor] = useState('#8B5CF6');

  const handleCreate = async () => {
    if (!name.trim()) {
      toast.warning('Tag name is required');
      return;
    }
    try {
      await onCreate({ name: name.trim(), color });
      setName('');
      toast.success('Tag created!');
    } catch {
      toast.error('Failed to create tag');
    }
  };

  const handleDelete = async (tagId) => {
    try {
      await onDelete(tagId);
      toast.success('Tag deleted');
    } catch {
      toast.error('Failed to delete tag');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" data-testid="tag-manager-modal">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: 'var(--font-heading)' }}>Manage Tags</DialogTitle>
          <DialogDescription>Create and manage tags for organizing your prompts.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Create Form */}
          <div className="space-y-3">
            <div>
              <Label htmlFor="tag-name" className="text-xs font-medium">Tag Name</Label>
              <Input
                id="tag-name"
                data-testid="tag-name-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., GPT-4, Python, Creative..."
                className="mt-1"
                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
              />
            </div>
            <div>
              <Label className="text-xs font-medium">Color</Label>
              <div className="flex gap-2 mt-1.5 flex-wrap">
                {TAG_COLORS.map(c => (
                  <button
                    key={c}
                    data-testid={`tag-color-${c}`}
                    onClick={() => setColor(c)}
                    className={`w-6 h-6 rounded-full transition-all ${color === c ? 'ring-2 ring-offset-2 ring-offset-background scale-110' : 'hover:scale-105'}`}
                    style={{ backgroundColor: c, ringColor: c }}
                  />
                ))}
              </div>
            </div>
            <button
              data-testid="tag-create-btn"
              onClick={handleCreate}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[var(--color-accent)] text-white text-sm font-medium hover:brightness-110 active:scale-[0.98] transition-all"
            >
              <Plus className="w-3.5 h-3.5" /> Create Tag
            </button>
          </div>

          {/* Existing Tags */}
          {tags.length > 0 && (
            <div className="border-t pt-4">
              <Label className="text-xs font-medium text-muted-foreground">Existing Tags ({tags.length})</Label>
              <div className="flex flex-wrap gap-2 mt-2">
                {tags.map(tag => (
                  <div
                    key={tag.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs group"
                    style={{ backgroundColor: `${tag.color}15`, color: tag.color }}
                  >
                    <Hash className="w-3 h-3" />
                    <span className="font-medium">{tag.name}</span>
                    {tag.usage_count !== undefined && (
                      <span className="opacity-60 text-[10px]">({tag.usage_count})</span>
                    )}
                    <button
                      data-testid={`delete-tag-${tag.id}`}
                      onClick={() => handleDelete(tag.id)}
                      className="ml-0.5 p-0.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
