/**
 * Live Grep Picker
 *
 * Real-time text search with incremental results
 * - Starts with empty query
 * - Debounced search input (300ms)
 * - Streams results as they arrive
 * - Incremental UI updates
 */

import type { Denops } from "jsr:@denops/std@^7.0.0";
import type { SearchResult, LiveGrepOptions } from "../types/index.ts";
import { isRipgrepAvailable, ripgrepStreamSearch, type RipgrepStreamController } from "../utils/external_tools.ts";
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
  DebouncedInputHandler,
  type InputHandler,
} from "../ui/input_handler.ts";
import { createStatusLine } from "../ui/renderer.ts";

/**
 * Live grep picker state
 */
interface LiveGrepPickerState {
  /** Denops instance */
  denops: Denops;
  /** Floating window */
  window: FloatingWindow | null;
  /** All search results */
  allResults: SearchResult[];
  /** Virtual scroller */
  scroller: VirtualScroller<SearchResult> | null;
  /** Input handler */
  inputHandler: InputHandler | null;
  /** Current working directory */
  cwd: string;
  /** Current search query */
  searchQuery: string;
  /** Active status */
  active: boolean;
  /** Search in progress */
  searching: boolean;
  /** Current search controller */
  searchController: RipgrepStreamController | null;
}

/**
 * Live grep picker instance
 */
export class LiveGrepPicker {
  private state: LiveGrepPickerState;

  constructor(denops: Denops) {
    this.state = {
      denops,
      window: null,
      allResults: [],
      scroller: null,
      inputHandler: null,
      cwd: "",
      searchQuery: "",
      active: false,
      searching: false,
      searchController: null,
    };
  }

  /**
   * Opens the live grep picker
   */
  async open(options: LiveGrepOptions = {}): Promise<void> {
    if (this.state.active) {
      return; // Already open
    }

    try {
      // Get current working directory
      this.state.cwd = options.cwd ||
        (await this.state.denops.call("getcwd")) as string;

      // Check ripgrep availability
      if (!(await isRipgrepAvailable())) {
        throw new Error(
          "Ripgrep is not available. Please install ripgrep (rg) to use grep features.",
        );
      }

      // Create UI
      await this.createUI();

      // Start interactive session
      this.state.active = true;

      // Initial render (empty state)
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

    // Cancel ongoing search
    if (this.state.searchController) {
      this.state.searchController.cancel();
      this.state.searchController = null;
    }

    // Close window
    if (this.state.window) {
      await closeFloatingWindow(this.state.denops, this.state.window);
      this.state.window = null;
    }

    // Cleanup
    this.state.scroller = null;
    this.state.inputHandler = null;
    this.state.allResults = [];
    this.state.searchQuery = "";
  }

  /**
   * Creates UI components
   */
  private async createUI(): Promise<void> {
    // Create floating window
    this.state.window = await createCenteredFloatingWindow(
      this.state.denops,
      0.9, // 90% width for grep results
      0.7, // 70% height
      "rounded",
      "Live Grep",
    );

    // Create virtual scroller
    const viewportSize = calculateViewportSize(
      this.state.window.config.height,
      2, // Reserve 2 lines for prompt and status
    );

    this.state.scroller = createVirtualScroller<SearchResult>(viewportSize);

    // Create debounced input handler (300ms debounce for grep)
    this.state.inputHandler = new DebouncedInputHandler({
      onQueryChange: (query: string) => this.handleQueryChange(query),
      onSelect: () => this.handleSelect(),
      onCancel: () => this.handleCancel(),
      onNavigate: (direction: "next" | "previous" | "pagedown" | "pageup") => this.handleNavigate(direction),
      debounceMs: 300, // 300ms debounce
    });

    this.state.inputHandler.activate();
  }

  /**
   * Handles query change (triggers search)
   */
  private async handleQueryChange(query: string): Promise<void> {
    if (!this.state.scroller) return;

    this.state.searchQuery = query;

    // If query is empty, clear results
    if (query.trim() === "") {
      this.state.allResults = [];
      this.state.scroller.setItems([]);
      await this.render();
      return;
    }

    // Minimum query length for search (2 characters)
    if (query.length < 2) {
      return;
    }

    // Execute search
    await this.executeSearch(query);
  }

  /**
   * Executes ripgrep search with streaming results
   */
  private async executeSearch(query: string): Promise<void> {
    if (!this.state.scroller) return;

    // Cancel previous search if any
    if (this.state.searchController) {
      this.state.searchController.cancel();
    }

    this.state.searching = true;
    this.state.allResults = [];
    this.state.scroller.setItems([]);

    try {
      // Stream results from ripgrep
      const results: SearchResult[] = [];
      let updateCounter = 0;

      // Create streaming search with callback
      this.state.searchController = await ripgrepStreamSearch(
        query,
        (result: SearchResult) => {
          results.push(result);
          updateCounter++;

          // Update UI every 50 results for incremental display
          if (updateCounter % 50 === 0 && this.state.scroller) {
            this.state.allResults = results;
            this.state.scroller.setItems(results);
            // Render asynchronously without awaiting
            void this.render();
          }
        },
        {
          cwd: this.state.cwd,
          caseSensitive: false,
          respectGitignore: true,
        },
      );

      // Wait for search to complete
      await this.state.searchController.done;

      // Final update with all results
      if (this.state.scroller) {
        this.state.allResults = results;
        this.state.scroller.setItems(results);
        await this.render();
      }
    } catch (error) {
      // Display error in status
      const errorMessage = error instanceof Error
        ? error.message
        : String(error);
      await this.state.denops.call(
        "nvim_err_writeln",
        `Search Error: ${errorMessage}`,
      );
    } finally {
      this.state.searching = false;
      this.state.searchController = null;
    }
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
      // Open the selected file at line
      await this.state.denops.cmd(
        `edit +${selected.lineNumber} ${selected.absolutePath}`,
      );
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
    const promptLine = `Search: ${query}${this.state.searching ? " (searching...)" : ""}`;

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
      `Live Grep Error: ${message}`,
    );
    await this.close();
  }
}

/**
 * Creates and opens live grep picker
 *
 * @param denops - Denops instance
 * @param options - Picker options
 */
export async function liveGrep(
  denops: Denops,
  options: LiveGrepOptions = {},
): Promise<void> {
  const picker = new LiveGrepPicker(denops);
  await picker.open(options);
}
