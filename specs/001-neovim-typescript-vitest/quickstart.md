# Quickstart Guide: Seeker Fuzzy Finder

This guide walks through basic usage of the Seeker fuzzy finder plugin and serves as a manual integration test.

## Prerequisites

Before using Seeker, ensure you have:

1. **Neovim** (v0.9.0 or later)
2. **Deno** (v1.30 or later) - Required by denops.vim
3. **denops.vim** plugin installed
4. **Git** (for git_files picker)
5. **ripgrep** (for grep_string and live_grep pickers)

### Verify Prerequisites

```bash
# Check Neovim version
nvim --version | head -n1

# Check Deno installation
deno --version

# Check Git installation
git --version

# Check ripgrep installation
rg --version
```

## Installation

### Using vim-plug

```vim
Plug 'vim-denops/denops.vim'
Plug 'your-username/seeker.nvim'
```

### Using packer.nvim

```lua
use {
  'your-username/seeker.nvim',
  requires = { 'vim-denops/denops.vim' }
}
```

### Manual Installation

```bash
# Clone to Neovim config directory
git clone https://github.com/your-username/seeker.nvim \
  ~/.config/nvim/pack/plugins/start/seeker.nvim
```

## Basic Usage

### 1. Find Files (find_files)

Search for files in your project directory.

**Open the picker**:
```vim
:call denops#notify('seeker', 'findFiles', [])
```

**Usage flow**:
1. Opens floating window in center of screen
2. Type partial filename (e.g., "contr" to find "controller.ts")
3. Results update in real-time as you type
4. Use `<C-n>`/`<C-p>` or arrow keys to navigate
5. Press `<CR>` to open selected file
6. Press `<Esc>` to cancel

**Expected behavior**:
- ✅ Window opens within 100ms
- ✅ Shows all files from current directory
- ✅ Respects .gitignore (node_modules, dist, etc. excluded)
- ✅ Fuzzy matching works ("fts" matches "src/utils/file_tools.ts")
- ✅ Results sorted by relevance

**Example query sequence**:
```
Type: "util"
Results: src/utils/validators.ts, src/utils/file_system.ts, ...

Type: "utils"
Results: src/utils/file_system.ts, src/utils/validators.ts, ...

Type: "uva"
Results: src/utils/validators.ts (fuzzy match: u-va)
```

---

### 2. Git Files (git_files)

Search only files tracked by Git.

**Open the picker**:
```vim
:call denops#notify('seeker', 'gitFiles', [])
```

**Usage flow**:
1. Verifies you're in a Git repository
2. Lists only Git-tracked files
3. Same fuzzy matching behavior as find_files

**Expected behavior**:
- ✅ Shows only committed/staged files
- ✅ Excludes untracked files (unless configured)
- ✅ Faster than find_files for large projects
- ✅ Clear error if not in Git repo
- ✅ Clear error if git command not found

**Test scenarios**:

**Scenario 1: Inside Git repository**
```vim
:cd ~/my-git-project
:call denops#notify('seeker', 'gitFiles', [])
" Expected: Lists all tracked files
```

**Scenario 2: Outside Git repository**
```vim
:cd /tmp
:call denops#notify('seeker', 'gitFiles', [])
" Expected: Error message "Not a git repository"
```

**Scenario 3: Git not installed**
```vim
" (After temporarily removing git from PATH)
:call denops#notify('seeker', 'gitFiles', [])
" Expected: Error message "git command not found. Install git to use git_files."
```

---

### 3. Grep String (grep_string)

Search for text across all project files.

**Open the picker (search word under cursor)**:
```vim
" Place cursor on a function name or variable
:call denops#notify('seeker', 'grepString', [])
```

**Open with explicit search term**:
```vim
:call denops#notify('seeker', 'grepString', [{'searchTerm': 'TODO'}])
```

**Usage flow**:
1. Extracts word under cursor (or uses provided searchTerm)
2. Searches entire project with ripgrep
3. Shows results with filename:line_number and line content
4. Can further filter results with fuzzy matching

**Expected behavior**:
- ✅ Ripgrep availability checked first
- ✅ Word under cursor correctly extracted
- ✅ Search completes within 500ms for typical projects
- ✅ Binary files skipped
- ✅ Files >10MB skipped
- ✅ Results show file path, line number, and line content
- ✅ Selecting result opens file at correct line

**Example usage**:

```typescript
// In src/main.ts, cursor on "searchFiles":
async function searchFiles(query: string) {
  // ...
}
```

```vim
" Cursor on "searchFiles", invoke grep_string
:call denops#notify('seeker', 'grepString', [])
```

**Expected results**:
```
> searchFiles
src/main.ts:42         async function searchFiles(query: string) {
src/types/index.ts:15  export type SearchFilesResult = {
tests/main.test.ts:20  describe('searchFiles', () => {
...
```

**Visual mode selection**:
```vim
" Select text in visual mode, then:
:'<,'>call denops#notify('seeker', 'grepString', [{'searchTerm': @*}])
```

---

### 4. Live Grep (live_grep)

Real-time incremental search as you type.

**Open the picker**:
```vim
:call denops#notify('seeker', 'liveGrep', [])
```

**Open with initial query**:
```vim
:call denops#notify('seeker', 'liveGrep', [{'initialQuery': 'TODO'}])
```

**Usage flow**:
1. Opens floating window with input prompt
2. Type search query
3. Results appear as you type (debounced 300ms)
4. Results stream in real-time
5. Navigate and select like other pickers

**Expected behavior**:
- ✅ Ripgrep availability checked first
- ✅ Empty query shows no results (doesn't search everything)
- ✅ Query debounced by 300ms (avoids overwhelming ripgrep)
- ✅ Results stream incrementally (updates every 50 matches)
- ✅ Previous search cancelled when query changes
- ✅ UI remains responsive during search
- ✅ Selecting result opens file at correct line

**Example usage flow**:

```vim
:call denops#notify('seeker', 'liveGrep', [])
```

**Type sequence**:
```
Type: "f"
(300ms delay)
Results: Too many to show (thousands of matches)

Type: "fu"
(Cancels previous search, 300ms delay)
Results: Hundreds of matches containing "fu"

Type: "func"
(Cancels previous search, 300ms delay)
Results: All lines containing "func" (function, funcName, etc.)

Type: "function search"
(300ms delay)
Results: Lines containing both "function" and "search"
```

---

## Integration Test Checklist

Use this checklist to verify all features work correctly:

### Prerequisites
- [ ] Neovim v0.9.0+ installed
- [ ] Deno installed and in PATH
- [ ] denops.vim plugin installed
- [ ] Git installed (for git_files)
- [ ] ripgrep installed (for grep features)

### find_files
- [ ] Opens floating window centered on screen
- [ ] Lists files from current directory
- [ ] Respects .gitignore rules
- [ ] Excludes hidden files by default
- [ ] Fuzzy matching works correctly
- [ ] Results sorted by relevance
- [ ] Navigation with arrow keys works
- [ ] Navigation with Ctrl-n/Ctrl-p works
- [ ] Enter opens selected file
- [ ] Escape closes picker
- [ ] Query updates filter results in real-time
- [ ] Backspace removes characters from query
- [ ] Ctrl-u clears entire query
- [ ] Performance: <100ms for 10k files

### git_files
- [ ] Error displayed if git not found
- [ ] Error displayed if not in git repo
- [ ] Lists only git-tracked files
- [ ] Fuzzy matching works
- [ ] Opens selected file correctly
- [ ] All navigation keybindings work

### grep_string
- [ ] Error displayed if ripgrep not found
- [ ] Extracts word under cursor correctly
- [ ] Accepts explicit searchTerm parameter
- [ ] Results show filename:line_number format
- [ ] Results show line content with context
- [ ] Binary files excluded from results
- [ ] Large files (>10MB) excluded
- [ ] Opens file at correct line number
- [ ] Handles no results gracefully
- [ ] All navigation keybindings work

### live_grep
- [ ] Error displayed if ripgrep not found
- [ ] Opens with empty query
- [ ] Empty query shows no results
- [ ] Typing triggers search (debounced)
- [ ] Results stream incrementally
- [ ] Previous search cancelled on query change
- [ ] UI remains responsive during search
- [ ] Opens file at correct line number
- [ ] All navigation keybindings work

### UI/UX
- [ ] Floating window has rounded border
- [ ] Window title shows picker type
- [ ] Window size appropriate (60% width, 40% height)
- [ ] Window centered in viewport
- [ ] Input prompt visible at top
- [ ] Current selection highlighted
- [ ] Scrolling works with many results
- [ ] Virtual scrolling efficient with 50k+ items

### Error Handling
- [ ] Invalid directory shows clear error
- [ ] Permission denied shows clear error
- [ ] Missing tool (git/ripgrep) shows helpful error
- [ ] Empty results show "No matches found"
- [ ] Errors don't crash Neovim
- [ ] Can recover from errors without restart

---

## Common Keybindings Reference

| Key | Action |
|-----|--------|
| `<CR>` | Select and open |
| `<Esc>` | Close picker |
| `<C-c>` | Close picker |
| `<C-n>` | Next item |
| `<C-p>` | Previous item |
| `<Down>` | Next item |
| `<Up>` | Previous item |
| `<C-j>` | Next item |
| `<C-k>` | Previous item |
| `<BS>` | Delete character |
| `<C-u>` | Clear query |

---

## Advanced Configuration

### Custom Keybindings

```vim
" Map to convenient keys
nnoremap <leader>ff :call denops#notify('seeker', 'findFiles', [])<CR>
nnoremap <leader>fg :call denops#notify('seeker', 'gitFiles', [])<CR>
nnoremap <leader>fw :call denops#notify('seeker', 'grepString', [])<CR>
nnoremap <leader>fs :call denops#notify('seeker', 'liveGrep', [])<CR>
```

### Custom Options

```vim
" Find files including hidden files
nnoremap <leader>fh :call denops#notify('seeker', 'findFiles', [{'hidden': v:true}])<CR>

" Search in specific directory
nnoremap <leader>fd :call denops#notify('seeker', 'findFiles', [{'cwd': '/path/to/dir'}])<CR>

" Case-sensitive live grep
nnoremap <leader>fS :call denops#notify('seeker', 'liveGrep', [{'caseSensitive': v:true}])<CR>
```

---

## Troubleshooting

### Picker doesn't open

**Check denops.vim is loaded**:
```vim
:echo denops#plugin#is_loaded('seeker')
" Should return 1
```

**Check for errors**:
```vim
:messages
```

### "git command not found" error

Install Git:
```bash
# macOS
brew install git

# Ubuntu/Debian
sudo apt-get install git

# Arch
sudo pacman -S git
```

### "ripgrep not found" error

Install ripgrep:
```bash
# macOS
brew install ripgrep

# Ubuntu/Debian
sudo apt-get install ripgrep

# Arch
sudo pacman -S ripgrep

# Cargo
cargo install ripgrep
```

### Slow performance

- Check file count: `find . -type f | wc -l`
- If >50k files, add more .gitignore rules
- Consider using git_files instead of find_files
- Check if .git directory is being scanned (shouldn't be)

### Files not showing up

- Verify .gitignore isn't too aggressive
- Try `hidden: true` option for hidden files
- Check file permissions
- Verify you're in correct directory (`:pwd`)

---

## Performance Benchmarks

Expected performance on typical hardware:

| Operation | 10k files | 50k files | 100k files |
|-----------|-----------|-----------|------------|
| find_files | <100ms | <500ms | <1s |
| git_files | <100ms | <300ms | <600ms |
| grep_string | <300ms | <500ms | <1s |
| live_grep | <300ms | <500ms | <1s |

*Hardware: 2020 MacBook Pro, M1, 16GB RAM*

---

## Next Steps

- Read [API Contract](./contracts/picker-api.md) for detailed API documentation
- Read [Data Model](./data-model.md) for internal data structures
- Check [Research](./research.md) for technical implementation details
- Review test files for usage examples

---

*Quickstart Guide version 1.0 - Updated 2025-10-09*
