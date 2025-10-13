/**
 * Input Handler
 *
 * Handles user input and keybindings for pickers:
 * - Keyboard input for query typing
 * - Navigation keys (C-n/C-p, up/down)
 * - Selection (CR)
 * - Cancellation (Esc)
 * - Query editing (BS, C-u)
 */

import type { Denops } from "jsr:@denops/std@^7.0.0";

/**
 * Key action types
 */
export enum KeyAction {
  /** Move selection down */
  SelectNext = "select_next",
  /** Move selection up */
  SelectPrevious = "select_previous",
  /** Confirm selection */
  Confirm = "confirm",
  /** Cancel and close */
  Cancel = "cancel",
  /** Delete character */
  DeleteChar = "delete_char",
  /** Clear entire query */
  ClearQuery = "clear_query",
  /** Add character to query */
  AddChar = "add_char",
  /** Page down */
  PageDown = "page_down",
  /** Page up */
  PageUp = "page_up",
  /** Jump to top */
  JumpToTop = "jump_to_top",
  /** Jump to bottom */
  JumpToBottom = "jump_to_bottom",
}

/**
 * Key mapping configuration
 */
export interface KeyMapping {
  /** Key sequence */
  key: string;
  /** Action to perform */
  action: KeyAction;
  /** Optional parameter */
  param?: unknown;
}

/**
 * Default key mappings for picker
 */
export const DEFAULT_KEY_MAPPINGS: KeyMapping[] = [
  // Navigation
  { key: "<C-n>", action: KeyAction.SelectNext },
  { key: "<Down>", action: KeyAction.SelectNext },
  { key: "<C-p>", action: KeyAction.SelectPrevious },
  { key: "<Up>", action: KeyAction.SelectPrevious },

  // Selection
  { key: "<CR>", action: KeyAction.Confirm },
  { key: "<Esc>", action: KeyAction.Cancel },

  // Query editing
  { key: "<BS>", action: KeyAction.DeleteChar },
  { key: "<C-h>", action: KeyAction.DeleteChar },
  { key: "<C-u>", action: KeyAction.ClearQuery },

  // Page navigation
  { key: "<C-d>", action: KeyAction.PageDown },
  { key: "<PageDown>", action: KeyAction.PageDown },
  { key: "<C-u>", action: KeyAction.PageUp },
  { key: "<PageUp>", action: KeyAction.PageUp },

  // Jump
  { key: "gg", action: KeyAction.JumpToTop },
  { key: "G", action: KeyAction.JumpToBottom },
];

/**
 * Input handler options
 */
export interface InputHandlerOptions {
  /** Custom key mappings (overrides defaults) */
  keyMappings?: KeyMapping[];
  /** Callback for query changes */
  onQueryChange?: (query: string) => void;
  /** Callback for selection */
  onSelect?: (index: number) => void;
  /** Callback for cancellation */
  onCancel?: () => void;
  /** Callback for navigation */
  onNavigate?: (direction: "next" | "previous" | "pagedown" | "pageup") => void;
}

/**
 * Input handler state
 */
export interface InputHandlerState {
  /** Current query */
  query: string;
  /** Cursor position in query */
  cursorPosition: number;
  /** Active status */
  active: boolean;
}

/**
 * Input Handler class
 *
 * Manages keyboard input and key mappings
 */
export class InputHandler {
  private state: InputHandlerState;
  private options: InputHandlerOptions;
  private keyMappings: Map<string, KeyMapping>;

  constructor(options: InputHandlerOptions = {}) {
    this.options = options;
    this.state = {
      query: "",
      cursorPosition: 0,
      active: false,
    };

    // Build key mapping map
    this.keyMappings = new Map();
    const mappings = options.keyMappings || DEFAULT_KEY_MAPPINGS;
    for (const mapping of mappings) {
      this.keyMappings.set(mapping.key, mapping);
    }
  }

  /**
   * Activates input handler
   */
  activate(): void {
    this.state.active = true;
  }

  /**
   * Deactivates input handler
   */
  deactivate(): void {
    this.state.active = false;
  }

  /**
   * Checks if handler is active
   */
  isActive(): boolean {
    return this.state.active;
  }

  /**
   * Gets current query
   */
  getQuery(): string {
    return this.state.query;
  }

  /**
   * Sets query
   */
  setQuery(query: string): void {
    this.state.query = query;
    this.state.cursorPosition = query.length;
    this.notifyQueryChange();
  }

  /**
   * Clears query
   */
  clearQuery(): void {
    this.setQuery("");
  }

  /**
   * Adds character to query
   */
  addChar(char: string): void {
    const before = this.state.query.substring(0, this.state.cursorPosition);
    const after = this.state.query.substring(this.state.cursorPosition);
    this.state.query = before + char + after;
    this.state.cursorPosition++;
    this.notifyQueryChange();
  }

  /**
   * Deletes character before cursor
   */
  deleteChar(): void {
    if (this.state.cursorPosition > 0) {
      const before = this.state.query.substring(0, this.state.cursorPosition - 1);
      const after = this.state.query.substring(this.state.cursorPosition);
      this.state.query = before + after;
      this.state.cursorPosition--;
      this.notifyQueryChange();
    }
  }

  /**
   * Handles key press
   *
   * @param key - Key sequence
   * @returns true if key was handled
   */
  handleKey(key: string): boolean {
    if (!this.state.active) {
      return false;
    }

    // Check if key is mapped
    const mapping = this.keyMappings.get(key);

    if (mapping) {
      return this.executeAction(mapping.action);
    }

    // If not a special key, treat as character input
    if (key.length === 1) {
      this.addChar(key);
      return true;
    }

    return false;
  }

  /**
   * Executes a key action
   */
  private executeAction(action: KeyAction): boolean {
    switch (action) {
      case KeyAction.SelectNext:
        this.options.onNavigate?.("next");
        return true;

      case KeyAction.SelectPrevious:
        this.options.onNavigate?.("previous");
        return true;

      case KeyAction.PageDown:
        this.options.onNavigate?.("pagedown");
        return true;

      case KeyAction.PageUp:
        this.options.onNavigate?.("pageup");
        return true;

      case KeyAction.JumpToTop:
        // Navigate to top
        this.options.onNavigate?.("previous");
        return true;

      case KeyAction.JumpToBottom:
        // Navigate to bottom
        this.options.onNavigate?.("next");
        return true;

      case KeyAction.Confirm:
        this.options.onSelect?.(0); // Selection index handled by caller
        return true;

      case KeyAction.Cancel:
        this.options.onCancel?.();
        return true;

      case KeyAction.DeleteChar:
        this.deleteChar();
        return true;

      case KeyAction.ClearQuery:
        this.clearQuery();
        return true;

      case KeyAction.AddChar:
        // Handled in handleKey
        return false;

      default:
        return false;
    }
  }

  /**
   * Notifies query change callback
   */
  private notifyQueryChange(): void {
    this.options.onQueryChange?.(this.state.query);
  }

  /**
   * Gets current state
   */
  getState(): InputHandlerState {
    return { ...this.state };
  }

  /**
   * Sets up Neovim key mappings for buffer
   *
   * @param denops - Denops instance
   * @param bufferId - Buffer ID
   */
  async setupKeyMappings(denops: Denops, bufferId: number): Promise<void> {
    for (const [key, _mapping] of this.keyMappings) {
      // Create buffer-local mapping
      await denops.call(
        "nvim_buf_set_keymap",
        bufferId,
        "n",
        key,
        "",
        {
          noremap: true,
          silent: true,
          callback: () => this.handleKey(key),
        },
      );
    }
  }

  /**
   * Clears all key mappings from buffer
   *
   * @param denops - Denops instance
   * @param bufferId - Buffer ID
   */
  async clearKeyMappings(denops: Denops, bufferId: number): Promise<void> {
    for (const key of this.keyMappings.keys()) {
      try {
        await denops.call("nvim_buf_del_keymap", bufferId, "n", key);
      } catch {
        // Ignore errors if mapping doesn't exist
      }
    }
  }
}

/**
 * Creates an input handler with default configuration
 *
 * @param options - Input handler options
 * @returns InputHandler instance
 */
export function createInputHandler(
  options: InputHandlerOptions = {},
): InputHandler {
  return new InputHandler(options);
}

/**
 * Normalizes key input from Neovim
 *
 * @param key - Raw key from Neovim
 * @returns Normalized key string
 */
export function normalizeKey(key: string): string {
  // Handle special keys
  const specialKeys: Record<string, string> = {
    "\x1b": "<Esc>",
    "\r": "<CR>",
    "\n": "<CR>",
    "\x7f": "<BS>",
    "\b": "<BS>",
  };

  return specialKeys[key] || key;
}

/**
 * Parses Neovim key notation
 *
 * @param notation - Key notation (e.g., "<C-n>", "<CR>")
 * @returns Parsed key information
 */
export function parseKeyNotation(notation: string): {
  key: string;
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
} {
  const ctrl = notation.includes("<C-") || notation.includes("<Ctrl-");
  const alt = notation.includes("<A-") || notation.includes("<Alt-");
  const shift = notation.includes("<S-") || notation.includes("<Shift-");

  // Extract base key
  let key = notation;
  if (key.startsWith("<") && key.endsWith(">")) {
    key = key.substring(1, key.length - 1);
    // Remove modifiers
    key = key.replace(/^(C|Ctrl|A|Alt|S|Shift)-/, "");
  }

  return { key, ctrl, alt, shift };
}

/**
 * Checks if a character is printable
 *
 * @param char - Character to check
 * @returns true if printable
 */
export function isPrintableChar(char: string): boolean {
  if (char.length !== 1) {
    return false;
  }

  const code = char.charCodeAt(0);
  // Printable ASCII range: 32 (space) to 126 (~)
  return code >= 32 && code <= 126;
}

/**
 * Debounced input handler
 *
 * Wraps input handler with debouncing for query changes
 */
export class DebouncedInputHandler extends InputHandler {
  private debounceMs: number;
  private timeoutId: number | null = null;
  private pendingQuery: string | null = null;

  constructor(options: InputHandlerOptions & { debounceMs?: number }) {
    super(options);
    this.debounceMs = options.debounceMs || 150;
  }

  /**
   * Overrides addChar to debounce query changes
   */
  override addChar(char: string): void {
    super.addChar(char);
    this.debounceQueryChange();
  }

  /**
   * Overrides deleteChar to debounce query changes
   */
  override deleteChar(): void {
    super.deleteChar();
    this.debounceQueryChange();
  }

  /**
   * Debounces query change notification
   */
  private debounceQueryChange(): void {
    if (this.timeoutId !== null) {
      clearTimeout(this.timeoutId);
    }

    this.pendingQuery = this.getQuery();

    this.timeoutId = setTimeout(() => {
      if (this.pendingQuery !== null) {
        // Notify with debounced query
        this.pendingQuery = null;
      }
      this.timeoutId = null;
    }, this.debounceMs);
  }

  /**
   * Cancels pending debounced query
   */
  cancelDebounce(): void {
    if (this.timeoutId !== null) {
      clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }
    this.pendingQuery = null;
  }
}
