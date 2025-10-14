# seeker.nvim

A high-performance fuzzy finder plugin for Neovim, built with TypeScript and powered by denops.vim.

## Features

- 🚀 **Fast**: <100ms for 10k files, <500ms for 50k files
- 🔍 **4 Picker Types**: Find files, Git files, grep string, live grep
- 🎯 **Fuzzy Matching**: Intelligent scoring and ranking
- 📁 **Gitignore Support**: Respects .gitignore by default
- ⚡ **Streaming Results**: Real-time incremental updates
- 🎨 **Beautiful UI**: Centered floating windows with rounded borders
- 🔧 **Configurable**: Flexible options for all pickers

## Requirements

- Neovim 0.9+ with floating window support
- [denops.vim](https://github.com/vim-denops/denops.vim)
- [Deno](https://deno.land/) runtime
- Optional: [ripgrep](https://github.com/BurntSushi/ripgrep) (for grep features)
- Optional: git (for git_files picker)

## Installation

### Using [lazy.nvim](https://github.com/folke/lazy.nvim)

```lua
{
  "your-username/seeker.nvim",
  dependencies = {
    "vim-denops/denops.vim",
  },
  config = function()
    -- Optional: Set up keymaps
    vim.keymap.set('n', '<leader>ff', '<cmd>call denops#notify("seeker", "findFiles", [])<cr>', { desc = 'Find Files' })
    vim.keymap.set('n', '<leader>fg', '<cmd>call denops#notify("seeker", "gitFiles", [])<cr>', { desc = 'Git Files' })
    vim.keymap.set('n', '<leader>fs', '<cmd>call denops#notify("seeker", "grepString", [])<cr>', { desc = 'Grep String' })
    vim.keymap.set('n', '<leader>fl', '<cmd>call denops#notify("seeker", "liveGrep", [])<cr>', { desc = 'Live Grep' })
  end,
}
```

### Using [vim-plug](https://github.com/junegunn/vim-plug)

```vim
Plug 'vim-denops/denops.vim'
Plug 'your-username/seeker.nvim'

" Set up keymaps
nnoremap <leader>ff <cmd>call denops#notify('seeker', 'findFiles', [])<cr>
nnoremap <leader>fg <cmd>call denops#notify('seeker', 'gitFiles', [])<cr>
nnoremap <leader>fs <cmd>call denops#notify('seeker', 'grepString', [])<cr>
nnoremap <leader>fl <cmd>call denops#notify('seeker', 'liveGrep', [])<cr>
```

### Using [packer.nvim](https://github.com/wbthomason/packer.nvim)

```lua
use {
  'your-username/seeker.nvim',
  requires = { 'vim-denops/denops.vim' },
  config = function()
    -- Set up keymaps
    vim.keymap.set('n', '<leader>ff', '<cmd>call denops#notify("seeker", "findFiles", [])<cr>')
    vim.keymap.set('n', '<leader>fg', '<cmd>call denops#notify("seeker", "gitFiles", [])<cr>')
    vim.keymap.set('n', '<leader>fs', '<cmd>call denops#notify("seeker", "grepString", [])<cr>')
    vim.keymap.set('n', '<leader>fl', '<cmd>call denops#notify("seeker", "liveGrep", [])<cr>')
  end
}
```

## Usage

### Find Files

Search for files in the current directory with fuzzy matching and .gitignore support.

```vim
" Basic usage
:call denops#notify('seeker', 'findFiles', [])

" With options
:call denops#notify('seeker', 'findFiles', [{'cwd': '/path/to/dir', 'hidden': v:true}])
```

**Options:**
- `cwd` (string): Working directory (default: current buffer's directory)
- `respectGitignore` (boolean): Honor .gitignore rules (default: true)
- `hidden` (boolean): Include hidden files (default: false)
- `maxDepth` (number): Maximum directory depth (default: unlimited)

### Git Files

List and search only Git-tracked files.

```vim
" Basic usage
:call denops#notify('seeker', 'gitFiles', [])

" Include untracked files
:call denops#notify('seeker', 'gitFiles', [{'showUntracked': v:true}])
```

**Options:**
- `cwd` (string): Working directory (default: current buffer's directory)
- `showUntracked` (boolean): Include untracked files (default: false)
- `showIgnored` (boolean): Include ignored files (default: false)

**Requirements:** Git must be installed and accessible in PATH.

### Grep String

Search for the word under cursor or a specific term across the project.

```vim
" Search word under cursor
:call denops#notify('seeker', 'grepString', [])

" Search specific term
:call denops#notify('seeker', 'grepString', [{'searchTerm': 'function'}])

" Case-sensitive search
:call denops#notify('seeker', 'grepString', [{'caseSensitive': v:true}])
```

**Options:**
- `cwd` (string): Working directory (default: current buffer's directory)
- `searchTerm` (string): Explicit search term (default: word under cursor)
- `respectGitignore` (boolean): Honor .gitignore rules (default: true)
- `caseSensitive` (boolean): Case-sensitive search (default: false)

**Requirements:** ripgrep must be installed and accessible in PATH.

### Live Grep

Real-time incremental text search with streaming results.

```vim
" Open with empty query
:call denops#notify('seeker', 'liveGrep', [])

" Open with initial query
:call denops#notify('seeker', 'liveGrep', [{'initialQuery': 'TODO'}])
```

**Options:**
- `cwd` (string): Working directory (default: current buffer's directory)
- `respectGitignore` (boolean): Honor .gitignore rules (default: true)
- `caseSensitive` (boolean): Case-sensitive search (default: false)
- `initialQuery` (string): Pre-filled search query (default: empty)

**Requirements:** ripgrep must be installed and accessible in PATH.

## Keybindings

All pickers support these default keybindings in the floating window:

| Key | Action |
|-----|--------|
| `<CR>` | Select current item and open |
| `<Esc>` / `<C-c>` | Close picker without selection |
| `<C-n>` / `<Down>` | Move to next item |
| `<C-p>` / `<Up>` | Move to previous item |
| `<C-j>` | Move to next item |
| `<C-k>` | Move to previous item |
| `<BS>` | Remove last character from query |
| `<C-u>` | Clear entire query |

Type any character to filter results with fuzzy matching.

## Configuration Examples

### Lua Configuration

```lua
-- Create custom commands
vim.api.nvim_create_user_command('FindFiles', function()
  vim.fn['denops#notify']('seeker', 'findFiles', {})
end, {})

vim.api.nvim_create_user_command('GitFiles', function()
  vim.fn['denops#notify']('seeker', 'gitFiles', {})
end, {})

vim.api.nvim_create_user_command('GrepString', function()
  vim.fn['denops#notify']('seeker', 'grepString', {})
end, {})

vim.api.nvim_create_user_command('LiveGrep', function()
  vim.fn['denops#notify']('seeker', 'liveGrep', {})
end, {})

-- Keymaps with leader
local opts = { noremap = true, silent = true }
vim.keymap.set('n', '<leader>ff', '<cmd>FindFiles<cr>', vim.tbl_extend('force', opts, { desc = 'Find Files' }))
vim.keymap.set('n', '<leader>fg', '<cmd>GitFiles<cr>', vim.tbl_extend('force', opts, { desc = 'Git Files' }))
vim.keymap.set('n', '<leader>fs', '<cmd>GrepString<cr>', vim.tbl_extend('force', opts, { desc = 'Grep String' }))
vim.keymap.set('n', '<leader>fl', '<cmd>LiveGrep<cr>', vim.tbl_extend('force', opts, { desc = 'Live Grep' }))

-- Visual mode: search selected text
vim.keymap.set('v', '<leader>fs', function()
  -- Get visual selection
  vim.cmd('normal! "vy')
  local searchTerm = vim.fn.getreg('v')
  vim.fn['denops#notify']('seeker', 'grepString', { { searchTerm = searchTerm } })
end, vim.tbl_extend('force', opts, { desc = 'Grep Selection' }))
```

### Vimscript Configuration

```vim
" Create custom commands
command! FindFiles call denops#notify('seeker', 'findFiles', [])
command! GitFiles call denops#notify('seeker', 'gitFiles', [])
command! GrepString call denops#notify('seeker', 'grepString', [])
command! LiveGrep call denops#notify('seeker', 'liveGrep', [])

" Keymaps
nnoremap <silent> <leader>ff <cmd>FindFiles<cr>
nnoremap <silent> <leader>fg <cmd>GitFiles<cr>
nnoremap <silent> <leader>fs <cmd>GrepString<cr>
nnoremap <silent> <leader>fl <cmd>LiveGrep<cr>

" Visual mode: search selected text
vnoremap <silent> <leader>fs :<C-u>call denops#notify('seeker', 'grepString', [{'searchTerm': @*}])<cr>
```

## Performance

Seeker is designed for speed and can handle large codebases efficiently:

- **File Search**: <100ms for 10,000 files, <500ms for 50,000 files
- **Fuzzy Matching**: Optimized with caching and chunking for large datasets
- **Virtual Scrolling**: Only renders visible items (20-50) for smooth performance
- **Incremental Updates**: Updates UI every 50 matches during streaming
- **Debounced Input**: 200ms for file searches, 300ms for live grep

## Troubleshooting

### Plugin not loading

Make sure denops.vim is installed and Deno is available:

```vim
:echo has('nvim') && executable('deno')
" Should return 1
```

### Git files not working

Check if git is installed and accessible:

```bash
git --version
```

### Grep features not working

Check if ripgrep is installed and accessible:

```bash
rg --version
```

Install ripgrep:
- **macOS**: `brew install ripgrep`
- **Ubuntu/Debian**: `apt install ripgrep`
- **Arch Linux**: `pacman -S ripgrep`
- **Windows**: `choco install ripgrep` or download from [GitHub releases](https://github.com/BurntSushi/ripgrep/releases)

### Performance issues

For very large codebases (>100k files), consider:

1. Use `.gitignore` to exclude unnecessary directories
2. Use `git_files` instead of `find_files` when in a git repository
3. Limit search depth with `maxDepth` option

## Development

### Running Tests

```bash
# Run all tests
deno task test

# Run specific test file
deno task test tests/unit/fuzzy_matcher.test.ts

# Run performance benchmarks
deno task test tests/performance/
```

### Type Checking

```bash
deno check denops/seeker/main.ts
```

### Linting

```bash
deno lint
```

### Formatting

```bash
deno fmt
```

## Architecture

Seeker is built with a modular architecture:

```
denops/seeker/
├── main.ts                 # Denops entry point
├── pickers/                # Picker implementations
│   ├── find_files.ts
│   ├── git_files.ts
│   ├── grep_string.ts
│   └── live_grep.ts
├── fuzzy/                  # Fuzzy matching engine
│   ├── matcher.ts
│   └── scorer.ts
├── ui/                     # UI components
│   ├── floating_window.ts
│   ├── renderer.ts
│   ├── virtual_scroller.ts
│   └── input_handler.ts
├── utils/                  # Utilities
│   ├── file_system.ts
│   ├── external_tools.ts
│   ├── validators.ts
│   ├── debounce.ts
│   ├── error_handler.ts
│   └── batch_rpc.ts
└── types/
    └── index.ts            # TypeScript type definitions
```

## Contributing

Contributions are welcome! Please read the [contributing guidelines](CONTRIBUTING.md) before submitting a pull request.

## License

MIT License - see [LICENSE](LICENSE) file for details.

## Acknowledgments

- Built with [denops.vim](https://github.com/vim-denops/denops.vim)
- Fuzzy matching powered by [fast-fuzzy](https://github.com/EthanRutherford/fast-fuzzy)
- Text search powered by [ripgrep](https://github.com/BurntSushi/ripgrep)
- Inspired by [telescope.nvim](https://github.com/nvim-telescope/telescope.nvim) and [fzf.vim](https://github.com/junegunn/fzf.vim)

## Related Projects

- [telescope.nvim](https://github.com/nvim-telescope/telescope.nvim) - Highly extendable fuzzy finder (Lua)
- [fzf.vim](https://github.com/junegunn/fzf.vim) - fzf integration for Vim
- [ctrlp.vim](https://github.com/ctrlpvim/ctrlp.vim) - Full path fuzzy file finder

---

Made with ❤️ using TypeScript and denops.vim
