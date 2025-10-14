/**
 * Git Files Picker
 *
 * Lists Git-tracked files with fuzzy matching
 * - Checks git availability
 * - Lists only tracked files
 * - Fuzzy matching on file paths
 * - Opens selected file in Neovim
 */

import type { Denops } from "jsr:@denops/std@^7.0.0";
import { join } from "jsr:@std/path@^1.0.0";
import type { FileItem, GitFilesOptions } from "../types/index.ts";
import { isGitAvailable, isGitRepository, gitListFiles } from "../utils/external_tools.ts";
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
 * Git files picker state
 */
interface GitFilesPickerState {
  /** Denops instance */
  denops: Denops;
  /** Floating window */
  window: FloatingWindow | null;
  /** All git-tracked files */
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
 * Git files picker instance
 */
export class GitFilesPicker {
  private state: GitFilesPickerState;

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
   * Opens the git files picker
   */
  async open(options: GitFilesOptions = {}): Promise<void> {
    if (this.state.active) {
      return; // Already open
    }

    try {
      // Get current working directory
      this.state.cwd = options.cwd ||
        (await this.state.denops.call("getcwd")) as string;

      // Check git availability
      if (!(await isGitAvailable())) {
        throw new Error(
          "Git is not available. Please install git to use git_files picker.",
        );
      }

      // Check if in git repository
      if (!(await isGitRepository(this.state.cwd))) {
        throw new Error(
          `Not a git repository: ${this.state.cwd}. Use find_files instead.`,
        );
      }

      // List git files
      await this.listGitFiles(options);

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
   * Lists git-tracked files
   */
  private async listGitFiles(options: GitFilesOptions): Promise<void> {
    const files = await gitListFiles({
      cwd: this.state.cwd,
      showUntracked: options.showUntracked ?? false,
      showIgnored: options.showIgnored ?? false,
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
      "Git Files",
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
      `Git Files Error: ${message}`,
    );
    await this.close();
  }
}

/**
 * Creates and opens git files picker
 *
 * @param denops - Denops instance
 * @param options - Picker options
 */
export async function gitFiles(
  denops: Denops,
  options: GitFilesOptions = {},
): Promise<void> {
  const picker = new GitFilesPicker(denops);
  await picker.open(options);
}
