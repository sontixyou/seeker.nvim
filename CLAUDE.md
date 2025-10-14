# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Seeker** is a high-performance fuzzy finder plugin for Neovim built with TypeScript and Deno via denops.vim. It provides 4 picker types: find_files, git_files, grep_string, and live_grep.

**Runtime**: Deno (via denops.vim framework)
**Testing**: vitest with npm
**Branch**: Development work happens on feature branches like `001-neovim-typescript-vitest`

## Development Commands

### Testing
```bash
# Run all tests (uses npm through deno task)
deno task test

# Watch mode for TDD
deno task test:watch

# Run specific test file
npm run test tests/unit/fuzzy_matcher.test.ts

# Coverage report
deno task coverage

# UI mode
deno task test:ui
```

### Code Quality
```bash
# Type checking
deno check denops/seeker/main.ts

# Lint code
deno task lint

# Format code
deno task fmt

# Check formatting without changes
deno task fmt:check
```

### Manual Testing in Neovim
To test the plugin during development:
1. Ensure denops.vim is installed in your Neovim config
2. Add this repo to your Neovim runtimepath
3. Invoke pickers: `:call denops#notify('seeker', 'findFiles', [])`

## Architecture Overview

### Denops Integration Pattern
The plugin uses denops.vim's dispatcher pattern. The entry point (`denops/seeker/main.ts`) exports a `main` function that registers dispatcher methods. Each picker function receives the `denops` instance for Neovim RPC communication.

### Key Architectural Principles

**Performance-Critical Patterns**:
- Batch Neovim RPC calls using `batch.collect()` to minimize roundtrips
- Virtual scrolling: only render 20-50 visible items, not entire result sets
- Incremental UI updates: update every 50 matches during streaming, not per-match
- Debouncing: 200ms for file operations, 300ms for grep operations
- Profile hot paths with `performance.now()` to meet targets (<100ms for 10k files)

**Picker State Management**:
Each picker creates a `PickerInstance` that owns:
- Floating window ID and buffer ID
- Current query string and filtered results
- Selected item index
- Picker state (idle/searching/filtering)

The instance is kept alive until the picker closes to maintain state across user input.

**Error Handling Pattern**:
- Check external tool availability (git, ripgrep) before picker invocation
- Display user-friendly error messages in Neovim via `denops.call()`
- Never crash Neovim - always catch and handle errors gracefully
- Use `handleError()` utility for consistent error messaging

### Layer Responsibilities

**Pickers Layer** (`pickers/`):
- Orchestrate: file discovery → fuzzy matching → UI rendering
- Own picker lifecycle and state management
- Handle user input events (navigation, selection, query updates)

**Fuzzy Layer** (`fuzzy/`):
- Implement fzf v2 algorithm using fast-fuzzy library
- Score matches based on: consecutive chars, word boundaries, position
- Return sorted results with score and match positions

**UI Layer** (`ui/`):
- Create/destroy floating windows via Neovim API
- Virtual scrolling for large datasets
- Debounced input handling to prevent thrashing
- Render highlighted matches in real-time

**Utils Layer** (`utils/`):
- `file_system.ts`: File discovery with .gitignore support (via ignore package)
- `external_tools.ts`: Validate and invoke git/ripgrep with proper error handling
- `batch_rpc.ts`: Batch Neovim RPC calls for performance
- `debounce.ts`: Debounce user input to control update frequency

## Critical Technical Details

### Fuzzy Matching Implementation
Uses `fast-fuzzy` library (npm package) for fzf v2-style matching. The matcher:
- Scores based on: consecutive character matches, word boundary matches, early matches
- Returns `{ score: number, positions: number[] }` for highlighting
- Handles 50k+ items efficiently with proper indexing

### File Discovery Strategy
1. **Primary**: Use ripgrep with `--files` flag (fastest, native .gitignore support)
2. **Fallback**: Deno.readDir recursive walk + ignore package for .gitignore parsing
3. Always check tool availability before invocation
4. Return absolute paths but display relative paths in UI

### Text Search (Grep) Strategy
- Use ripgrep with `--json` output for structured streaming results
- Parse JSON lines incrementally, don't buffer entire output
- Each match includes: path, line number, line text, match positions
- Display clear error if ripgrep not installed (don't fail silently)

### Neovim RPC Optimization
**Anti-pattern**: Calling `denops.call()` in a loop for each item
```typescript
// BAD: N roundtrips for N items
for (const item of items) {
  await denops.call('setline', [item]);
}
```

**Correct pattern**: Batch operations
```typescript
// GOOD: 1 roundtrip for N items
await denops.batch(
  ...items.map((item, idx) => ['setline', [idx + 1, item]])
);
```

## Data Model Key Types

**FileItem**: Represents a file in find_files/git_files
```typescript
{ path: string, absolutePath: string, score?: number, positions?: number[] }
```

**SearchResult**: Represents a grep match
```typescript
{ path: string, absolutePath: string, lineNumber: number, lineText: string, matches: Match[] }
```

**PickerInstance**: Runtime state for active picker
```typescript
{ id: string, type: PickerType, query: string, items: T[], filteredItems: T[], selectedIndex: number, windowId: number, bufferId: number, state: PickerState }
```

See `denops/seeker/types/index.ts` for complete type definitions.

## Testing Strategy

### Test Organization
- `tests/unit/`: Pure functions (fuzzy matcher, validators, utils)
- `tests/integration/`: Picker workflows with mocked denops
- `tests/contract/`: API contract validation
- `tests/performance/`: Benchmark against performance targets

### TDD Workflow
The project follows strict TDD:
1. Write failing test first
2. Implement minimal code to pass
3. Refactor for performance/clarity
4. Tests must cover: happy path, edge cases, error conditions

### Performance Benchmarks
Tests in `tests/performance/` validate:
- File list load: <500ms for 10k files
- Fuzzy match: <100ms for 50k items
- UI render: <16ms per frame (60fps)

Run benchmarks after optimizations to verify improvements.

## Project Specifications

Detailed specs are in `specs/001-neovim-typescript-vitest/`:
- `spec.md`: Feature requirements and acceptance criteria
- `plan.md`: Implementation phases and task breakdown
- `data-model.md`: Complete data model documentation
- `contracts/picker-api.md`: Public API contract for each picker
- `research.md`: Technical research findings (fuzzy algorithms, tools)

Refer to these when implementing new features or debugging behavior.

## Common Patterns

### Adding a New Picker
1. Create `denops/seeker/pickers/my_picker.ts`
2. Export async function: `async myPicker(denops: Denops, options: MyOptions)`
3. Register dispatcher in `denops/seeker/main.ts`
4. Add types to `denops/seeker/types/index.ts`
5. Write tests: unit → integration → contract
6. Update API docs in `specs/*/contracts/`

### Performance Optimization Checklist
- [ ] Batch all Neovim RPC calls
- [ ] Profile with `performance.now()` to find bottlenecks
- [ ] Use virtual scrolling for >100 items
- [ ] Debounce user input appropriately
- [ ] Stream large results incrementally (update UI every 50 matches)
- [ ] Run performance benchmarks to validate

### Debugging Checklist
- Check denops logs: `:messages` in Neovim
- Use `logDebug()` from `utils/error_handler.ts`
- Run type checking: `deno check denops/seeker/main.ts`
- Run specific test: `npm run test path/to/test.test.ts`
- Verify external tools: `git --version`, `rg --version`

## External Dependencies

**Runtime (must be installed by users)**:
- denops.vim: Deno plugin framework for Neovim
- Deno: Runtime for TypeScript
- git: Required for git_files picker (optional)
- ripgrep: Required for grep_string and live_grep pickers (optional)

**NPM packages (bundled)**:
- fast-fuzzy: Fuzzy matching algorithm
- ignore: .gitignore parsing

**Dev dependencies**:
- vitest: Test runner
- typescript: Type checking

## Key Files

- `denops/seeker/main.ts` - Denops entry point and dispatcher
- `denops/seeker/types/index.ts` - All TypeScript type definitions
- `vitest.config.ts` - Test configuration
- `deno.json` - Deno tasks and compiler options
- `package.json` - NPM dependencies and scripts

---

*Last updated: 2025-101-14*
