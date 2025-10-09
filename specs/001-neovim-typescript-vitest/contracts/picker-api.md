# Picker API Contract

This document defines the public API contract for all picker types in the Seeker fuzzy finder plugin.

## Denops API Functions

All pickers are invoked through denops dispatcher methods. These methods are callable from Vim/Neovim via:
```vim
:call denops#notify('seeker', 'methodName', [args])
```

---

## 1. find_files

**Purpose**: List and fuzzy search all files in current directory, respecting .gitignore

**Signature**:
```typescript
async findFiles(options?: FindFilesOptions): Promise<void>
```

**Parameters**:
```typescript
interface FindFilesOptions {
  cwd?: string;              // Working directory (default: current buffer's directory)
  respectGitignore?: boolean; // Honor .gitignore rules (default: true)
  hidden?: boolean;           // Include hidden files (default: false)
  maxDepth?: number;          // Max directory depth (default: unlimited)
}
```

**Behavior**:
1. Opens floating window with empty query
2. Discovers files in `cwd` (async)
3. Filters out .gitignore'd files if `respectGitignore` is true
4. Displays all files initially
5. As user types, applies fuzzy matching in real-time
6. Selected file opens in current window

**Success Criteria**:
- Window opens within 100ms
- Initial file list loads within 100ms for ≤10k files
- Fuzzy match updates within 100ms for ≤10k files
- .gitignore rules correctly applied
- Hidden files excluded unless `hidden: true`

**Error Cases**:
- Invalid `cwd`: Display error "Directory not found: {path}"
- No files found: Display "No files found"
- Permission denied: Display "Permission denied: {path}"

**Example Call**:
```vim
" Open find_files with defaults
:call denops#notify('seeker', 'findFiles', [])

" Open in specific directory
:call denops#notify('seeker', 'findFiles', [{'cwd': '/path/to/dir'}])
```

---

## 2. git_files

**Purpose**: List and fuzzy search only Git-tracked files

**Signature**:
```typescript
async gitFiles(options?: GitFilesOptions): Promise<void>
```

**Parameters**:
```typescript
interface GitFilesOptions {
  cwd?: string;           // Working directory (default: current buffer's directory)
  showUntracked?: boolean; // Include untracked files (default: false)
  showIgnored?: boolean;   // Include ignored files (default: false)
}
```

**Behavior**:
1. Checks if `git` command is available
2. If not available: Display error and return
3. Checks if `cwd` is within a Git repository
4. If not: Display error "Not a git repository"
5. Executes `git ls-files` to get file list
6. Opens floating window and displays results
7. Applies fuzzy matching as user types

**Success Criteria**:
- Git availability checked before opening window
- Clear error if git not found
- Only Git-tracked files shown (unless options override)
- Performance targets same as find_files

**Error Cases**:
- Git not installed: "Error: git command not found. Install git to use git_files."
- Not in Git repo: "Error: Not a git repository"
- Git command failed: "Error: git ls-files failed: {stderr}"

**Example Call**:
```vim
" Open git_files with defaults
:call denops#notify('seeker', 'gitFiles', [])

" Include untracked files
:call denops#notify('seeker', 'gitFiles', [{'showUntracked': v:true}])
```

---

## 3. grep_string

**Purpose**: Search for text under cursor or selection across the project

**Signature**:
```typescript
async grepString(options?: GrepStringOptions): Promise<void>
```

**Parameters**:
```typescript
interface GrepStringOptions {
  cwd?: string;              // Working directory (default: current buffer's directory)
  searchTerm?: string;       // Explicit search term (default: word under cursor)
  respectGitignore?: boolean; // Honor .gitignore rules (default: true)
  caseSensitive?: boolean;   // Case-sensitive search (default: false)
}
```

**Behavior**:
1. If `searchTerm` not provided, extracts word under cursor (or visual selection)
2. Checks if `ripgrep` is available
3. If not available: Display error and return
4. Executes ripgrep with search term
5. Opens floating window with results
6. Displays: filename, line number, line content with match highlighted
7. User can fuzzy filter results further

**Success Criteria**:
- Ripgrep availability checked before search
- Word under cursor correctly extracted
- Visual selection correctly extracted
- Results show within 500ms for typical codebases
- Binary files skipped
- Files >10MB skipped
- Match context clearly displayed

**Error Cases**:
- Ripgrep not installed: "Error: ripgrep not found. Install ripgrep to use grep features."
- No word under cursor: "Error: No word under cursor"
- Search returned no results: "No matches found for '{searchTerm}'"
- Ripgrep failed: "Error: Search failed: {stderr}"

**Example Call**:
```vim
" Search word under cursor
:call denops#notify('seeker', 'grepString', [])

" Search explicit term
:call denops#notify('seeker', 'grepString', [{'searchTerm': 'function'}])

" Visual mode: search selected text
:call denops#notify('seeker', 'grepString', [{'searchTerm': @*}])
```

---

## 4. live_grep

**Purpose**: Real-time incremental text search across the project

**Signature**:
```typescript
async liveGrep(options?: LiveGrepOptions): Promise<void>
```

**Parameters**:
```typescript
interface LiveGrepOptions {
  cwd?: string;              // Working directory (default: current buffer's directory)
  respectGitignore?: boolean; // Honor .gitignore rules (default: true)
  caseSensitive?: boolean;   // Case-sensitive search (default: false)
  initialQuery?: string;     // Pre-filled search query (default: empty)
}
```

**Behavior**:
1. Checks if `ripgrep` is available
2. If not available: Display error and return
3. Opens floating window with input prompt
4. As user types, spawns ripgrep with current query (debounced 300ms)
5. Streams results in real-time
6. Updates display incrementally (every 50 matches)
7. Cancels previous search when query changes

**Success Criteria**:
- Ripgrep availability checked before opening
- Query debounced appropriately (300ms)
- Results stream in real-time
- Previous search cancelled when query changes
- UI remains responsive during search
- Empty query shows no results (doesn't search everything)

**Error Cases**:
- Ripgrep not installed: "Error: ripgrep not found. Install ripgrep to use live_grep."
- Search failed: "Error: Search failed: {stderr}"
- No results: "No matches found"

**Example Call**:
```vim
" Open live_grep with empty query
:call denops#notify('seeker', 'liveGrep', [])

" Open with initial query
:call denops#notify('seeker', 'liveGrep', [{'initialQuery': 'TODO'}])
```

---

## Common Behaviors

### Window Management

All pickers create a floating window with:
- **Position**: Centered in editor viewport
- **Size**: 60% width, 40% height (minimum 20 cols × 10 rows)
- **Border**: Rounded
- **Title**: Picker type name
- **Input prompt**: Top line of window

### Keybindings

All pickers support these default keybindings (buffer-local):

| Key | Action |
|-----|--------|
| `<CR>` | Select current item and open |
| `<Esc>` | Close picker without selection |
| `<C-c>` | Close picker without selection |
| `<C-n>` / `<Down>` | Move to next item |
| `<C-p>` / `<Up>` | Move to previous item |
| `<C-j>` | Move to next item |
| `<C-k>` | Move to previous item |
| Any printable character | Append to search query |
| `<BS>` | Remove last character from query |
| `<C-u>` | Clear entire query |

### Display Format

**File pickers** (find_files, git_files):
```
> {query}
{relative/path/to/file1.ts}
{relative/path/to/file2.ts}
{relative/path/to/file3.ts}
...
```

**Grep pickers** (grep_string, live_grep):
```
> {query}
{relative/path/to/file.ts:42} {line content with match highlighted}
{relative/path/to/file.ts:57} {line content with match highlighted}
...
```

### Performance Guarantees

- **Response time**: <100ms for ≤10k items, <500ms for ≤50k items
- **Debouncing**: 200ms for file searches, 300ms for live grep
- **Virtual scrolling**: Only render 20-50 visible items
- **Incremental updates**: Update UI every 50 matches during streaming

### Error Handling

All errors follow this pattern:
1. Display error message in floating window or status line
2. Do not open picker if prerequisite check fails
3. Log error details to console for debugging
4. Return gracefully without crashing Neovim

---

## Contract Tests

Each picker must pass these contract tests:

### find_files Tests
```typescript
describe('findFiles', () => {
  it('opens floating window');
  it('lists files from cwd');
  it('respects .gitignore by default');
  it('includes hidden files when hidden=true');
  it('applies fuzzy matching to file paths');
  it('handles empty directory gracefully');
  it('handles invalid cwd with error message');
  it('opens selected file in current window');
  it('responds within 100ms for 10k files');
});
```

### git_files Tests
```typescript
describe('gitFiles', () => {
  it('checks git availability before opening');
  it('displays error if git not found');
  it('displays error if not in git repo');
  it('lists only git-tracked files by default');
  it('includes untracked files when showUntracked=true');
  it('applies fuzzy matching to file paths');
  it('opens selected file in current window');
});
```

### grep_string Tests
```typescript
describe('grepString', () => {
  it('checks ripgrep availability before opening');
  it('displays error if ripgrep not found');
  it('extracts word under cursor by default');
  it('uses explicit searchTerm if provided');
  it('displays results with line numbers and content');
  it('skips binary files');
  it('skips files larger than 10MB');
  it('navigates to correct line on selection');
  it('handles no results gracefully');
});
```

### live_grep Tests
```typescript
describe('liveGrep', () => {
  it('checks ripgrep availability before opening');
  it('displays error if ripgrep not found');
  it('opens with empty query');
  it('debounces search input by 300ms');
  it('streams results incrementally');
  it('cancels previous search on query change');
  it('updates UI every 50 matches');
  it('handles empty query (shows no results)');
  it('navigates to correct line on selection');
});
```

---

## Versioning

**Current Version**: 1.0.0

**Breaking Changes**:
- Any change to function signatures
- Changes to default behaviors
- Removal of options

**Non-Breaking Changes**:
- Addition of new optional parameters
- Performance improvements
- Bug fixes

---

*API Contract version 1.0 - Updated 2025-10-09*
