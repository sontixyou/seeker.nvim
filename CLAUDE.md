# Claude Code Context: Seeker - Neovim Fuzzy Finder Plugin

**Project**: Seeker
**Type**: Neovim Plugin
**Language**: TypeScript
**Runtime**: Deno (via denops.vim)
**Testing**: vitest

---

## Project Overview

Seeker is a high-performance fuzzy finder plugin for Neovim that provides:
- Fast file search with fuzzy matching
- Git-tracked file filtering
- Text search capabilities (grep)
- Real-time incremental search
- Floating window UI

**Performance Targets**:
- <100ms response for ≤10k files
- <500ms response for ≤50k files
- Real-time incremental updates

---

## Technology Stack

### Core Dependencies
- **denops.vim**: Deno-based plugin framework for Vim/Neovim
- **vite**: Build tool
- **vitest**: Testing framework
- **TypeScript**: Primary language

### External Tools (Runtime)
- **git**: For git_files picker (optional)
- **ripgrep**: For grep_string and live_grep (optional)

### Key Libraries (from research)
- **fzy.js** or **fast-fuzzy**: Fuzzy matching algorithm
- **ignore**: .gitignore parsing (npm package)

---

## Architecture

### Directory Structure
```
denops/seeker/
├── main.ts              # Denops entry point
├── pickers/             # Four picker implementations
│   ├── find_files.ts
│   ├── git_files.ts
│   ├── grep_string.ts
│   └── live_grep.ts
├── fuzzy/               # Fuzzy matching logic
│   ├── matcher.ts
│   └── scorer.ts
├── ui/                  # UI management
│   ├── floating_window.ts
│   └── renderer.ts
├── utils/               # Utilities
│   ├── file_system.ts
│   ├── external_tools.ts
│   └── validators.ts
└── types/
    └── index.ts

tests/
├── unit/
├── integration/
└── contract/
```

### Key Components

**Pickers** (4 types):
- `find_files`: Lists all files, respects .gitignore
- `git_files`: Lists Git-tracked files only
- `grep_string`: Searches for word under cursor
- `live_grep`: Real-time incremental text search

**Fuzzy Matcher**:
- fzf v2 algorithm (Smith-Waterman based)
- Scores matches based on: word boundaries, consecutive chars, position

**UI Layer**:
- Neovim floating windows (centered, rounded border)
- Virtual scrolling for large result sets (20-50 visible items)
- Debounced input (200ms for files, 300ms for grep)

---

## Data Model

### Core Entities

**FileItem**:
```typescript
interface FileItem {
  path: string;           // Relative path
  absolutePath: string;   // Full path
  score?: number;         // Fuzzy match score
  positions?: number[];   // Match positions
}
```

**SearchResult**:
```typescript
interface SearchResult {
  path: string;
  absolutePath: string;
  lineNumber: number;
  lineText: string;
  matches: Match[];
  score?: number;
}
```

**PickerInstance**:
```typescript
interface PickerInstance {
  id: string;
  type: PickerType;
  query: string;
  items: Array<FileItem | SearchResult>;
  filteredItems: Array<FileItem | SearchResult>;
  selectedIndex: number;
  windowId: number;
  bufferId: number;
  state: PickerState;
}
```

See `/specs/001-neovim-typescript-vitest/data-model.md` for complete data model.

---

## API Contract

All pickers exposed via denops dispatcher:

```vim
:call denops#notify('seeker', 'findFiles', [options])
:call denops#notify('seeker', 'gitFiles', [options])
:call denops#notify('seeker', 'grepString', [options])
:call denops#notify('seeker', 'liveGrep', [options])
```

### Common Keybindings
- `<CR>`: Select and open
- `<Esc>`: Close picker
- `<C-n>/<C-p>`: Navigate items
- `<BS>`: Delete character
- `<C-u>`: Clear query

See `/specs/001-neovim-typescript-vitest/contracts/picker-api.md` for full API.

---

## Development Principles

### Test-Driven Development
1. Write tests first
2. Tests must fail
3. Implement to pass tests
4. Refactor

### Performance Optimization
- Batch Neovim RPC calls using `batch.collect()`
- Debounce user input appropriately
- Virtual scrolling for large datasets
- Incremental UI updates (every 50 matches)
- Profile hot paths with `performance.now()`

### Error Handling
- Check external tool availability before use
- Display clear error messages to user
- Fail gracefully without crashing Neovim
- Log errors for debugging

---

## Key Technical Decisions

### Fuzzy Matching
**Decision**: Use fzy.js or fast-fuzzy
**Why**: Battle-tested, handles 50k+ items efficiently
**Alternative**: Custom fzf v2 implementation if needed

### File Discovery
**Decision**: Use ripgrep --files + ignore package
**Why**: Fastest available, respects .gitignore natively
**Fallback**: Deno.readDir recursive walk

### Text Search
**Decision**: ripgrep with --json output
**Why**: Streaming results, structured output, extremely fast
**Error handling**: Clear message if not installed

### UI Framework
**Decision**: Neovim floating windows via denops
**Why**: Native performance, full type safety
**Features**: Virtual scrolling, debounced updates

---

## Performance Constraints

### Hard Limits
- **File size**: 10MB max for grep operations
- **Binary files**: Excluded from grep
- **Max results displayed**: 1,000 items (configurable)
- **Virtual scroll window**: 20-50 visible items

### Timing Targets
- File list load: <500ms for 10k files
- Fuzzy match update: <100ms for 50k items
- UI render: <16ms (60fps)
- Search debounce: 150-300ms

---

## Current Status

**Feature Branch**: `001-neovim-typescript-vitest`

**Completed**:
- ✅ Feature specification with clarifications
- ✅ Technical research
- ✅ Data model design
- ✅ API contracts defined
- ✅ Quickstart guide created

**Next Steps**:
1. Run `/tasks` to generate implementation tasks
2. Implement core fuzzy matching
3. Build picker infrastructure
4. Implement each picker type
5. Create UI layer
6. Add tests
7. Performance optimization

---

## References

**Documentation**:
- [Feature Spec](./specs/001-neovim-typescript-vitest/spec.md)
- [Implementation Plan](./specs/001-neovim-typescript-vitest/plan.md)
- [Research](./specs/001-neovim-typescript-vitest/research.md)
- [Data Model](./specs/001-neovim-typescript-vitest/data-model.md)
- [API Contract](./specs/001-neovim-typescript-vitest/contracts/picker-api.md)
- [Quickstart](./specs/001-neovim-typescript-vitest/quickstart.md)

**External**:
- [Denops Documentation](https://vim-denops.github.io/denops-documentation/)
- [Neovim API](https://neovim.io/doc/user/api.html)
- [Ripgrep Guide](https://github.com/BurntSushi/ripgrep/blob/master/GUIDE.md)

---

*Last updated: 2025-10-09*
