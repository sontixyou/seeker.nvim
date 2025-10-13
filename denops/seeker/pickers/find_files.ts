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
import type { FileItem, FindFilesOptions } from "../types/index.ts";
import { discoverFiles } from "../utils/file_system.ts";
import { fuzzyMatchFileItems } from "../fuzzy/matcher.ts";
import { sortFileItemsByScore } from "../fuzzy/scorer.ts";
import {
  createCenteredFloatingWindow,
  closeFloatingWindow,
  setBufferLines,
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

/**
 * Find files picker state
 */
interface FindFilesPickerState {
  /** Denops instance */
  denops: Denops;
  /** Floating window */
  window: FloatingWindow | null;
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
 * Find files picker instance
 */
export class FindFilesPicker {
  private state: FindFilesPickerState;

  constructor(denops: Denops) {
    this.state = {
      denops,
      window: null,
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
    // Create floating window
    this.state.window = await createCenteredFloatingWindow(
      this.state.denops,
      0.8, // 80% width
      0.6, // 60% height
      "rounded",
      "Find Files",
    );

    // Create virtual scroller
    const viewportSize = calculateViewportSize(
      this.state.window.config.height,
      2, // Reserve 2 lines for prompt and status
    );

    this.state.scroller = createVirtualScroller<FileItem>(viewportSize);
    this.state.scroller.setItems(this.state.allFiles);

    // Create input handler
    this.state.inputHandler = createInputHandler({
      onQueryChange: (query) => this.handleQueryChange(query),
      onSelect: () => this.handleSelect(),
      onCancel: () => this.handleCancel(),
      onNavigate: (direction) => this.handleNavigate(direction),
    });

    this.state.inputHandler.activate();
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
    if (!this.state.window || !this.state.scroller || !this.state.inputHandler) {
      return;
    }

    // Render viewport
    const lines = this.state.scroller.renderViewport({
      maxWidth: this.state.window.config.width - 4,
    });

    // Add prompt line
    const query = this.state.inputHandler.getQuery();
    const promptLine = `> ${query}`;

    // Add status line
    const scrollInfo = this.state.scroller.getScrollInfo();
    const statusLine = createStatusLine(
      scrollInfo.current,
      scrollInfo.total,
      query,
    );

    // Combine all lines
    const allLines = [promptLine, ...lines, "", statusLine];

    // Update buffer
    await setBufferLines(
      this.state.denops,
      this.state.window.bufferId,
      allLines,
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
