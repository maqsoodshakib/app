import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, Star, Trash2, Copy, Check, Save, ExternalLink, ChevronDown, ChevronRight,
  Clock, RotateCcw, Plus, Hash, GitCompare
} from 'lucide-react';
import { useToast } from '@/contexts/ToastContext';
import { Badge } from '@/components/ui/badge';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import DiffViewer from './DiffViewer';
import * as api from '@/lib/api';

export default function PromptEditor({
  prompt, categories, tags, isOpen, onClose, onSave, onDelete, onToggleFavorite
}) {
  const { toast } = useToast();
  const [form, setForm] = useState({
    title: '', content: '', notes: '', reference_link: '', category_id: '', tag_ids: [], is_favorite: false
  });
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showVariations, setShowVariations] = useState(false);
  const [history, setHistory] = useState([]);
  const [variations, setVariations] = useState([]);
  const [newVarName, setNewVarName] = useState('');
  const [newVarContent, setNewVarContent] = useState('');
  const [diffOpen, setDiffOpen] = useState(false);
  const [diffVersions, setDiffVersions] = useState({ old: null, new: null });

  const isNew = !prompt?.id;

  useEffect(() => {
    if (prompt) {
      setForm({
        title: prompt.title || '',
        content: prompt.content || '',
        notes: prompt.notes || '',
        reference_link: prompt.reference_link || '',
        category_id: prompt.category_id || '',
        tag_ids: prompt.tag_ids || [],
        is_favorite: prompt.is_favorite || false,
      });
      if (prompt.notes) setShowNotes(true);
    } else {
      setForm({ title: '', content: '', notes: '', reference_link: '', category_id: '', tag_ids: [], is_favorite: false });
      setShowNotes(false);
    }
    setShowHistory(false);
    setShowVariations(false);
    setHistory([]);
    setVariations([]);
    setDiffOpen(false);
  }, [prompt]);

  const loadHistory = async () => {
    if (!prompt?.id) return;
    try {
      const data = await api.fetchHistory(prompt.id);
      setHistory(data);
    } catch { /* ignore */ }
  };

  const loadVariations = async () => {
    if (!prompt?.id) return;
    try {
      const data = await api.fetchVariations(prompt.id);
      setVariations(data);
    } catch { /* ignore */ }
  };

  const handleToggleHistory = () => {
    if (!showHistory) loadHistory();
    setShowHistory(!showHistory);
  };

  const handleToggleVariations = () => {
    if (!showVariations) loadVariations();
    setShowVariations(!showVariations);
  };

  const handleSave = async () => {
    if (!form.title.trim() || !form.content.trim()) {
      toast.warning('Title and content are required');
      return;
    }
    setSaving(true);
    try {
      await onSave(form, prompt?.id);
      toast.success(isNew ? 'Prompt created!' : 'Prompt saved!');
      if (isNew) onClose();
    } catch (err) {
      toast.error('Failed to save prompt');
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(form.content);
      setCopied(true);
      toast.success('Copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy');
    }
  };

  const handleRestore = async (historyId) => {
    try {
      const restored = await api.restoreVersion(prompt.id, historyId);
      setForm({
        title: restored.title,
        content: restored.content,
        notes: restored.notes || '',
        reference_link: restored.reference_link || '',
        category_id: restored.category_id || '',
        tag_ids: restored.tag_ids || [],
        is_favorite: restored.is_favorite || false,
      });
      toast.success('Version restored!');
      loadHistory();
    } catch {
      toast.error('Failed to restore version');
    }
  };

  const handleAddVariation = async () => {
    if (!newVarName.trim() || !newVarContent.trim()) return;
    try {
      await api.createVariation(prompt.id, { variation_name: newVarName, content: newVarContent });
      setNewVarName('');
      setNewVarContent('');
      loadVariations();
      toast.success('Variation added!');
    } catch {
      toast.error('Failed to add variation');
    }
  };

  const handleDeleteVariation = async (varId) => {
    try {
      await api.deleteVariation(varId);
      loadVariations();
      toast.success('Variation deleted');
    } catch {
      toast.error('Failed to delete variation');
    }
  };

  const toggleTag = (tagId) => {
    setForm(prev => ({
      ...prev,
      tag_ids: prev.tag_ids.includes(tagId)
        ? prev.tag_ids.filter(id => id !== tagId)
        : [...prev.tag_ids, tagId]
    }));
  };

  const formatTime = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    const now = new Date();
    const diff = (now - d) / 1000;
    if (diff < 60) return 'just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
    return d.toLocaleDateString();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
          />

          {/* Panel */}
          <motion.div
            data-testid="prompt-editor-panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="fixed right-0 top-0 h-full w-full max-w-2xl z-50 bg-background border-l shadow-2xl flex flex-col"
          >
            {/* Editor Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b shrink-0">
              <div className="flex items-center gap-3">
                <h2 className="text-lg font-bold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
                  {isNew ? 'New Prompt' : 'Edit Prompt'}
                </h2>
                {!isNew && (
                  <button data-testid="editor-favorite-btn" onClick={() => {
                    setForm(prev => ({ ...prev, is_favorite: !prev.is_favorite }));
                    if (prompt?.id) onToggleFavorite(prompt.id);
                  }}>
                    <Star className={`w-4 h-4 ${form.is_favorite ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground'}`} />
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {!isNew && (
                  <>
                    <button data-testid="editor-copy-btn" onClick={handleCopy} className="p-2 rounded-md hover:bg-muted transition-colors">
                      {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4 text-muted-foreground" />}
                    </button>
                    <button data-testid="editor-delete-btn" onClick={() => { onDelete(prompt.id); onClose(); }} className="p-2 rounded-md hover:bg-red-500/10 transition-colors text-muted-foreground hover:text-red-500">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                )}
                <button data-testid="editor-close-btn" onClick={onClose} className="p-2 rounded-md hover:bg-muted transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Editor Body */}
            <ScrollArea className="flex-1">
              <div className="px-6 py-5 space-y-5">
                {/* Title */}
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">Title</label>
                  <input
                    data-testid="editor-title-input"
                    value={form.title}
                    onChange={(e) => setForm(prev => ({ ...prev, title: e.target.value }))}
                    placeholder="Enter prompt title..."
                    className="w-full text-xl font-semibold bg-transparent border-0 border-b border-transparent focus:border-primary/30 outline-none py-1.5 placeholder:text-muted-foreground/40"
                    style={{ fontFamily: 'var(--font-heading)' }}
                  />
                </div>

                {/* Category + Tags */}
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="flex-1">
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">Category</label>
                    <Select value={form.category_id || "none"} onValueChange={(v) => setForm(prev => ({ ...prev, category_id: v === "none" ? "" : v }))}>
                      <SelectTrigger data-testid="editor-category-select" className="h-9">
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No Category</SelectItem>
                        {categories.map(cat => (
                          <SelectItem key={cat.id} value={cat.id}>
                            <div className="flex items-center gap-2">
                              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: cat.color }} />
                              {cat.name}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Tags */}
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2 block">Tags</label>
                  <div className="flex flex-wrap gap-1.5">
                    {tags.map(tag => (
                      <button
                        key={tag.id}
                        data-testid={`editor-tag-${tag.id}`}
                        onClick={() => toggleTag(tag.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs transition-all ${
                          form.tag_ids.includes(tag.id)
                            ? 'ring-1 font-medium'
                            : 'opacity-60 hover:opacity-100'
                        }`}
                        style={{
                          backgroundColor: `${tag.color}${form.tag_ids.includes(tag.id) ? '25' : '10'}`,
                          color: tag.color,
                          ...(form.tag_ids.includes(tag.id) ? { ringColor: tag.color } : {})
                        }}
                      >
                        <Hash className="w-3 h-3" />{tag.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Content */}
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">Content</label>
                  <textarea
                    data-testid="editor-content-textarea"
                    value={form.content}
                    onChange={(e) => setForm(prev => ({ ...prev, content: e.target.value }))}
                    placeholder="Enter your prompt content..."
                    rows={12}
                    className="w-full bg-muted/30 border rounded-lg p-4 text-sm font-mono outline-none focus:ring-2 focus:ring-ring resize-y placeholder:text-muted-foreground/40 leading-relaxed"
                  />
                </div>

                {/* Notes */}
                <div>
                  <button
                    data-testid="editor-notes-toggle"
                    onClick={() => setShowNotes(!showNotes)}
                    className="flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showNotes ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                    Notes
                  </button>
                  <AnimatePresence>
                    {showNotes && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                      >
                        <textarea
                          data-testid="editor-notes-textarea"
                          value={form.notes}
                          onChange={(e) => setForm(prev => ({ ...prev, notes: e.target.value }))}
                          placeholder="Add notes about this prompt..."
                          rows={3}
                          className="w-full bg-muted/30 border rounded-lg p-3 text-sm outline-none focus:ring-2 focus:ring-ring resize-y mt-2 placeholder:text-muted-foreground/40"
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Reference Link */}
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">Reference Link</label>
                  <div className="flex gap-2">
                    <input
                      data-testid="editor-reference-input"
                      value={form.reference_link}
                      onChange={(e) => setForm(prev => ({ ...prev, reference_link: e.target.value }))}
                      placeholder="https://..."
                      className="flex-1 h-9 bg-muted/30 border rounded-lg px-3 text-sm outline-none focus:ring-2 focus:ring-ring placeholder:text-muted-foreground/40"
                    />
                    {form.reference_link && (
                      <a
                        href={form.reference_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-9 px-3 flex items-center rounded-lg border hover:bg-muted transition-colors"
                        data-testid="editor-open-link-btn"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </div>

                {/* Variations */}
                {!isNew && (
                  <div>
                    <button
                      data-testid="editor-variations-toggle"
                      onClick={handleToggleVariations}
                      className="flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showVariations ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                      Variations ({variations.length})
                    </button>
                    <AnimatePresence>
                      {showVariations && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="mt-3 space-y-3 overflow-hidden"
                        >
                          {variations.map(v => (
                            <div key={v.id} className="p-3 border rounded-lg bg-muted/20">
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-xs font-medium">{v.variation_name}</span>
                                <button onClick={() => handleDeleteVariation(v.id)} className="p-1 hover:bg-red-500/10 rounded" data-testid={`delete-variation-${v.id}`}>
                                  <Trash2 className="w-3 h-3 text-muted-foreground hover:text-red-500" />
                                </button>
                              </div>
                              <p className="text-xs text-muted-foreground font-mono line-clamp-3">{v.content}</p>
                            </div>
                          ))}
                          <div className="space-y-2 pt-2 border-t">
                            <input
                              data-testid="new-variation-name-input"
                              value={newVarName}
                              onChange={(e) => setNewVarName(e.target.value)}
                              placeholder="Variation name"
                              className="w-full h-8 bg-muted/30 border rounded-md px-2.5 text-xs outline-none focus:ring-1 focus:ring-ring"
                            />
                            <textarea
                              data-testid="new-variation-content-input"
                              value={newVarContent}
                              onChange={(e) => setNewVarContent(e.target.value)}
                              placeholder="Variation content..."
                              rows={3}
                              className="w-full bg-muted/30 border rounded-md p-2.5 text-xs font-mono outline-none focus:ring-1 focus:ring-ring resize-y"
                            />
                            <button
                              data-testid="add-variation-btn"
                              onClick={handleAddVariation}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-muted hover:bg-muted/80 text-xs font-medium transition-colors"
                            >
                              <Plus className="w-3 h-3" /> Add Variation
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}

                {/* Version History */}
                {!isNew && (
                  <div>
                    <button
                      data-testid="editor-history-toggle"
                      onClick={handleToggleHistory}
                      className="flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showHistory ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                      Version History ({history.length})
                    </button>
                    <AnimatePresence>
                      {showHistory && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="mt-3 space-y-2 overflow-hidden"
                        >
                          {history.map((h, i) => (
                            <div key={h.id} className="flex items-start gap-3 p-3 border rounded-lg bg-muted/20 group">
                              <div className="flex flex-col items-center gap-1 pt-0.5">
                                <Clock className="w-3 h-3 text-muted-foreground" />
                                {i < history.length - 1 && <div className="w-px h-full bg-border" />}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="text-xs font-medium">{formatTime(h.changed_at)}</span>
                                  <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                                    {h.change_type}
                                  </Badge>
                                </div>
                                <p className="text-xs text-muted-foreground truncate">{h.title}</p>
                              </div>
                              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                {i < history.length - 1 && (
                                  <button
                                    data-testid={`diff-version-${h.id}`}
                                    onClick={() => {
                                      setDiffVersions({ old: history[i + 1], new: h });
                                      setDiffOpen(true);
                                    }}
                                    className="p-1.5 rounded-md hover:bg-muted"
                                    title="Compare with previous"
                                  >
                                    <GitCompare className="w-3.5 h-3.5 text-muted-foreground" />
                                  </button>
                                )}
                                <button
                                  data-testid={`restore-version-${h.id}`}
                                  onClick={() => handleRestore(h.id)}
                                  className="p-1.5 rounded-md hover:bg-muted"
                                >
                                  <RotateCcw className="w-3.5 h-3.5 text-muted-foreground" />
                                </button>
                              </div>
                            </div>
                          ))}
                          {history.length === 0 && (
                            <p className="text-xs text-muted-foreground text-center py-4">No history yet</p>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </div>
            </ScrollArea>

            {/* Footer */}
            <div className="px-6 py-4 pb-6 border-t flex items-center justify-between shrink-0">
              <button
                data-testid="editor-cancel-btn"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border text-sm font-medium hover:bg-muted transition-colors"
              >
                Cancel
              </button>
              <button
                data-testid="editor-save-btn"
                onClick={handleSave}
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-[var(--color-accent)] text-white text-sm font-medium hover:brightness-110 active:scale-[0.98] transition-all flex items-center gap-2 disabled:opacity-50"
              >
                {saving ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                {isNew ? 'Create Prompt' : 'Save Changes'}
              </button>
            </div>
          </motion.div>

          {/* Diff Viewer */}
          <DiffViewer
            open={diffOpen}
            onOpenChange={setDiffOpen}
            oldVersion={diffVersions.old}
            newVersion={diffVersions.new}
          />
        </>
      )}
    </AnimatePresence>
  );
}
