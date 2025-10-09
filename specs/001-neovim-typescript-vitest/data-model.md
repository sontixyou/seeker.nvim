# Data Model: Neovim Fuzzy Finder Plugin

## Core Entities

### FileItem
Represents a file in the project for file-based pickers.

**Fields:**
- `path: string` - Relative path from current working directory
- `absolutePath: string` - Full absolute path to the file
- `score?: number` - Fuzzy match score (populated after matching)
- `positions?: number[]` - Character positions that matched the query

**Validation Rules:**
- `path` must not be empty
- `absolutePath` must be valid file system path
- `score` must be >= 0 if present
- `positions` must be sorted ascending if present

**Relationships:**
- Used by: `FindFilesPicker`, `GitFilesPicker`

**State Transitions:**
- Created: When file is discovered during scan
- Scored: After fuzzy matching applied
- Selected: When user confirms selection

---

### SearchResult
Represents a match from grep operations.

**Fields:**
- `path: string` - Relative path to file containing match
- `absolutePath: string` - Full absolute path to the file
- `lineNumber: number` - Line number where match occurs (1-indexed)
- `columnNumber?: number` - Column where match starts (0-indexed, optional)
- `lineText: string` - Full text of the matched line
- `matches: Match[]` - Array of match positions within the line
- `score?: number` - Fuzzy match score (for grep_string with fuzzy filtering)

**Validation Rules:**
- `path` must not be empty
- `lineNumber` must be >= 1
- `columnNumber` must be >= 0 if present
- `lineText` must not be empty
- `matches` array must not be empty
- Each match must be within bounds of `lineText`

**Relationships:**
- Contains: `Match[]`
- Used by: `GrepStringPicker`, `LiveGrepPicker`

**State Transitions:**
- Created: When ripgrep emits match event
- Filtered: When additional fuzzy matching applied
- Selected: When user confirms selection

---

### Match
Represents a specific text match within a line.

**Fields:**
- `text: string` - The matched text
- `start: number` - Start position in line (0-indexed)
- `end: number` - End position in line (0-indexed, exclusive)

**Validation Rules:**
- `text` must not be empty
- `start` must be >= 0
- `end` must be > `start`
- `end - start` must equal `text.length`

**Relationships:**
- Owned by: `SearchResult`

---

### PickerInstance
Represents an active fuzzy finder session.

**Fields:**
- `id: string` - Unique identifier for this picker instance
- `type: PickerType` - Type of picker (find_files, git_files, etc.)
- `query: string` - Current search query
- `items: Array<FileItem | SearchResult>` - All available items
- `filteredItems: Array<FileItem | SearchResult>` - Items matching current query
- `selectedIndex: number` - Index of currently selected item (0-indexed)
- `windowId: number` - Neovim window ID
- `bufferId: number` - Neovim buffer ID
- `state: PickerState` - Current state of the picker

**Validation Rules:**
- `id` must be unique across all picker instances
- `type` must be one of valid PickerType values
- `query` defaults to empty string
- `items` can be empty initially
- `filteredItems` subset of `items`
- `selectedIndex` must be >= 0 and < `filteredItems.length`
- `windowId` and `bufferId` must be valid Neovim IDs
- `state` must be valid PickerState value

**Relationships:**
- Contains: `FileItem[]` OR `SearchResult[]`
- Manages: UI window and buffer

**State Transitions:**
- `initializing` → `loading` - Starting file/result collection
- `loading` → `ready` - Initial items loaded
- `ready` → `searching` - User typing query
- `searching` → `ready` - Search completed
- `ready` → `selecting` - User navigating results
- `selecting` → `closing` - Item selected or cancelled
- `*` → `error` - Error occurred

---

### Query
User input string for filtering.

**Fields:**
- `raw: string` - Original query string
- `normalized: string` - Lowercase, trimmed version for matching
- `isEmpty: boolean` - Whether query is empty

**Validation Rules:**
- `raw` can be any string including empty
- `normalized` must be lowercase of `raw.trim()`
- `isEmpty` is true when `normalized.length === 0`

**Relationships:**
- Used by: All pickers for filtering

---

### PickerConfig
Configuration for a picker instance.

**Fields:**
- `prompt: string` - Prompt text displayed to user
- `cwd: string` - Working directory for searches
- `maxResults: number` - Maximum results to display
- `respectGitignore: boolean` - Whether to respect .gitignore files
- `maxFileSize: number` - Maximum file size in bytes (for grep)
- `debounceMs: number` - Debounce delay for search input
- `windowConfig: WindowConfig` - Floating window configuration

**Validation Rules:**
- `prompt` must not be empty
- `cwd` must be valid directory path
- `maxResults` must be > 0
- `maxFileSize` must be > 0
- `debounceMs` must be >= 0

**Defaults:**
- `maxResults: 1000`
- `respectGitignore: true`
- `maxFileSize: 10485760` (10MB)
- `debounceMs: 200`

---

### WindowConfig
Configuration for floating window display.

**Fields:**
- `width: number` - Window width in columns
- `height: number` - Window height in rows
- `row: number` - Vertical position (relative to editor)
- `col: number` - Horizontal position (relative to editor)
- `border: BorderStyle` - Border style
- `title: string` - Window title

**Validation Rules:**
- `width` must be > 0 and <= editor width
- `height` must be > 0 and <= editor height
- `row` must be >= 0
- `col` must be >= 0
- `border` must be valid BorderStyle
- `title` can be empty

**Defaults:**
- `width`: 60% of editor width
- `height`: 40% of editor height
- `row`: centered vertically
- `col`: centered horizontally
- `border: "rounded"`
- `title`: Based on picker type

---

## Enumerations

### PickerType
```typescript
enum PickerType {
  FindFiles = "find_files",
  GitFiles = "git_files",
  GrepString = "grep_string",
  LiveGrep = "live_grep",
}
```

### PickerState
```typescript
enum PickerState {
  Initializing = "initializing",
  Loading = "loading",
  Ready = "ready",
  Searching = "searching",
  Selecting = "selecting",
  Closing = "closing",
  Error = "error",
}
```

### BorderStyle
```typescript
type BorderStyle = "none" | "single" | "double" | "rounded" | "solid";
```

---

## Entity Relationships

```
PickerInstance
├── contains: FileItem[] (for find_files, git_files)
│   └── has: path, absolutePath, score, positions
├── contains: SearchResult[] (for grep_string, live_grep)
│   ├── has: path, lineNumber, lineText, matches
│   └── contains: Match[]
│       └── has: text, start, end
├── has: Query
│   └── has: raw, normalized, isEmpty
└── configured by: PickerConfig
    ├── has: prompt, cwd, maxResults, etc.
    └── has: WindowConfig
        └── has: width, height, border, etc.
```

---

## Data Flow

### Find Files Flow
1. User invokes `find_files` command
2. `PickerInstance` created with `PickerType.FindFiles`
3. File discovery begins (ripgrep --files or file system walk)
4. Each discovered file → `FileItem` entity created
5. User types query → `Query` entity updated
6. Fuzzy matcher scores all `FileItem` entities
7. Results sorted by score, `filteredItems` updated
8. UI renders top `maxResults` items
9. User selects item → file opened in Neovim

### Live Grep Flow
1. User invokes `live_grep` command
2. `PickerInstance` created with `PickerType.LiveGrep`
3. User types query → `Query` entity updated (debounced)
4. Ripgrep process spawned with query
5. Each ripgrep JSON match → `SearchResult` entity created
6. Each `SearchResult` contains `Match[]` from ripgrep output
7. Results streamed incrementally to UI
8. User selects result → file opened at line number

---

## Performance Considerations

### Indexing Strategy
- **File lists**: Cache for session, invalidate on file system changes
- **Gitignore rules**: Parse once, cache until .gitignore modified
- **Fuzzy match scores**: Compute on-demand, don't cache (memory)

### Memory Limits
- **Max items in memory**: 50,000 items
- **Max results displayed**: 1,000 items (configurable)
- **Virtual scrolling**: Only render 20-50 visible items
- **String pooling**: Reuse path strings when possible

### Data Validation
- Validate at entity creation boundaries
- Fail fast on invalid data
- Return clear error messages
- Don't store invalid entities

---

## Type Definitions (TypeScript)

```typescript
// Core types
export interface FileItem {
  path: string;
  absolutePath: string;
  score?: number;
  positions?: number[];
}

export interface SearchResult {
  path: string;
  absolutePath: string;
  lineNumber: number;
  columnNumber?: number;
  lineText: string;
  matches: Match[];
  score?: number;
}

export interface Match {
  text: string;
  start: number;
  end: number;
}

export interface PickerInstance {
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

export interface Query {
  raw: string;
  normalized: string;
  isEmpty: boolean;
}

export interface PickerConfig {
  prompt: string;
  cwd: string;
  maxResults: number;
  respectGitignore: boolean;
  maxFileSize: number;
  debounceMs: number;
  windowConfig: WindowConfig;
}

export interface WindowConfig {
  width: number;
  height: number;
  row: number;
  col: number;
  border: BorderStyle;
  title: string;
}

export enum PickerType {
  FindFiles = "find_files",
  GitFiles = "git_files",
  GrepString = "grep_string",
  LiveGrep = "live_grep",
}

export enum PickerState {
  Initializing = "initializing",
  Loading = "loading",
  Ready = "ready",
  Searching = "searching",
  Selecting = "selecting",
  Closing = "closing",
  Error = "error",
}

export type BorderStyle = "none" | "single" | "double" | "rounded" | "solid";
```

---

*Data model version 1.0 - Updated 2025-10-09*
