import React, { useState, useEffect, useCallback } from 'react';
import {
  CommandDialog, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem, CommandSeparator
} from '@/components/ui/command';
import { FileText, FolderOpen, Hash, Star } from 'lucide-react';
import * as api from '@/lib/api';

export default function CommandSearch({ open, onOpenChange, onSelectPrompt, onSelectCategory, onSelectTag }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState({ prompts: [], categories: [], tags: [] });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setResults({ prompts: [], categories: [], tags: [] });
    }
  }, [open]);

  useEffect(() => {
    if (!query.trim()) {
      setResults({ prompts: [], categories: [], tags: [] });
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await api.searchPrompts(query);
        setResults(data);
      } catch {
        setResults({ prompts: [], categories: [], tags: [] });
      } finally {
        setLoading(false);
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [query]);

  const hasResults = results.prompts.length > 0 || results.categories.length > 0 || results.tags.length > 0;

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput
        data-testid="search-input"
        placeholder="Search prompts, tags, or categories..."
        value={query}
        onValueChange={setQuery}
      />
      <CommandList data-testid="search-results-list">
        {query && !loading && !hasResults && (
          <CommandEmpty>No results found for &ldquo;{query}&rdquo;</CommandEmpty>
        )}
        {loading && (
          <div className="flex items-center justify-center py-6">
            <div className="w-4 h-4 border-2 border-muted-foreground/30 border-t-foreground rounded-full animate-spin" />
          </div>
        )}
        {results.prompts.length > 0 && (
          <CommandGroup heading="Prompts">
            {results.prompts.map(p => (
              <CommandItem
                key={p.id}
                data-testid={`search-result-prompt-${p.id}`}
                onSelect={() => { onSelectPrompt(p); onOpenChange(false); }}
                className="cursor-pointer"
              >
                <FileText className="w-4 h-4 mr-2 text-muted-foreground shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium truncate">{p.title}</span>
                    {p.is_favorite && <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />}
                  </div>
                  <p className="text-xs text-muted-foreground truncate">{p.content?.substring(0, 80)}...</p>
                </div>
                {p.category && (
                  <span className="ml-2 shrink-0 text-[10px] px-1.5 py-0.5 rounded-full" style={{ backgroundColor: `${p.category.color}15`, color: p.category.color }}>
                    {p.category.name}
                  </span>
                )}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {results.categories.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Categories">
              {results.categories.map(c => (
                <CommandItem
                  key={c.id}
                  data-testid={`search-result-category-${c.id}`}
                  onSelect={() => { onSelectCategory(c); onOpenChange(false); }}
                  className="cursor-pointer"
                >
                  <div className="w-3 h-3 rounded-full mr-2 shrink-0" style={{ backgroundColor: c.color }} />
                  <span className="text-sm">{c.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
        {results.tags.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Tags">
              {results.tags.map(t => (
                <CommandItem
                  key={t.id}
                  data-testid={`search-result-tag-${t.id}`}
                  onSelect={() => { onSelectTag(t); onOpenChange(false); }}
                  className="cursor-pointer"
                >
                  <Hash className="w-3.5 h-3.5 mr-2" style={{ color: t.color }} />
                  <span className="text-sm">{t.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
        {!query && (
          <div className="px-4 py-8 text-center">
            <p className="text-sm text-muted-foreground">Start typing to search your prompts...</p>
            <p className="text-xs text-muted-foreground/60 mt-1">Search by title, content, tags, or categories</p>
          </div>
        )}
      </CommandList>
    </CommandDialog>
  );
}
