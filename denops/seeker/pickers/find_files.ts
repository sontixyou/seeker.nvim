/**
 * Find Files Picker
 *
 * File discovery picker with fuzzy matching and .gitignore support
 * - Discovers all files in directory
 * - Respects .gitignore patterns
 * - Fuzzy matching on file paths
 * - Opens selected file in Neovim
 */

import type { Denops } from "jsr:@denops/std@^7.0.0";
import { join } from "jsr:@std/path@^1.0.0";
import type { FileItem, FindFilesOptions, PromptBuffer } from "../types/index.ts";
import { discoverFiles } from "../utils/file_system.ts";
import { fuzzyMatchFileItems } from "../fuzzy/matcher.ts";
import { sortFileItemsByScore } from "../fuzzy/scorer.ts";
import {
  closeFloatingWindow,
  type FloatingWindow,
} from "../ui/floating_window.ts";
import {
  createVirtualScroller,
  calculateViewportSize,
  type VirtualScroller,
} from "../ui/virtual_scroller.ts";
import {
  createInputHandler,
  type InputHandler,
} from "../ui/input_handler.ts";
import { createStatusLine } from "../ui/renderer.ts";
import {
  createPromptBuffer,
  closePromptBuffer,
  getPromptText,
} from "../ui/prompt_buffer.ts";

/**
 * Find files picker state
 */
interface FindFilesPickerState {
  /** Denops instance */
  denops: Denops;
  /** Floating window */
  window: FloatingWindow | null;
  /** Prompt buffer for interactive input */
  promptBuffer: PromptBuffer | null;
  /** All discovered files */
  allFiles: FileItem[];
  /** Virtual scroller */
  scroller: VirtualScroller<FileItem> | null;
  /** Input handler */
  inputHandler: InputHandler | null;
  /** Current working directory */
  cwd: string;
  /** Active status */
  active: boolean;
}

/**
 * Global map to store active picker instances
 * Key: bufferId, Value: picker instance
 */
const activePickerInstances = new Map<number, FindFilesPicker>();

/**
 * Find files picker instance
 */
export class FindFilesPicker {
  private state: FindFilesPickerState;

  constructor(denops: Denops) {
    this.state = {
      denops,
      window: null,
      promptBuffer: null,
      allFiles: [],
      scroller: null,
      inputHandler: null,
      cwd: "",
      active: false,
    };
  }

  /**
   * Opens the find files picker
   */
  async open(options: FindFilesOptions = {}): Promise<void> {
    if (this.state.active) {
      return; // Already open
    }

    try {
      // Get current working directory
      this.state.cwd = options.cwd ||
        (await this.state.denops.call("getcwd")) as string;

      // Discover files
      await this.discoverFiles(options);

      // Create UI
      await this.createUI();

      // Start interactive session
      this.state.active = true;

      // Initial render
      await this.render();
    } catch (error) {
      await this.handleError(error);
    }
  }

  /**
   * Closes the picker
   */
  async close(): Promise<void> {
    if (!this.state.active) {
      return;
    }

    this.state.active = false;

    // Remove from active instances map
    if (this.state.promptBuffer) {
      activePickerInstances.delete(this.state.promptBuffer.bufferId);
    }

    // Close prompt buffer first
    if (this.state.promptBuffer) {
      await closePromptBuffer(this.state.denops, this.state.promptBuffer);
      this.state.promptBuffer = null;
    }

    // Close window
    if (this.state.window) {
      await closeFloatingWindow(this.state.denops, this.state.window);
      this.state.window = null;
    }

    // Cleanup
    this.state.scroller = null;
    this.state.inputHandler = null;
  }

  /**
   * Discovers files in directory
   */
  private async discoverFiles(options: FindFilesOptions): Promise<void> {
    const files = await discoverFiles({
      cwd: this.state.cwd,
      respectGitignore: options.respectGitignore ?? true,
      hidden: options.hidden ?? false,
      maxDepth: options.maxDepth,
    });

    // Convert to FileItems
    this.state.allFiles = files.map((path) => ({
      path,
      absolutePath: join(this.state.cwd, path),
    }));
  }

  /**
   * Creates UI components
   */
  private async createUI(): Promise<void> {
    // Create prompt buffer for interactive input
    this.state.promptBuffer = await createPromptBuffer(this.state.denops, {
      prompt: "> ",
      onQueryChange: (query) => this.handleQueryChange(query),
      debounceMs: 200,
    });

    // Create floating window with prompt buffer
    const editorWidth = await this.state.denops.call("winwidth", 0) as number;
    const editorHeight = await this.state.denops.call("winheight", 0) as number;

    const width = Math.floor(editorWidth * 0.8);
    const height = Math.floor(editorHeight * 0.6);
    const row = Math.floor((editorHeight - height) / 2);
    const col = Math.floor((editorWidth - width) / 2);

    // Create window with prompt buffer
    const windowId = await this.state.denops.call("nvim_open_win",
      this.state.promptBuffer.bufferId,
      true, // Enter the window
      {
        relative: "editor",
        width,
        height,
        row,
        col,
        style: "minimal",
        border: "rounded",
        title: " Find Files ",
        title_pos: "center",
      }
    ) as number;

    this.state.window = {
      windowId,
      bufferId: this.state.promptBuffer.bufferId,
      config: {
        width,
        height,
        row,
        col,
        border: "rounded",
        title: " Find Files ",
      },
    };

    // Create virtual scroller
    const viewportSize = calculateViewportSize(
      height,
      2, // Reserve 2 lines for prompt and status
    );

    this.state.scroller = createVirtualScroller<FileItem>(viewportSize);
    this.state.scroller.setItems(this.state.allFiles);

    // Set up key mappings for navigation
    await this.setupKeyMappings();

    // Create input handler (for compatibility, but main input via prompt buffer)
    this.state.inputHandler = createInputHandler({
      onQueryChange: (query) => this.handleQueryChange(query),
      onSelect: () => this.handleSelect(),
      onCancel: () => this.handleCancel(),
      onNavigate: (direction) => this.handleNavigate(direction),
    });

    this.state.inputHandler.activate();

    // Enter insert mode to start typing
    await this.state.denops.cmd("startinsert");
  }

  /**
   * Sets up key mappings for picker
   */
  private async setupKeyMappings(): Promise<void> {
    if (!this.state.promptBuffer) return;

    const bufnr = this.state.promptBuffer.bufferId;
    const pluginName = this.state.denops.name;

    // Register this picker instance for denops callbacks
    activePickerInstances.set(bufnr, this);

    // Navigation: Ctrl-n (next)
    await this.state.denops.call("nvim_buf_set_keymap", bufnr, "i", "<C-n>",
      `<Cmd>call denops#notify('${pluginName}', 'pickerNavigate', [${bufnr}, 'next'])<CR>`, {
        noremap: true,
        silent: true,
      });

    // Navigation: Ctrl-p (previous)
    await this.state.denops.call("nvim_buf_set_keymap", bufnr, "i", "<C-p>",
      `<Cmd>call denops#notify('${pluginName}', 'pickerNavigate', [${bufnr}, 'previous'])<CR>`, {
        noremap: true,
        silent: true,
      });

    // Select: Enter
    await this.state.denops.call("nvim_buf_set_keymap", bufnr, "i", "<CR>",
      `<Cmd>call denops#notify('${pluginName}', 'pickerSelect', [${bufnr}])<CR>`, {
        noremap: true,
        silent: true,
      });

    // Cancel: Escape
    await this.state.denops.call("nvim_buf_set_keymap", bufnr, "i", "<Esc>",
      `<Cmd>call denops#notify('${pluginName}', 'pickerCancel', [${bufnr}])<CR>`, {
        noremap: true,
        silent: true,
      });
  }

  /**
   * Handles query change
   */
  private async handleQueryChange(query: string): Promise<void> {
    if (!this.state.scroller) return;

    // If query is empty, show all files
    if (query.trim() === "") {
      this.state.scroller.setItems(this.state.allFiles);
    } else {
      // Fuzzy match files
      const matched = fuzzyMatchFileItems(query, this.state.allFiles, {
        caseSensitive: false,
        returnMatchPositions: true,
      });

      // Sort by score
      const sorted = sortFileItemsByScore(matched);

      this.state.scroller.setItems(sorted);
    }

    await this.render();
  }

  /**
   * Handles navigation
   */
  private async handleNavigate(
    direction: "next" | "previous" | "pagedown" | "pageup",
  ): Promise<void> {
    if (!this.state.scroller) return;

    switch (direction) {
      case "next":
        this.state.scroller.selectNext();
        break;
      case "previous":
        this.state.scroller.selectPrevious();
        break;
      case "pagedown":
        this.state.scroller.scrollPageDown();
        break;
      case "pageup":
        this.state.scroller.scrollPageUp();
        break;
    }

    await this.render();
  }

  /**
   * Handles selection
   */
  private async handleSelect(): Promise<void> {
    if (!this.state.scroller) return;

    const selected = this.state.scroller.getSelectedItem();

    if (selected) {
      await this.close();
      // Open the selected file
      await this.state.denops.cmd(`edit ${selected.absolutePath}`);
    }
  }

  /**
   * Handles cancellation
   */
  private async handleCancel(): Promise<void> {
    await this.close();
  }

  /**
   * Renders picker UI
   */
  private async render(): Promise<void> {
    if (!this.state.window || !this.state.scroller || !this.state.promptBuffer) {
      return;
    }

    // Get current query from prompt buffer
    const query = await getPromptText(this.state.denops, this.state.promptBuffer.bufferId);

    // Render viewport
    const lines = this.state.scroller.renderViewport({
      maxWidth: this.state.window.config.width - 4,
    });

    // Add status line
    const scrollInfo = this.state.scroller.getScrollInfo();
    const statusLine = createStatusLine(
      scrollInfo.current,
      scrollInfo.total,
      query,
    );

    // Get current input line (with prompt and query)
    const currentLines = await this.state.denops.call(
      "nvim_buf_get_lines",
      this.state.promptBuffer.bufferId,
      -1,
      -1,
      true
    ) as string[];
    const promptLine = currentLines[0] || "> ";

    // Combine: results + empty line + status + input line
    const allLines = [...lines, "", statusLine, promptLine];

    // Update buffer (and keep it modifiable for user input)
    await this.state.denops.call("nvim_buf_set_option",
      this.state.window.bufferId,
      "modifiable",
      true
    );

    await this.state.denops.call(
      "nvim_buf_set_lines",
      this.state.window.bufferId,
      0,
      -1,
      false,
      allLines,
    );

    // Keep buffer modifiable for user input on last line
    await this.state.denops.call("nvim_buf_set_option",
      this.state.window.bufferId,
      "modifiable",
      true
    );

    // Move cursor to end of input line (last line)
    const lineCount = allLines.length;
    const colPosition = promptLine.length;
    await this.state.denops.call("nvim_win_set_cursor",
      this.state.window.windowId,
      [lineCount, colPosition]
    );
  }

  /**
   * Handles errors
   */
  private async handleError(error: unknown): Promise<void> {
    const message = error instanceof Error ? error.message : String(error);
    await this.state.denops.call(
      "nvim_err_writeln",
      `Find Files Error: ${message}`,
    );
    await this.close();
  }
}

/**
 * Creates and opens find files picker
 *
 * @param denops - Denops instance
 * @param options - Picker options
 */
export async function findFiles(
  denops: Denops,
  options: FindFilesOptions = {},
): Promise<void> {
  const picker = new FindFilesPicker(denops);
  await picker.open(options);
}

/**
 * Handler for picker navigation
 * Called by key mappings via denops#notify
 *
 * @param bufferId - Buffer ID
 * @param direction - Navigation direction
 */
export async function handlePickerNavigate(
  bufferId: number,
  direction: "next" | "previous",
): Promise<void> {
  const picker = activePickerInstances.get(bufferId);
  if (!picker) {
    return;
  }

  try {
    await picker["handleNavigate"](direction);
  } catch (error) {
    console.error("Error in handlePickerNavigate:", error);
  }
}

/**
 * Handler for picker selection
 * Called by Enter key mapping via denops#notify
 *
 * @param bufferId - Buffer ID
 */
export async function handlePickerSelect(bufferId: number): Promise<void> {
  const picker = activePickerInstances.get(bufferId);
  if (!picker) {
    return;
  }

  try {
    await picker["handleSelect"]();
  } catch (error) {
    console.error("Error in handlePickerSelect:", error);
  }
}

/**
 * Handler for picker cancellation
 * Called by Escape key mapping via denops#notify
 *
 * @param bufferId - Buffer ID
 */
export async function handlePickerCancel(bufferId: number): Promise<void> {
  const picker = activePickerInstances.get(bufferId);
  if (!picker) {
    return;
  }

  try {
    await picker["handleCancel"]();
  } catch (error) {
    console.error("Error in handlePickerCancel:", error);
  }
}
