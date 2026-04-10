import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText, Star, Clock, FolderOpen, Hash, Plus, ChevronDown, ChevronRight,
  Settings, Trash2, Edit2, Palette, X, GripVertical
} from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger, ContextMenuSeparator
} from '@/components/ui/context-menu';
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

const LOGO_URL = '/icon.png';

function SortableCategoryItem({ cat, isActive, onClick, onEdit, onDelete }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: cat.id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 50 : 'auto',
  };

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          ref={setNodeRef}
          style={style}
          className={`w-full flex items-center gap-2 px-2 py-2 rounded-lg text-sm transition-colors ${
            isActive
              ? 'bg-primary/10 text-foreground font-medium'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          }`}
        >
          <button
            {...attributes}
            {...listeners}
            className="cursor-grab active:cursor-grabbing p-0.5 rounded hover:bg-muted/50 text-muted-foreground/40 hover:text-muted-foreground shrink-0"
            data-testid={`drag-handle-${cat.id}`}
            onClick={(e) => e.stopPropagation()}
          >
            <GripVertical className="w-3 h-3" />
          </button>
          <button
            data-testid={`category-item-${cat.id}`}
            onClick={onClick}
            className="flex items-center gap-2.5 flex-1 min-w-0"
          >
            <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
            <span className="flex-1 text-left truncate">{cat.name}</span>
          </button>
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onClick={() => onEdit(cat)} data-testid={`edit-category-${cat.id}`}>
          <Edit2 className="w-3.5 h-3.5 mr-2" /> Edit
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem onClick={() => onDelete(cat.id)} className="text-red-500" data-testid={`delete-category-${cat.id}`}>
          <Trash2 className="w-3.5 h-3.5 mr-2" /> Delete
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

export default function Sidebar({
  categories, tags, stats,
  activeFilter, setActiveFilter,
  activeCategory, setActiveCategory,
  activeTag, setActiveTag,
  onNewPrompt, onManageCategories, onManageTags,
  onEditCategory, onDeleteCategory, onReorderCategories,
  collapsed, setCollapsed
}) {
  const [expandedCats, setExpandedCats] = useState(true);
  const [expandedTags, setExpandedTags] = useState(true);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const filters = [
    { key: 'all', label: 'All Prompts', icon: <FileText className="w-4 h-4" />, count: stats?.total_prompts || 0 },
    { key: 'favorites', label: 'Favorites', icon: <Star className="w-4 h-4" />, count: stats?.total_favorites || 0 },
    { key: 'recent', label: 'Recently Added', icon: <Clock className="w-4 h-4" />, count: null },
  ];

  const handleFilterClick = (key) => {
    setActiveFilter(key);
    setActiveCategory(null);
    setActiveTag(null);
  };

  const handleCategoryClick = (catId) => {
    setActiveCategory(catId === activeCategory ? null : catId);
    setActiveFilter(null);
    setActiveTag(null);
  };

  const handleTagClick = (tagId) => {
    setActiveTag(tagId === activeTag ? null : tagId);
    setActiveFilter(null);
    setActiveCategory(null);
  };

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = categories.findIndex(c => c.id === active.id);
    const newIndex = categories.findIndex(c => c.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const reordered = [...categories];
    const [moved] = reordered.splice(oldIndex, 1);
    reordered.splice(newIndex, 0, moved);

    const items = reordered.map((cat, idx) => ({ id: cat.id, sort_order: idx }));
    onReorderCategories?.(items, reordered);
  };

  if (collapsed) {
    return (
      <motion.aside
        data-testid="sidebar-collapsed"
        initial={{ width: 260 }}
        animate={{ width: 72 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        className="h-screen border-r bg-background/95 backdrop-blur-md sticky top-0 flex flex-col items-center py-4 gap-2 shrink-0"
      >
        <button
          data-testid="sidebar-expand-btn"
          onClick={() => setCollapsed(false)}
          className="w-10 h-10 rounded-lg flex items-center justify-center hover:bg-muted transition-colors mb-4"
        >
          <img src={LOGO_URL} alt="Musalas" className="w-7 h-7 rounded" />
        </button>
        {filters.map(f => (
          <button
            key={f.key}
            data-testid={`sidebar-filter-${f.key}-collapsed`}
            onClick={() => handleFilterClick(f.key)}
            className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${
              activeFilter === f.key ? 'bg-primary/10 text-primary' : 'hover:bg-muted text-muted-foreground'
            }`}
          >
            {f.icon}
          </button>
        ))}
      </motion.aside>
    );
  }

  return (
    <motion.aside
      data-testid="sidebar"
      initial={{ width: 72 }}
      animate={{ width: 260 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      className="h-screen border-r bg-background/95 backdrop-blur-md sticky top-0 flex flex-col shrink-0"
      style={{ width: 260 }}
    >
      {/* Header */}
      <div className="px-5 py-5 flex items-center justify-between border-b">
        <div className="flex items-center gap-3">
          <img src={LOGO_URL} alt="Musalas Prompt" className="w-8 h-8 rounded-lg" data-testid="app-logo" />
          <h1 className="text-base font-bold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
            Musalas Prompt
          </h1>
        </div>
        <button
          data-testid="sidebar-collapse-btn"
          onClick={() => setCollapsed(true)}
          className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-muted transition-colors text-muted-foreground"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <ScrollArea className="flex-1">
        <div className="px-3 py-4">
          {/* New Prompt Button */}
          <button
            data-testid="new-prompt-sidebar-btn"
            onClick={onNewPrompt}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-[var(--color-accent)] text-white font-medium text-sm hover:brightness-110 active:scale-[0.98] transition-all mb-5"
          >
            <Plus className="w-4 h-4" />
            New Prompt
          </button>

          {/* Quick Filters */}
          <div className="space-y-0.5 mb-6">
            {filters.map(f => (
              <button
                key={f.key}
                data-testid={`sidebar-filter-${f.key}`}
                onClick={() => handleFilterClick(f.key)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors group relative ${
                  activeFilter === f.key
                    ? 'bg-primary/10 text-foreground font-medium'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                {activeFilter === f.key && (
                  <div className="absolute left-0 w-[3px] h-5 rounded-r-full bg-[var(--color-accent)]" />
                )}
                {f.icon}
                <span className="flex-1 text-left">{f.label}</span>
                {f.count !== null && (
                  <span className="text-xs text-muted-foreground tabular-nums">{f.count}</span>
                )}
              </button>
            ))}
          </div>

          {/* Categories with DnD */}
          <div className="mb-6">
            <button
              data-testid="categories-toggle-btn"
              onClick={() => setExpandedCats(!expandedCats)}
              className="w-full flex items-center justify-between px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground hover:text-foreground transition-colors"
            >
              <span>Categories</span>
              <div className="flex items-center gap-1">
                <button
                  data-testid="manage-categories-btn"
                  onClick={(e) => { e.stopPropagation(); onManageCategories(); }}
                  className="w-5 h-5 rounded flex items-center justify-center hover:bg-muted"
                >
                  <Plus className="w-3 h-3" />
                </button>
                {expandedCats ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
              </div>
            </button>
            <AnimatePresence>
              {expandedCats && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-0.5 mt-1 overflow-hidden"
                >
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleDragEnd}
                  >
                    <SortableContext items={categories.map(c => c.id)} strategy={verticalListSortingStrategy}>
                      {categories.map(cat => (
                        <SortableCategoryItem
                          key={cat.id}
                          cat={cat}
                          isActive={activeCategory === cat.id}
                          onClick={() => handleCategoryClick(cat.id)}
                          onEdit={onEditCategory}
                          onDelete={onDeleteCategory}
                        />
                      ))}
                    </SortableContext>
                  </DndContext>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Tags */}
          <div>
            <button
              data-testid="tags-toggle-btn"
              onClick={() => setExpandedTags(!expandedTags)}
              className="w-full flex items-center justify-between px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground hover:text-foreground transition-colors"
            >
              <span>Tags</span>
              <div className="flex items-center gap-1">
                <button
                  data-testid="manage-tags-btn"
                  onClick={(e) => { e.stopPropagation(); onManageTags(); }}
                  className="w-5 h-5 rounded flex items-center justify-center hover:bg-muted"
                >
                  <Settings className="w-3 h-3" />
                </button>
                {expandedTags ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
              </div>
            </button>
            <AnimatePresence>
              {expandedTags && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="flex flex-wrap gap-1.5 px-3 mt-2 overflow-hidden"
                >
                  {tags.map(tag => (
                    <button
                      key={tag.id}
                      data-testid={`tag-item-${tag.id}`}
                      onClick={() => handleTagClick(tag.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs transition-colors ${
                        activeTag === tag.id
                          ? 'ring-1 ring-offset-1 ring-offset-background font-medium'
                          : 'hover:bg-muted'
                      }`}
                      style={{
                        backgroundColor: activeTag === tag.id ? `${tag.color}20` : `${tag.color}10`,
                        color: tag.color,
                        borderColor: activeTag === tag.id ? tag.color : 'transparent',
                      }}
                    >
                      <Hash className="w-3 h-3" />
                      {tag.name}
                      {tag.usage_count > 0 && (
                        <span className="opacity-60 text-[10px]">{tag.usage_count}</span>
                      )}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </ScrollArea>
    </motion.aside>
  );
}
