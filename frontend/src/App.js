import React, { useState, useEffect, useCallback, useRef } from 'react';
import '@/App.css';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { ToastProvider } from '@/contexts/ToastContext';
import ToastContainer from '@/components/ToastContainer';
import Sidebar from '@/components/layout/Sidebar';
import Header from '@/components/layout/Header';
import PromptList from '@/components/prompts/PromptList';
import PromptEditor from '@/components/prompts/PromptEditor';
import BulkActions from '@/components/prompts/BulkActions';
import CommandSearch from '@/components/search/CommandSearch';
import CategoryModal from '@/components/categories/CategoryModal';
import TagManager from '@/components/tags/TagManager';
import ExportModal from '@/components/export/ExportModal';
import * as api from '@/lib/api';

function Dashboard() {
  // Data state
  const [prompts, setPrompts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [tags, setTags] = useState([]);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);

  // UI state
  const [viewMode, setViewMode] = useState(() => localStorage.getItem('ps-view') || 'grid');
  const [sortBy, setSortBy] = useState(() => localStorage.getItem('ps-sort') || 'updated_at');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Filters
  const [activeFilter, setActiveFilter] = useState('all');
  const [activeCategory, setActiveCategory] = useState(null);
  const [activeTag, setActiveTag] = useState(null);

  // Modals
  const [searchOpen, setSearchOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPrompt, setEditingPrompt] = useState(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [tagManagerOpen, setTagManagerOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  // Bulk selection
  const [selectedIds, setSelectedIds] = useState([]);
  const selectionMode = selectedIds.length > 0;

  // Persist view/sort prefs
  useEffect(() => { localStorage.setItem('ps-view', viewMode); }, [viewMode]);
  useEffect(() => { localStorage.setItem('ps-sort', sortBy); }, [sortBy]);

  // ─── Data Loading ───

  const loadCategories = useCallback(async () => {
    try {
      const data = await api.fetchCategories();
      setCategories(data);
    } catch (err) { console.error('Failed to load categories:', err); }
  }, []);

  const loadTags = useCallback(async () => {
    try {
      const data = await api.fetchTags();
      setTags(data);
    } catch (err) { console.error('Failed to load tags:', err); }
  }, []);

  const loadStats = useCallback(async () => {
    try {
      const data = await api.fetchStats();
      setStats(data);
    } catch (err) { console.error('Failed to load stats:', err); }
  }, []);

  const loadPrompts = useCallback(async () => {
    setLoading(true);
    try {
      const params = { sort_by: sortBy, sort_order: sortBy === 'title' ? 'asc' : 'desc', limit: 200 };

      if (activeFilter === 'favorites') {
        params.is_favorite = true;
      } else if (activeFilter === 'recent') {
        params.recent = true;
        params.limit = 50;
      }

      if (activeCategory) {
        params.category_id = activeCategory;
      }

      const data = await api.fetchPrompts(params);
      let filtered = data.prompts;

      // Client-side tag filter
      if (activeTag) {
        filtered = filtered.filter(p => p.tag_ids?.includes(activeTag));
      }

      setPrompts(filtered);
    } catch (err) {
      console.error('Failed to load prompts:', err);
    } finally {
      setLoading(false);
    }
  }, [sortBy, activeFilter, activeCategory, activeTag]);

  useEffect(() => {
    Promise.all([loadCategories(), loadTags(), loadStats()]).then(() => loadPrompts());
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadPrompts();
  }, [loadPrompts]);

  // ─── Prompt Actions ───

  const handleSavePrompt = async (formData, promptId) => {
    if (promptId) {
      await api.updatePrompt(promptId, formData);
    } else {
      await api.createPrompt(formData);
    }
    loadPrompts();
    loadStats();
  };

  const handleDeletePrompt = async (promptId) => {
    await api.deletePrompt(promptId);
    setEditorOpen(false);
    setEditingPrompt(null);
    loadPrompts();
    loadStats();
  };

  const handleToggleFavorite = async (promptId) => {
    await api.toggleFavorite(promptId);
    loadPrompts();
    loadStats();
  };

  const handleDuplicate = async (promptId) => {
    await api.copyPrompt(promptId);
    loadPrompts();
    loadStats();
  };

  const handlePromptClick = (prompt) => {
    setEditingPrompt(prompt);
    setEditorOpen(true);
  };

  const handleNewPrompt = () => {
    setEditingPrompt(null);
    setEditorOpen(true);
  };

  // ─── Category Actions ───

  const handleCreateCategory = async (data) => {
    await api.createCategory(data);
    loadCategories();
    loadStats();
  };

  const handleUpdateCategory = async (id, data) => {
    await api.updateCategory(id, data);
    loadCategories();
    setEditingCategory(null);
  };

  const handleDeleteCategory = async (id) => {
    await api.deleteCategory(id);
    if (activeCategory === id) setActiveCategory(null);
    loadCategories();
    loadPrompts();
    loadStats();
  };

  const handleEditCategory = (cat) => {
    setEditingCategory(cat);
    setCategoryModalOpen(true);
  };

  // ─── Tag Actions ───

  const handleCreateTag = async (data) => {
    await api.createTag(data);
    loadTags();
    loadStats();
  };

  const handleDeleteTag = async (id) => {
    await api.deleteTag(id);
    if (activeTag === id) setActiveTag(null);
    loadTags();
    loadPrompts();
    loadStats();
  };

  // ─── Search Handlers ───

  const handleSearchSelectPrompt = (prompt) => {
    setEditingPrompt(prompt);
    setEditorOpen(true);
  };

  const handleSearchSelectCategory = (cat) => {
    setActiveCategory(cat.id);
    setActiveFilter(null);
    setActiveTag(null);
  };

  const handleSearchSelectTag = (tag) => {
    setActiveTag(tag.id);
    setActiveFilter(null);
    setActiveCategory(null);
  };

  // ─── Bulk Selection ───

  const handleToggleSelect = useCallback((promptId) => {
    setSelectedIds(prev =>
      prev.includes(promptId)
        ? prev.filter(id => id !== promptId)
        : [...prev, promptId]
    );
  }, []);

  const handleSelectAll = useCallback(() => {
    if (selectedIds.length === prompts.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(prompts.map(p => p.id));
    }
  }, [selectedIds, prompts]);

  const handleBulkComplete = useCallback(() => {
    setSelectedIds([]);
    loadPrompts();
    loadStats();
    loadTags();
  }, [loadPrompts, loadStats, loadTags]);

  // ─── Category Reorder ───

  const handleReorderCategories = useCallback(async (items, reorderedList) => {
    setCategories(reorderedList);
    try {
      await api.reorderCategories(items);
    } catch (err) {
      console.error('Failed to reorder:', err);
      loadCategories();
    }
  }, [loadCategories]);

  // ─── Keyboard Shortcuts ───

  useEffect(() => {
    const handler = (e) => {
      const isMeta = e.metaKey || e.ctrlKey;

      // Cmd+K: Search
      if (isMeta && e.key === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
      // Cmd+N or just 'c' (when not in input): New prompt
      if (isMeta && e.key === 'n') {
        e.preventDefault();
        handleNewPrompt();
      }
      // Escape: Close editor/search
      if (e.key === 'Escape') {
        if (editorOpen) {
          setEditorOpen(false);
          setEditingPrompt(null);
        }
      }
      // Cmd+Shift+E: Export
      if (isMeta && e.shiftKey && e.key === 'E') {
        e.preventDefault();
        setExportModalOpen(true);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [editorOpen]);

  // ─── Page Title ───

  const getPageTitle = () => {
    if (activeFilter === 'favorites') return 'Favorites';
    if (activeFilter === 'recent') return 'Recently Added';
    if (activeCategory) {
      const cat = categories.find(c => c.id === activeCategory);
      return cat ? cat.name : 'Category';
    }
    if (activeTag) {
      const tag = tags.find(t => t.id === activeTag);
      return tag ? `#${tag.name}` : 'Tagged';
    }
    return 'All Prompts';
  };

  return (
    <div className="flex h-screen overflow-hidden" data-testid="dashboard">
      <Sidebar
        categories={categories}
        tags={tags}
        stats={stats}
        activeFilter={activeFilter}
        setActiveFilter={setActiveFilter}
        activeCategory={activeCategory}
        setActiveCategory={setActiveCategory}
        activeTag={activeTag}
        setActiveTag={setActiveTag}
        onNewPrompt={handleNewPrompt}
        onManageCategories={() => { setEditingCategory(null); setCategoryModalOpen(true); }}
        onManageTags={() => setTagManagerOpen(true)}
        onEditCategory={handleEditCategory}
        onDeleteCategory={handleDeleteCategory}
        onReorderCategories={handleReorderCategories}
        collapsed={sidebarCollapsed}
        setCollapsed={setSidebarCollapsed}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header
          onSearchOpen={() => setSearchOpen(true)}
          onNewPrompt={handleNewPrompt}
          onExport={() => setExportModalOpen(true)}
          viewMode={viewMode}
          setViewMode={setViewMode}
          sortBy={sortBy}
          setSortBy={setSortBy}
        />

        <main className="flex-1 overflow-y-auto">
          <div className="px-6 md:px-8 lg:px-10 py-6 md:py-8">
            {/* Page Header */}
            <div className="flex items-center justify-between mb-6 md:mb-8">
              <div>
                <h2 className="text-2xl md:text-3xl font-bold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }} data-testid="page-title">
                  {getPageTitle()}
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  {prompts.length} {prompts.length === 1 ? 'prompt' : 'prompts'}
                  {selectionMode && (
                    <span className="ml-2 text-[var(--color-accent)]">
                      ({selectedIds.length} selected)
                    </span>
                  )}
                </p>
              </div>
              {prompts.length > 0 && (
                <button
                  data-testid="select-all-btn"
                  onClick={handleSelectAll}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                  {selectedIds.length === prompts.length ? 'Deselect All' : 'Select All'}
                </button>
              )}
            </div>

            <PromptList
              prompts={prompts}
              viewMode={viewMode}
              loading={loading}
              onPromptClick={handlePromptClick}
              onToggleFavorite={handleToggleFavorite}
              onCopy={() => {}}
              onDuplicate={handleDuplicate}
              onDelete={handleDeletePrompt}
              onNewPrompt={handleNewPrompt}
              selectedIds={selectedIds}
              onToggleSelect={handleToggleSelect}
              selectionMode={selectionMode}
            />
          </div>
        </main>
      </div>

      {/* Prompt Editor */}
      <PromptEditor
        prompt={editingPrompt}
        categories={categories}
        tags={tags}
        isOpen={editorOpen}
        onClose={() => { setEditorOpen(false); setEditingPrompt(null); }}
        onSave={handleSavePrompt}
        onDelete={handleDeletePrompt}
        onToggleFavorite={handleToggleFavorite}
      />

      {/* Search */}
      <CommandSearch
        open={searchOpen}
        onOpenChange={setSearchOpen}
        onSelectPrompt={handleSearchSelectPrompt}
        onSelectCategory={handleSearchSelectCategory}
        onSelectTag={handleSearchSelectTag}
      />

      {/* Category Modal */}
      <CategoryModal
        open={categoryModalOpen}
        onOpenChange={(v) => { setCategoryModalOpen(v); if (!v) setEditingCategory(null); }}
        categories={categories}
        editingCategory={editingCategory}
        onCreate={handleCreateCategory}
        onUpdate={handleUpdateCategory}
        onDelete={handleDeleteCategory}
      />

      {/* Tag Manager */}
      <TagManager
        open={tagManagerOpen}
        onOpenChange={setTagManagerOpen}
        tags={tags}
        onCreate={handleCreateTag}
        onDelete={handleDeleteTag}
      />

      {/* Export Modal */}
      <ExportModal
        open={exportModalOpen}
        onOpenChange={setExportModalOpen}
        onImportComplete={() => {
          loadPrompts();
          loadCategories();
          loadTags();
          loadStats();
        }}
      />

      {/* Toast Container */}
      <ToastContainer />

      {/* Bulk Actions */}
      <BulkActions
        selectedIds={selectedIds}
        categories={categories}
        tags={tags}
        onClear={() => setSelectedIds([])}
        onComplete={handleBulkComplete}
      />
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <Dashboard />
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
