/**
 * Type Definitions for Seeker Fuzzy Finder Plugin
 *
 * This file contains all TypeScript type definitions based on data-model.md
 */

/**
 * Represents a file in the project for file-based pickers
 */
export interface FileItem {
  /** Relative path from current working directory */
  path: string;
  /** Full absolute path to the file */
  absolutePath: string;
  /** Fuzzy match score (populated after matching) */
  score?: number;
  /** Character positions that matched the query */
  positions?: number[];
}

/**
 * Represents a match from grep operations
 */
export interface SearchResult {
  /** Relative path to file containing match */
  path: string;
  /** Full absolute path to the file */
  absolutePath: string;
  /** Line number where match occurs (1-indexed) */
  lineNumber: number;
  /** Column where match starts (0-indexed, optional) */
  columnNumber?: number;
  /** Full text of the matched line */
  lineText: string;
  /** Array of match positions within the line */
  matches: Match[];
  /** Fuzzy match score (for grep_string with fuzzy filtering) */
  score?: number;
}

/**
 * Represents a specific text match within a line
 */
export interface Match {
  /** The matched text */
  text: string;
  /** Start position in line (0-indexed) */
  start: number;
  /** End position in line (0-indexed, exclusive) */
  end: number;
}

/**
 * Represents an active fuzzy finder session
 */
export interface PickerInstance {
  /** Unique identifier for this picker instance */
  id: string;
  /** Type of picker */
  type: PickerType;
  /** Current search query */
  query: string;
  /** All available items */
  items: Array<FileItem | SearchResult>;
  /** Items matching current query */
  filteredItems: Array<FileItem | SearchResult>;
  /** Index of currently selected item (0-indexed) */
  selectedIndex: number;
  /** Neovim window ID */
  windowId: number;
  /** Neovim buffer ID */
  bufferId: number;
  /** Current state of the picker */
  state: PickerState;
}

/**
 * User input string for filtering
 */
export interface Query {
  /** Original query string */
  raw: string;
  /** Lowercase, trimmed version for matching */
  normalized: string;
  /** Whether query is empty */
  isEmpty: boolean;
}

/**
 * Configuration for a picker instance
 */
export interface PickerConfig {
  /** Prompt text displayed to user */
  prompt: string;
  /** Working directory for searches */
  cwd: string;
  /** Maximum results to display */
  maxResults: number;
  /** Whether to respect .gitignore files */
  respectGitignore: boolean;
  /** Maximum file size in bytes (for grep) */
  maxFileSize: number;
  /** Debounce delay for search input in milliseconds */
  debounceMs: number;
  /** Floating window configuration */
  windowConfig: WindowConfig;
}

/**
 * Configuration for floating window display
 */
export interface WindowConfig {
  /** Window width in columns */
  width: number;
  /** Window height in rows */
  height: number;
  /** Vertical position (relative to editor) */
  row: number;
  /** Horizontal position (relative to editor) */
  col: number;
  /** Border style */
  border: BorderStyle;
  /** Window title */
  title: string;
}

/**
 * Type of picker
 */
export enum PickerType {
  FindFiles = "find_files",
  GitFiles = "git_files",
  GrepString = "grep_string",
  LiveGrep = "live_grep",
}

/**
 * State of the picker
 */
export enum PickerState {
  Initializing = "initializing",
  Loading = "loading",
  Ready = "ready",
  Searching = "searching",
  Selecting = "selecting",
  Closing = "closing",
  Error = "error",
}

/**
 * Border style for floating window
 */
export type BorderStyle = "none" | "single" | "double" | "rounded" | "solid";

/**
 * Options for findFiles picker
 */
export interface FindFilesOptions {
  /** Working directory (default: current buffer's directory) */
  cwd?: string;
  /** Honor .gitignore rules (default: true) */
  respectGitignore?: boolean;
  /** Include hidden files (default: false) */
  hidden?: boolean;
  /** Max directory depth (default: unlimited) */
  maxDepth?: number;
}

/**
 * Options for gitFiles picker
 */
export interface GitFilesOptions {
  /** Working directory (default: current buffer's directory) */
  cwd?: string;
  /** Include untracked files (default: false) */
  showUntracked?: boolean;
  /** Include ignored files (default: false) */
  showIgnored?: boolean;
}

/**
 * Options for grepString picker
 */
export interface GrepStringOptions {
  /** Working directory (default: current buffer's directory) */
  cwd?: string;
  /** Explicit search term (default: word under cursor) */
  searchTerm?: string;
  /** Honor .gitignore rules (default: true) */
  respectGitignore?: boolean;
  /** Case-sensitive search (default: false) */
  caseSensitive?: boolean;
}

/**
 * Options for liveGrep picker
 */
export interface LiveGrepOptions {
  /** Working directory (default: current buffer's directory) */
  cwd?: string;
  /** Honor .gitignore rules (default: true) */
  respectGitignore?: boolean;
  /** Case-sensitive search (default: false) */
  caseSensitive?: boolean;
  /** Pre-filled search query (default: empty) */
  initialQuery?: string;
}

/**
 * Result from ripgrep JSON output
 */
export interface RipgrepMatch {
  /** File path */
  path: string;
  /** Line number */
  lineNumber: number;
  /** Line text */
  line: string;
  /** Submatches within the line */
  matches: Array<{
    text: string;
    start: number;
    end: number;
  }>;
}

/**
 * Ripgrep JSON event types
 */
export type RipgrepEvent =
  | { type: "match"; data: RipgrepMatchData }
  | { type: "end"; data: RipgrepEndData };

/**
 * Ripgrep match event data
 */
export interface RipgrepMatchData {
  path: { text: string };
  lines: { text: string };
  line_number: number;
  absolute_offset?: number;
  submatches: Array<{
    match: { text: string };
    start: number;
    end: number;
  }>;
}

/**
 * Ripgrep end event data
 */
export interface RipgrepEndData {
  stats?: {
    elapsed: {
      secs: number;
      nanos: number;
    };
    searches?: number;
    searches_with_match?: number;
  };
}

/**
 * Fuzzy match result
 */
export interface FuzzyMatchResult {
  /** Match score (higher is better) */
  score: number;
  /** Positions of matched characters */
  positions: number[];
}

/**
 * Debouncer configuration
 */
export interface DebouncerConfig {
  /** Delay in milliseconds */
  delay: number;
}

/**
 * Virtual scroller state
 */
export interface VirtualScrollState {
  /** All items */
  items: string[];
  /** Index of first visible item */
  visibleStart: number;
  /** Index of last visible item */
  visibleEnd: number;
  /** Number of visible lines */
  windowHeight: number;
  /** Current scroll position */
  scrollOffset: number;
}

/**
 * File discovery options
 */
export interface FileDiscoveryOptions {
  /** Root directory to search */
  cwd: string;
  /** Respect .gitignore rules */
  respectGitignore: boolean;
  /** Include hidden files */
  hidden: boolean;
  /** Maximum directory depth */
  maxDepth?: number;
}

/**
 * Git command options
 */
export interface GitOptions {
  /** Working directory */
  cwd?: string;
  /** Show untracked files */
  showUntracked?: boolean;
  /** Show ignored files */
  showIgnored?: boolean;
}

/**
 * Ripgrep search options
 */
export interface RipgrepOptions {
  /** Working directory */
  cwd?: string;
  /** Case sensitive search */
  caseSensitive?: boolean;
  /** Respect .gitignore */
  respectGitignore?: boolean;
  /** Maximum file size in bytes */
  maxFileSize?: number;
}

/**
 * Command execution result
 */
export interface CommandResult {
  /** Exit code */
  code: number;
  /** Standard output */
  stdout: string;
  /** Standard error */
  stderr: string;
}

/**
 * Command execution options
 */
export interface CommandOptions {
  /** Working directory */
  cwd?: string;
  /** Timeout in milliseconds */
  timeout?: number;
  /** Environment variables */
  env?: Record<string, string>;
}

/**
 * Prompt buffer instance
 */
export interface PromptBuffer {
  /** Buffer ID */
  bufferId: number;
  /** Attach ID from nvim_buf_attach */
  attachId?: number;
  /** Current query text */
  query: string;
  /** Active status */
  active: boolean;
}

/**
 * Options for creating a prompt buffer
 */
export interface PromptBufferOptions {
  /** Prompt symbol (default: "> ") */
  prompt?: string;
  /** Initial query text */
  initialQuery?: string;
  /** Callback for query changes */
  onQueryChange?: (query: string) => void | Promise<void>;
  /** Callback for Enter key press */
  onSubmit?: (query: string) => void | Promise<void>;
  /** Debounce delay in milliseconds (default: 200) */
  debounceMs?: number;
}

/**
 * Callbacks for prompt buffer events
 */
export interface PromptBufferCallbacks {
  /** Called when query text changes */
  onQueryChange?: (query: string) => void | Promise<void>;
  /** Called when Enter is pressed */
  onSubmit?: (query: string) => void | Promise<void>;
  /** Called when buffer is detached */
  onDetach?: () => void | Promise<void>;
}

/**
 * Options for nvim_buf_attach
 */
export interface BufferAttachOptions {
  /** Send buffer updates */
  send_buffer?: boolean;
  /** Preview updates (for remote UI) */
  preview?: boolean;
  /** Callback for line changes */
  on_lines?: (
    bufnr: number,
    changedtick: number,
    firstline: number,
    lastline: number,
    linedata: string[],
    more: boolean
  ) => boolean | void;
  /** Callback for buffer detach */
  on_detach?: (bufnr: number) => void;
  /** Callback for buffer reload */
  on_reload?: (bufnr: number) => void;
  /** Callback for character changes */
  on_changedtick?: (bufnr: number, changedtick: number) => void;
}
