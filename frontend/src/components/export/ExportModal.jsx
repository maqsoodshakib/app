import React, { useState, useRef } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription
} from '@/components/ui/dialog';
import { Download, Upload, FileJson, FileText, Table } from 'lucide-react';
import { useToast } from '@/contexts/ToastContext';
import * as api from '@/lib/api';

export default function ExportModal({ open, onOpenChange, onImportComplete }) {
  const { toast } = useToast();
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef(null);

  const handleExport = async (format) => {
    setExporting(true);
    try {
      const blob = await api.exportAll(format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const ext = format === 'markdown' ? 'md' : format;
      a.download = `prompt-store-backup.${ext}`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported as ${format.toUpperCase()}!`);
    } catch {
      toast.error('Export failed');
    } finally {
      setExporting(false);
    }
  };

  const handleImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      await api.importData(file);
      toast.success('Data imported successfully!');
      onImportComplete?.();
      onOpenChange(false);
    } catch {
      toast.error('Import failed. Make sure the file is a valid JSON backup.');
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const formats = [
    { key: 'json', label: 'JSON', desc: 'Full backup with all relations', icon: <FileJson className="w-5 h-5" /> },
    { key: 'markdown', label: 'Markdown', desc: 'Human-readable format', icon: <FileText className="w-5 h-5" /> },
    { key: 'csv', label: 'CSV', desc: 'Spreadsheet-compatible', icon: <Table className="w-5 h-5" /> },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" data-testid="export-modal">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: 'var(--font-heading)' }}>Export & Import</DialogTitle>
          <DialogDescription>Backup your prompts or import from a previous backup.</DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {/* Export */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-2">
              <Download className="w-3.5 h-3.5" /> Export
            </h3>
            <div className="grid gap-2">
              {formats.map(f => (
                <button
                  key={f.key}
                  data-testid={`export-${f.key}-btn`}
                  onClick={() => handleExport(f.key)}
                  disabled={exporting}
                  className="flex items-center gap-3 px-4 py-3 rounded-lg border hover:bg-muted/50 transition-colors text-left disabled:opacity-50"
                >
                  <div className="text-muted-foreground">{f.icon}</div>
                  <div>
                    <div className="text-sm font-medium">{f.label}</div>
                    <div className="text-xs text-muted-foreground">{f.desc}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Import */}
          <div className="border-t pt-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-2">
              <Upload className="w-3.5 h-3.5" /> Import
            </h3>
            <div
              className="border-2 border-dashed rounded-lg p-6 text-center cursor-pointer hover:border-primary/30 hover:bg-muted/20 transition-colors"
              onClick={() => fileRef.current?.click()}
              data-testid="import-dropzone"
            >
              <input
                ref={fileRef}
                type="file"
                accept=".json"
                onChange={handleImport}
                className="hidden"
                data-testid="import-file-input"
              />
              {importing ? (
                <div className="flex flex-col items-center gap-2">
                  <div className="w-6 h-6 border-2 border-muted-foreground/30 border-t-foreground rounded-full animate-spin" />
                  <span className="text-sm text-muted-foreground">Importing...</span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <Upload className="w-8 h-8 text-muted-foreground/50" />
                  <span className="text-sm text-muted-foreground">Click to upload a JSON backup file</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
