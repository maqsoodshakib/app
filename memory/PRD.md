# Prompt Store - PRD

## Problem Statement
Build a premium prompt management system called "Prompt Store" with Stripe/Apple-inspired dark mode UI. A local-first web app for managing thousands of prompts with categories, tags, favorites, full-text search, version history, variations, and export/import.

## Architecture
- **Frontend**: React 19 + Tailwind CSS + Framer Motion + shadcn/ui
- **Backend**: FastAPI + Motor (async MongoDB driver)
- **Database**: MongoDB with text indexes for full-text search
- **Fonts**: Outfit (headings), Inter (body), JetBrains Mono (code)

## User Personas
1. **AI Power Users**: Manage 100s of prompts for different LLMs
2. **Content Creators**: Organize writing/marketing prompts
3. **Developers**: Store code generation and debugging prompts

## Core Requirements
- No authentication (open access)
- Dark mode default with light mode toggle
- Grid/list view modes
- Full-text search via Cmd+K command palette
- CRUD for prompts, categories, tags
- Prompt variations and version history
- Export (JSON, Markdown, CSV) and Import
- One-click copy to clipboard
- Favorites system

## What's Been Implemented (2026-04-10)
- [x] Complete FastAPI backend with 20+ API endpoints
- [x] MongoDB with text indexes, auto-seeding 20 prompts
- [x] Dark mode Stripe/Apple aesthetic UI
- [x] Sidebar with categories, tags, quick filters
- [x] Prompt cards (grid/list view) with hover animations
- [x] Slide-in prompt editor panel
- [x] Cmd+K command search palette
- [x] Category management (CRUD + color picker)
- [x] Tag management (CRUD + color picker)
- [x] Favorites toggle with animation
- [x] One-click copy to clipboard
- [x] Version history with restore
- [x] Prompt variations
- [x] Export (JSON/Markdown/CSV) and Import
- [x] Theme toggle (dark/light)
- [x] Keyboard shortcuts (Cmd+K, Cmd+N, Escape)
- [x] Toast notifications
- [x] Context menu on categories

## Testing Results
- Backend: 100% (20/20 endpoints passing)
- Frontend: 95% (minor overlay badge issue fixed)

## Prioritized Backlog
### P1
- Virtual scrolling for 1000+ prompts
- Drag-to-reorder categories
- Keyboard navigation in prompt list

### P2
- Side-by-side diff view in version history
- Prompt templates
- Bulk operations (delete, move, tag)
- Auto-save drafts to localStorage

### P3
- Nested categories (folder tree)
- Prompt usage analytics
- Custom keyboard shortcut configuration
