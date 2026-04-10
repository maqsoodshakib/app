import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';

function computeDiff(oldText, newText) {
  const oldLines = (oldText || '').split('\n');
  const newLines = (newText || '').split('\n');
  const maxLen = Math.max(oldLines.length, newLines.length);
  const result = [];

  for (let i = 0; i < maxLen; i++) {
    const oldLine = i < oldLines.length ? oldLines[i] : null;
    const newLine = i < newLines.length ? newLines[i] : null;

    if (oldLine === newLine) {
      result.push({ type: 'same', oldLine, newLine, lineNum: i + 1 });
    } else if (oldLine === null) {
      result.push({ type: 'added', oldLine: null, newLine, lineNum: i + 1 });
    } else if (newLine === null) {
      result.push({ type: 'removed', oldLine, newLine: null, lineNum: i + 1 });
    } else {
      result.push({ type: 'changed', oldLine, newLine, lineNum: i + 1 });
    }
  }
  return result;
}

export default function DiffViewer({ open, onOpenChange, oldVersion, newVersion }) {
  const diff = useMemo(() => {
    if (!oldVersion || !newVersion) return [];
    return computeDiff(oldVersion.content, newVersion.content);
  }, [oldVersion, newVersion]);

  const titleChanged = oldVersion?.title !== newVersion?.title;

  const stats = useMemo(() => {
    let added = 0, removed = 0, changed = 0;
    diff.forEach(d => {
      if (d.type === 'added') added++;
      else if (d.type === 'removed') removed++;
      else if (d.type === 'changed') changed++;
    });
    return { added, removed, changed };
  }, [diff]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[85vh] flex flex-col" data-testid="diff-viewer-modal">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: 'var(--font-heading)' }}>Version Comparison</DialogTitle>
          <DialogDescription className="flex items-center gap-3 mt-1">
            <Badge variant="outline" className="text-xs bg-red-500/10 text-red-400 border-red-500/20">
              -{stats.removed + stats.changed} removed
            </Badge>
            <Badge variant="outline" className="text-xs bg-emerald-500/10 text-emerald-400 border-emerald-500/20">
              +{stats.added + stats.changed} added
            </Badge>
          </DialogDescription>
        </DialogHeader>

        {/* Title diff */}
        {titleChanged && (
          <div className="px-1 mb-2">
            <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5">Title</div>
            <div className="grid grid-cols-2 gap-3">
              <div className="px-3 py-2 rounded-md bg-red-500/5 border border-red-500/10">
                <span className="text-sm font-medium line-through text-red-400">{oldVersion?.title}</span>
              </div>
              <div className="px-3 py-2 rounded-md bg-emerald-500/5 border border-emerald-500/10">
                <span className="text-sm font-medium text-emerald-400">{newVersion?.title}</span>
              </div>
            </div>
          </div>
        )}

        {/* Content diff */}
        <div className="flex-1 min-h-0">
          <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 px-1">Content</div>
          <div className="grid grid-cols-2 gap-0 border rounded-lg overflow-hidden">
            {/* Column headers */}
            <div className="px-3 py-2 border-b border-r bg-muted/50 text-xs font-semibold text-muted-foreground">
              Previous Version
            </div>
            <div className="px-3 py-2 border-b bg-muted/50 text-xs font-semibold text-muted-foreground">
              Current Version
            </div>

            {/* Diff content */}
            <ScrollArea className="col-span-2 max-h-[50vh]">
              <div className="grid grid-cols-2">
                {diff.map((d, i) => (
                  <React.Fragment key={i}>
                    {/* Old side */}
                    <div
                      className={`px-3 py-0.5 font-mono text-xs border-r border-b min-h-[24px] flex items-start gap-2 ${
                        d.type === 'removed' ? 'bg-red-500/8 text-red-400' :
                        d.type === 'changed' ? 'bg-red-500/5 text-red-300' :
                        d.type === 'added' ? 'bg-muted/20' :
                        ''
                      }`}
                    >
                      <span className="text-muted-foreground/40 select-none w-6 text-right shrink-0 tabular-nums">{d.lineNum}</span>
                      <span className="whitespace-pre-wrap break-all flex-1">
                        {d.type === 'removed' && <span className="mr-1 text-red-500">-</span>}
                        {d.type === 'changed' && <span className="mr-1 text-red-500">-</span>}
                        {d.oldLine ?? ''}
                      </span>
                    </div>
                    {/* New side */}
                    <div
                      className={`px-3 py-0.5 font-mono text-xs border-b min-h-[24px] flex items-start gap-2 ${
                        d.type === 'added' ? 'bg-emerald-500/8 text-emerald-400' :
                        d.type === 'changed' ? 'bg-emerald-500/5 text-emerald-300' :
                        d.type === 'removed' ? 'bg-muted/20' :
                        ''
                      }`}
                    >
                      <span className="text-muted-foreground/40 select-none w-6 text-right shrink-0 tabular-nums">{d.lineNum}</span>
                      <span className="whitespace-pre-wrap break-all flex-1">
                        {d.type === 'added' && <span className="mr-1 text-emerald-500">+</span>}
                        {d.type === 'changed' && <span className="mr-1 text-emerald-500">+</span>}
                        {d.newLine ?? ''}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </ScrollArea>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
