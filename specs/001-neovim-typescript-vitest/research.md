# Technical Research: Neovim Fuzzy Finder Plugin

This document contains technical research for building a high-performance fuzzy finder plugin for Neovim using denops.vim (TypeScript/Deno).

---

## 1. Denops.vim API and Plugin Structure

### Decision
Use denops.vim as the plugin framework with the following structure:
- Main entry point at `denops/<plugin-name>/main.ts`
- TypeScript/Deno runtime for cross-platform compatibility
- Async-first API design using denops dispatcher pattern

### Rationale
- **Cross-platform compatibility**: Single codebase works for both Vim and Neovim
- **Modern language features**: Full TypeScript support with type safety
- **Isolated execution**: Plugins run in separate Deno processes, preventing freezes
- **Async by default**: Natural async/await support for non-blocking operations
- **Well-documented API**: Comprehensive TypeScript bindings via `@denops/std`

### Alternatives Considered
- **Pure Lua**: Limited to Neovim only, less mature fuzzy matching libraries
- **Python rplugin**: Slower startup, requires Python runtime
- **VimScript**: Poor performance for intensive operations, limited data structures

### Implementation Notes

#### Plugin Structure
```typescript
// denops/seeker/main.ts
import type { Entrypoint } from "jsr:@denops/std@^7.0.0";

export const main: Entrypoint = (denops) => {
  denops.dispatcher = {
    async open(): Promise<void> {
      // Open fuzzy finder
    },
    async search(query: unknown): Promise<void> {
      // Handle search query
    },
    async selectItem(index: unknown): Promise<void> {
      // Handle item selection
    },
  };
};
```

#### Command Registration
- Use `denops.cmd()` for Vim commands
- Use `batch.batch()` for multiple command definitions
- Use `batch.collect()` for gathering multiple values in one RPC call

#### Key Principles
- Methods in `denops.dispatcher` are always called with `await`
- Return `Promise<T>` for async operations
- Use `unknown` type for dispatcher parameters, validate at runtime
- Minimize RPC calls using batch operations for performance

#### Error Handling
```typescript
denops.dispatcher = {
  async operation(): Promise<void> {
    try {
      await denops.cmd('some command');
    } catch (error) {
      await denops.cmd(`echohl ErrorMsg | echo 'Error: ${error.message}' | echohl None`);
    }
  },
};
```

---

## 2. Neovim Floating Window API via Denops

### Decision
Use `nvim_open_win` via denops TypeScript bindings from `@denops/std` with:
- Floating window for the main picker UI
- Separate buffer for content
- Real-time buffer updates using `nvim_buf_set_lines`

### Rationale
- **Native performance**: Direct access to Neovim's floating window API
- **Type safety**: Full TypeScript types via `NvimOpenWinConfig`
- **Flexibility**: Complete control over positioning, styling, borders
- **Clean UI**: Minimal style removes distractions (line numbers, etc.)

### Alternatives Considered
- **Split windows**: Less screen real estate, intrusive
- **Command-line area**: Limited space, poor UX for large result sets
- **External UI**: Requires additional dependencies, complex integration

### Implementation Notes

#### Creating a Floating Window
```typescript
import { nvim_open_win } from "jsr:@denops/std@^7.0.0/function/nvim";

// Create a buffer
const bufnr = await nvim_create_buf(denops, false, true); // not listed, scratch

// Configure window
const config = {
  relative: "editor",
  width: 80,
  height: 20,
  row: 5,
  col: 10,
  style: "minimal",
  border: "rounded",
  focusable: true,
};

// Open floating window
const winid = await nvim_open_win(denops, bufnr, true, config);
```

#### Window Configuration Options
- **relative**: `"editor"` | `"win"` | `"cursor"` | `"mouse"`
- **style**: `"minimal"` disables number, relativenumber, cursorline, foldcolumn, spell, list
- **border**: `"none"` | `"single"` | `"double"` | `"rounded"` | `"solid"` | array of chars
- **focusable**: `true` enables user interaction (keyboard/mouse)

#### Updating Window Content
```typescript
import { nvim_buf_set_lines } from "jsr:@denops/std@^7.0.0/function/nvim";

// Update buffer lines
const lines = ["Item 1", "Item 2", "Item 3"];
await nvim_buf_set_lines(denops, bufnr, 0, -1, false, lines);
```

#### Input Handling
```typescript
import { nvim_set_keymap } from "jsr:@denops/std@^7.0.0/function/nvim";

// Set buffer-local keymaps
await nvim_buf_set_keymap(denops, bufnr, "n", "<CR>",
  `:call denops#notify('seeker', 'selectItem', [line('.')])<CR>`,
  { noremap: true, silent: true }
);
```

#### Positioning Strategy
- Center in editor: `row = (editor_height - win_height) / 2`
- Adaptive sizing: 40-80% of editor width/height based on content
- Account for border characters in size calculations

---

## 3. Fuzzy Matching Algorithms

### Decision
Use a TypeScript/JavaScript port of the **fzf v2 algorithm** (Smith-Waterman based) for fuzzy matching:
- Primary choice: Implement fzf v2 algorithm or use a similar library like `fast-fuzzy`
- Fallback: `fzy.js` for simpler cases

### Rationale
- **Proven performance**: fzf handles 50k+ items efficiently
- **Intelligent scoring**: Prioritizes word boundaries, consecutive matches, camelCase
- **Industry standard**: Used by GitHub, VS Code, and major tools
- **Superior results**: Better match quality than simple substring or Levenshtein distance

### Alternatives Considered

| Library | Algorithm | Pros | Cons | Decision |
|---------|-----------|------|------|----------|
| **fzy.js** | fzy algorithm | Simple, proven, used by GitHub | Simpler scoring than fzf | Good fallback |
| **Fuse.js** | Levenshtein + heuristics | Feature-rich, customizable | Slower for large datasets | Too heavy |
| **fast-fuzzy** | Modified Levenshtein with tries | Efficient trie structure, skips poor matches | Less battle-tested than fzf/fzy | Worth testing |
| **microfuzz** | Unknown | Very fast (~7ms for 4500 items) | Limited documentation | Too new |

### Implementation Notes

#### FZF v2 Algorithm Details
Based on Smith-Waterman algorithm with O(nm) time complexity:

**Scoring Constants:**
- `scoreMatch = 16`: Base score for character match
- `scoreGapStart = -3`: Penalty for starting a gap
- `scoreGapExtension = -1`: Penalty for continuing a gap
- `bonusBoundary = scoreMatch / 2`: Bonus for word boundary matches
- `bonusConsecutive`: Extra points for consecutive character matches

**Scoring Priorities (highest to lowest):**
1. Matches at special positions (word start, camelCase uppercase)
2. Consecutive character matches
3. Shorter total match length
4. Earlier position in string

**Performance Characteristics:**
- Prefiltering step removes haystacks without all needle characters
- Falls back to simpler FuzzyMatchV1 for very long inputs
- Typical performance: ~1 million items/second on modern hardware

#### Using fzy.js (JavaScript Port)
```typescript
import { score, hasMatch, positions } from "npm:fzy.js@^0.4.0";

function fuzzyMatch(needle: string, haystack: string) {
  if (!hasMatch(needle, haystack)) {
    return null;
  }

  return {
    score: score(needle, haystack),
    positions: positions(needle, haystack),
  };
}

// Example scores
score("amuser", "app/models/user.rb")      // 5.595
score("amuser", "app/models/customer.rb")  // 3.655
```

#### Using fast-fuzzy
```typescript
import { search } from "npm:fast-fuzzy@^1.12.0";

const candidates = [
  "app/models/user.rb",
  "app/models/customer.rb",
  "app/controllers/users_controller.rb",
];

// Search returns results sorted by score (descending)
const results = search("amuser", candidates);
// Uses tries internally for efficiency
// Scores from 0-1, higher = better match
```

#### Recommended Approach
1. Start with `fzy.js` for proven results
2. Test `fast-fuzzy` for performance comparison
3. Consider custom fzf v2 implementation if neither meets needs
4. Benchmark with 10k-50k items to validate choice

---

## 4. .gitignore Parsing

### Decision
Use the **`ignore`** npm package for .gitignore parsing:
- Spec-compliant (gitignore spec 2.22.1)
- Battle-tested (used by eslint, gitbook, 3447+ projects)
- Pure JavaScript, no dependencies
- Supports all gitignore features including negation patterns

### Rationale
- **Specification compliance**: Implements official git spec
- **Wide adoption**: Proven in production by major tools
- **Active maintenance**: Regular updates and bug fixes
- **Complete feature set**: Handles complex patterns, negation, nested .gitignore files

### Alternatives Considered

| Package | Pros | Cons | Decision |
|---------|------|------|----------|
| **ignore** | Spec-compliant, widely used, maintained | npm package (need Deno compatibility) | **Selected** |
| **@cfa/gitignore-parser** | ESM/Deno native (JSR), filename agnostic | Less battle-tested, smaller community | Good alternative |
| **gitignore-parser** | Simple API | Very old (10 years), unmaintained | Rejected |
| **parse-gitignore** | Lightweight, no deps | Only parses to array, no matching logic | Rejected |

### Implementation Notes

#### .gitignore Specification

**Pattern Rules:**
- `*` matches anything except slash
- `**` matches zero or more directories
- `!` prefix negates pattern (re-includes previously excluded files)
- Trailing `/` matches only directories
- Leading `/` matches from repository root

**Pattern Examples:**
```gitignore
# Ignore all .log files
*.log

# But not this specific one
!important.log

# Ignore node_modules in any directory
**/node_modules/

# Ignore only root-level temp directory
/temp/

# Ignore all .txt files in doc/ directory and subdirectories
doc/**/*.txt
```

**Negation Caveat:**
Cannot re-include a file if a parent directory is excluded:
```gitignore
foo/        # Excludes entire directory
!foo/bar    # This WON'T work

foo/*       # Excludes contents but not directory
!foo/bar    # This WILL work
```

#### Using ignore Package (via npm)
```typescript
import ignore from "npm:ignore@^5.0.0";

// Create ignore filter
const ig = ignore();

// Add patterns from .gitignore
const gitignoreContent = await Deno.readTextFile(".gitignore");
ig.add(gitignoreContent);

// Test if path should be ignored
ig.ignores("node_modules/package.json");  // true
ig.ignores("src/main.ts");                 // false

// Filter array of paths
const allFiles = ["src/main.ts", "node_modules/foo.js", "dist/bundle.js"];
const filteredFiles = allFiles.filter(file => !ig.ignores(file));
```

#### Handling Multiple .gitignore Files
```typescript
async function buildIgnoreFilter(rootDir: string): Promise<(path: string) => boolean> {
  const ig = ignore();

  // Walk directory tree and collect .gitignore files
  for await (const entry of walk(rootDir, {
    skip: [/\.git/],
    includeFiles: false,
  })) {
    const gitignorePath = join(entry.path, ".gitignore");
    try {
      const content = await Deno.readTextFile(gitignorePath);
      // Adjust patterns to be relative to root
      const relativeBase = relative(rootDir, entry.path);
      const adjustedPatterns = content
        .split("\n")
        .map(line => relativeBase ? join(relativeBase, line) : line);
      ig.add(adjustedPatterns.join("\n"));
    } catch {
      // No .gitignore in this directory
    }
  }

  return (path: string) => ig.ignores(path);
}
```

#### Performance Considerations
- Parse .gitignore files once at plugin initialization
- Cache ignore filters for the session
- Re-parse only when .gitignore files change (use file watchers)
- For very large directories, consider lazy loading ignore rules per subdirectory

---

## 5. Ripgrep Integration

### Decision
Use ripgrep's **`--json` output format** with streaming integration:
- Spawn ripgrep as subprocess
- Parse JSON Lines output line-by-line
- Display results in real-time as they arrive
- Gracefully degrade if ripgrep not available

### Rationale
- **JSON output**: Structured, parsable format for programmatic integration
- **Streaming**: Real-time results as they're found (like VS Code search)
- **Performance**: Written in Rust, extremely fast (millions of lines/second)
- **gitignore-aware**: Respects .gitignore by default
- **Ubiquitous**: Widely installed, becoming standard tool

### Alternatives Considered
- **grep**: Slower, no JSON output, poor Unicode support
- **Pure TypeScript**: Too slow for large codebases
- **Built-in Neovim search**: Limited to single file, no streaming

### Implementation Notes

#### Ripgrep JSON Output Format
```typescript
// Each line is a separate JSON object
// Match event:
{
  "type": "match",
  "data": {
    "path": { "text": "src/main.ts" },
    "lines": { "text": "function search() {" },
    "line_number": 42,
    "absolute_offset": 1234,
    "submatches": [
      {
        "match": { "text": "search" },
        "start": 9,
        "end": 15
      }
    ]
  }
}

// End event:
{
  "type": "end",
  "data": {
    "stats": {
      "elapsed": { "secs": 0, "nanos": 123456789 },
      "searches": 1,
      "searches_with_match": 1
    }
  }
}
```

#### Spawning Ripgrep with Streaming
```typescript
async function streamRipgrepResults(
  query: string,
  onMatch: (match: RipgrepMatch) => void,
): Promise<void> {
  const cmd = new Deno.Command("rg", {
    args: [
      "--json",           // JSON output format
      "--heading",        // Group matches by file
      "--line-number",    // Include line numbers
      "--column",         // Include column numbers
      "--no-messages",    // Suppress error messages in output
      "--color", "never", // No color codes
      query,
    ],
    stdout: "piped",
    stderr: "piped",
  });

  const process = cmd.spawn();
  const decoder = new TextDecoder();

  // Stream stdout line by line
  for await (const chunk of process.stdout) {
    const text = decoder.decode(chunk);
    const lines = text.split("\n");

    for (const line of lines) {
      if (!line.trim()) continue;

      try {
        const event = JSON.parse(line);
        if (event.type === "match") {
          onMatch({
            path: event.data.path.text,
            lineNumber: event.data.line_number,
            line: event.data.lines.text,
            matches: event.data.submatches,
          });
        }
      } catch (e) {
        console.error("Failed to parse ripgrep output:", e);
      }
    }
  }

  await process.status;
}
```

#### File Listing with Ripgrep
```typescript
// Use --files to list files (respects .gitignore)
async function getFileList(cwd: string): Promise<string[]> {
  const cmd = new Deno.Command("rg", {
    args: [
      "--files",         // List files only
      "--hidden",        // Include hidden files
      "--no-ignore-vcs", // Or use to ignore .gitignore (optional)
    ],
    cwd,
    stdout: "piped",
  });

  const { stdout } = await cmd.output();
  const text = new TextDecoder().decode(stdout);
  return text.trim().split("\n").filter(Boolean);
}
```

#### Error Handling
```typescript
async function checkRipgrepAvailable(): Promise<boolean> {
  try {
    const cmd = new Deno.Command("rg", {
      args: ["--version"],
      stdout: "null",
      stderr: "null",
    });
    const { code } = await cmd.output();
    return code === 0;
  } catch {
    return false;
  }
}

// Fallback mechanism
async function searchFiles(query: string) {
  const hasRipgrep = await checkRipgrepAvailable();

  if (hasRipgrep) {
    return await ripgrepSearch(query);
  } else {
    // Fallback to slower methods
    await denops.cmd(
      `echohl WarningMsg | echo 'ripgrep not found, using fallback' | echohl None`
    );
    return await fallbackSearch(query);
  }
}
```

#### Performance Tips
- Use `--max-count=N` to limit matches per file
- Use `--max-filesize=SIZE` to skip large files
- Use `--type` filters for specific file types
- Consider `--no-ignore` for faster searches (skip .gitignore parsing)

---

## 6. Performance Optimization

### Decision
Multi-layered performance strategy:
1. **Debouncing**: 150-300ms delay for search input
2. **Virtual scrolling**: Render only visible items (20-50 lines)
3. **Async batching**: Batch Neovim API calls using `batch.collect()`
4. **Incremental updates**: Update UI as results arrive
5. **Web Workers**: Consider for CPU-intensive fuzzy matching (future optimization)

### Rationale
- **User experience**: Debouncing prevents overwhelming API calls
- **Memory efficiency**: Virtual scrolling handles 50k+ items
- **Network optimization**: Batching reduces RPC overhead
- **Perceived performance**: Incremental updates feel faster
- **Scalability**: Worker threads enable parallel processing

### Alternatives Considered
- **Throttling vs Debouncing**: Throttling gives updates during typing, but generates more work
- **Full re-render**: Simpler but poor performance with large result sets
- **Synchronous operations**: Blocks UI, poor user experience

### Implementation Notes

#### Debouncing Search Input
```typescript
class Debouncer {
  private timeoutId: number | null = null;

  debounce(fn: () => void, delay: number): void {
    if (this.timeoutId !== null) {
      clearTimeout(this.timeoutId);
    }
    this.timeoutId = setTimeout(() => {
      fn();
      this.timeoutId = null;
    }, delay);
  }

  cancel(): void {
    if (this.timeoutId !== null) {
      clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }
  }
}

// Usage in plugin
const searchDebouncer = new Debouncer();

denops.dispatcher = {
  async handleInput(query: unknown): Promise<void> {
    const searchQuery = String(query);

    searchDebouncer.debounce(async () => {
      const results = await performFuzzySearch(searchQuery);
      await updateDisplay(denops, results);
    }, 200); // 200ms delay
  },
};
```

**Recommended Delays:**
- Local file search: 150-200ms
- Live grep (ripgrep): 300ms
- Network requests: 500ms

#### Virtual Scrolling Implementation
```typescript
interface VirtualScrollState {
  items: string[];           // All items
  visibleStart: number;      // Index of first visible item
  visibleEnd: number;        // Index of last visible item
  windowHeight: number;      // Number of visible lines
  scrollOffset: number;      // Current scroll position
}

class VirtualScroller {
  private state: VirtualScrollState;

  constructor(items: string[], windowHeight: number) {
    this.state = {
      items,
      visibleStart: 0,
      visibleEnd: Math.min(windowHeight, items.length),
      windowHeight,
      scrollOffset: 0,
    };
  }

  // Get currently visible items
  getVisibleItems(): string[] {
    return this.state.items.slice(
      this.state.visibleStart,
      this.state.visibleEnd,
    );
  }

  // Scroll to position
  scrollTo(position: number): void {
    this.state.scrollOffset = position;
    this.state.visibleStart = position;
    this.state.visibleEnd = Math.min(
      position + this.state.windowHeight,
      this.state.items.length,
    );
  }

  // Update items (e.g., after search)
  updateItems(items: string[]): void {
    this.state.items = items;
    this.state.visibleEnd = Math.min(
      this.state.visibleStart + this.state.windowHeight,
      items.length,
    );
  }
}

// Update buffer with only visible items
async function renderVirtualList(
  denops: Denops,
  bufnr: number,
  scroller: VirtualScroller,
): Promise<void> {
  const visibleItems = scroller.getVisibleItems();
  await nvim_buf_set_lines(denops, bufnr, 0, -1, false, visibleItems);
}
```

#### Batching Neovim API Calls
```typescript
import { batch } from "jsr:@denops/std@^7.0.0/batch";

async function updateUIBatched(denops: Denops, results: SearchResult[]) {
  // Instead of multiple individual RPC calls, batch them
  await batch.batch(denops, async (denops) => {
    // All these calls are batched into a single RPC
    await nvim_buf_set_lines(denops, bufnr, 0, -1, false, results.map(r => r.text));
    await nvim_win_set_cursor(denops, winid, [1, 0]);
    await denops.cmd("redraw");
  });
}

// Collecting multiple values in one RPC
async function getEditorInfo(denops: Denops) {
  const [width, height, cwd] = await batch.collect(denops, (denops) => [
    nvim_get_option(denops, "columns"),
    nvim_get_option(denops, "lines"),
    fn.getcwd(denops),
  ]);

  return { width, height, cwd };
}
```

#### Incremental Updates
```typescript
async function performSearchWithIncrementalUpdates(
  denops: Denops,
  query: string,
  bufnr: number,
): Promise<void> {
  const results: string[] = [];
  let updateCounter = 0;
  const UPDATE_INTERVAL = 50; // Update UI every 50 matches

  await streamRipgrepResults(query, async (match) => {
    results.push(formatMatch(match));
    updateCounter++;

    // Update UI periodically, not on every match
    if (updateCounter >= UPDATE_INTERVAL) {
      await nvim_buf_set_lines(denops, bufnr, 0, -1, false, results);
      await denops.cmd("redraw");
      updateCounter = 0;
    }
  });

  // Final update
  await nvim_buf_set_lines(denops, bufnr, 0, -1, false, results);
  await denops.cmd("redraw");
}
```

#### Web Workers for Parallel Processing (Future Enhancement)
```typescript
// worker.ts - Fuzzy matching worker
import { search } from "npm:fast-fuzzy@^1.12.0";

self.onmessage = async (e) => {
  const { query, candidates } = e.data;
  const results = search(query, candidates);
  self.postMessage({ results });
};

// main.ts - Main plugin
const worker = new Worker(
  new URL("./worker.ts", import.meta.url).href,
  { type: "module" },
);

async function fuzzySearchWithWorker(
  query: string,
  candidates: string[],
): Promise<string[]> {
  return new Promise((resolve) => {
    worker.onmessage = (e) => {
      resolve(e.data.results);
    };
    worker.postMessage({ query, candidates });
  });
}
```

**Worker Considerations:**
- Only beneficial for CPU-intensive operations (10k+ items)
- Communication overhead can negate benefits for small datasets
- Test and benchmark before implementing
- Deno workers require `{ type: "module" }` and proper permissions

#### Memory Management
```typescript
// Efficient string handling
class ResultCache {
  private cache: Map<string, string[]> = new Map();
  private readonly MAX_CACHE_SIZE = 100;

  set(key: string, value: string[]): void {
    // Implement LRU eviction
    if (this.cache.size >= this.MAX_CACHE_SIZE) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }
    this.cache.set(key, value);
  }

  get(key: string): string[] | undefined {
    return this.cache.get(key);
  }

  clear(): void {
    this.cache.clear();
  }
}

// Use typed arrays for large numeric datasets if needed
// Use single large array instead of many small arrays
// Avoid unnecessary string copies - use references
```

#### Performance Monitoring
```typescript
async function measurePerformance<T>(
  denops: Denops,
  operation: () => Promise<T>,
  label: string,
): Promise<T> {
  const start = performance.now();
  const result = await operation();
  const duration = performance.now() - start;

  if (duration > 100) { // Log slow operations
    console.warn(`[Seeker] ${label} took ${duration.toFixed(2)}ms`);
  }

  return result;
}
```

**Performance Targets:**
- Initial file list load: < 500ms for 10k files
- Fuzzy match update: < 100ms for 50k items
- UI render update: < 16ms (60fps)
- Debounced search: 150-300ms delay
- Virtual scroll navigation: < 16ms per scroll event

---

## Summary and Recommendations

### Technology Stack
1. **Framework**: denops.vim with TypeScript/Deno
2. **Fuzzy Matching**: fzy.js or fast-fuzzy
3. **File Discovery**: ripgrep with --files and --json
4. **Gitignore**: ignore npm package (via Deno npm: specifier)
5. **UI**: Neovim floating windows with virtual scrolling

### Development Priorities
1. **Phase 1 - Core**: Basic floating window + file listing + simple fuzzy match
2. **Phase 2 - Performance**: Virtual scrolling + debouncing + batched updates
3. **Phase 3 - Features**: Live grep + gitignore filtering + advanced scoring
4. **Phase 4 - Polish**: Highlighting + previews + customization

### Key Performance Strategies
- Batch Neovim RPC calls using denops batch API
- Debounce search input (200ms recommended)
- Virtual scrolling for large result sets (20-50 visible items)
- Incremental UI updates during streaming (every 50 matches)
- Cache parsed .gitignore rules
- Profile and optimize hot paths with performance.now()

### Testing Strategy
- Test with 10k, 50k, 100k item datasets
- Benchmark fuzzy matching algorithms
- Profile RPC call overhead
- Test on slow hardware/large codebases
- Measure perceived vs actual performance

### References
- [Denops Documentation](https://vim-denops.github.io/denops-documentation/)
- [Neovim API Documentation](https://neovim.io/doc/user/api.html)
- [fzf Algorithm Source](https://github.com/junegunn/fzf/blob/master/src/algo/algo.go)
- [Ripgrep User Guide](https://github.com/BurntSushi/ripgrep/blob/master/GUIDE.md)
- [gitignore Specification](https://git-scm.com/docs/gitignore)

---

*Research compiled: 2025-10-09*
