import React, { useState, useEffect } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Trash2, Edit2, Plus, FolderOpen } from 'lucide-react';
import { useToast } from '@/contexts/ToastContext';

const PRESET_COLORS = [
  '#3B82F6', '#22C55E', '#EF4444', '#F59E0B', '#EC4899',
  '#8B5CF6', '#14B8A6', '#F97316', '#6366F1', '#06B6D4'
];

export default function CategoryModal({ open, onOpenChange, categories, onCreate, onUpdate, onDelete, editingCategory }) {
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [color, setColor] = useState('#3B82F6');
  const isEditing = !!editingCategory;

  useEffect(() => {
    if (editingCategory) {
      setName(editingCategory.name);
      setColor(editingCategory.color || '#3B82F6');
    } else {
      setName('');
      setColor('#3B82F6');
    }
  }, [editingCategory, open]);

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast.warning('Category name is required');
      return;
    }
    try {
      if (isEditing) {
        await onUpdate(editingCategory.id, { name, color });
        toast.success('Category updated!');
      } else {
        await onCreate({ name, color });
        toast.success('Category created!');
      }
      setName('');
      setColor('#3B82F6');
      onOpenChange(false);
    } catch {
      toast.error('Failed to save category');
    }
  };

  const handleDelete = async (catId) => {
    try {
      await onDelete(catId);
      toast.success('Category deleted');
    } catch {
      toast.error('Failed to delete category');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" data-testid="category-modal">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: 'var(--font-heading)' }}>
            {isEditing ? 'Edit Category' : 'Manage Categories'}
          </DialogTitle>
          <DialogDescription>
            {isEditing ? 'Update the category name and color.' : 'Create and manage your prompt categories.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Form */}
          <div className="space-y-3">
            <div>
              <Label htmlFor="cat-name" className="text-xs font-medium">Name</Label>
              <Input
                id="cat-name"
                data-testid="category-name-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Coding, Writing, Marketing..."
                className="mt-1"
                onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
              />
            </div>
            <div>
              <Label className="text-xs font-medium">Color</Label>
              <div className="flex gap-2 mt-1.5">
                {PRESET_COLORS.map(c => (
                  <button
                    key={c}
                    data-testid={`color-option-${c}`}
                    onClick={() => setColor(c)}
                    className={`w-7 h-7 rounded-full transition-all ${color === c ? 'ring-2 ring-offset-2 ring-offset-background scale-110' : 'hover:scale-105'}`}
                    style={{ backgroundColor: c, ringColor: c }}
                  />
                ))}
              </div>
            </div>

            <button
              data-testid="category-submit-btn"
              onClick={handleSubmit}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[var(--color-accent)] text-white text-sm font-medium hover:brightness-110 active:scale-[0.98] transition-all"
            >
              {isEditing ? <Edit2 className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {isEditing ? 'Update Category' : 'Create Category'}
            </button>
          </div>

          {/* Existing Categories */}
          {!isEditing && categories.length > 0 && (
            <div className="border-t pt-4">
              <Label className="text-xs font-medium text-muted-foreground">Existing Categories</Label>
              <div className="space-y-1 mt-2">
                {categories.map(cat => (
                  <div key={cat.id} className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-muted/50 group">
                    <div className="flex items-center gap-2.5">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: cat.color }} />
                      <span className="text-sm">{cat.name}</span>
                    </div>
                    <button
                      data-testid={`delete-cat-modal-${cat.id}`}
                      onClick={() => handleDelete(cat.id)}
                      className="p-1 rounded hover:bg-red-500/10 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-muted-foreground hover:text-red-500" />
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
