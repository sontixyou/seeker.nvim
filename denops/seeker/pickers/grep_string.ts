/**
 * Grep String Picker
 *
 * Searches for word under cursor using ripgrep
 * - Extracts word under cursor
 * - Runs ripgrep search
 * - Fuzzy matching on results
 * - Navigates to selected match
 */

import type { Denops } from "jsr:@denops/std@^7.0.0";
import type { SearchResult, GrepStringOptions } from "../types/index.ts";
import { isRipgrepAvailable, ripgrepSearch } from "../utils/external_tools.ts";
import { fuzzyMatchSearchResults } from "../fuzzy/matcher.ts";
import { sortSearchResultsByScore } from "../fuzzy/scorer.ts";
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
 * Grep string picker state
 */
interface GrepStringPickerState {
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
  /** Search string */
  searchString: string;
  /** Active status */
  active: boolean;
}

/**
 * Grep string picker instance
 */
export class GrepStringPicker {
  private state: GrepStringPickerState;

  constructor(denops: Denops) {
    this.state = {
      denops,
      window: null,
      allResults: [],
      scroller: null,
      inputHandler: null,
      cwd: "",
      searchString: "",
      active: false,
    };
  }

  /**
   * Opens the grep string picker
   */
  async open(options: GrepStringOptions = {}): Promise<void> {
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

      // Extract word under cursor if not provided
      this.state.searchString = options.searchTerm ||
        (await this.extractWordUnderCursor());

      if (!this.state.searchString) {
        throw new Error("No word under cursor to search for.");
      }

      // Execute search
      await this.executeSearch(options);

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
   * Extracts word under cursor
   */
  private async extractWordUnderCursor(): Promise<string> {
    return (await this.state.denops.call("expand", "<cword>")) as string;
  }

  /**
   * Executes ripgrep search
   */
  private async executeSearch(options: GrepStringOptions): Promise<void> {
    this.state.allResults = await ripgrepSearch(
      this.state.searchString,
      {
        cwd: this.state.cwd,
        caseSensitive: options.caseSensitive ?? false,
        respectGitignore: options.respectGitignore ?? true,
      },
    );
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
      `Grep: "${this.state.searchString}"`,
    );

    // Create virtual scroller
    const viewportSize = calculateViewportSize(
      this.state.window.config.height,
      2, // Reserve 2 lines for prompt and status
    );

    this.state.scroller = createVirtualScroller<SearchResult>(viewportSize);
    this.state.scroller.setItems(this.state.allResults);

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
   * Handles query change (filters results)
   */
  private async handleQueryChange(query: string): Promise<void> {
    if (!this.state.scroller) return;

    // If query is empty, show all results
    if (query.trim() === "") {
      this.state.scroller.setItems(this.state.allResults);
    } else {
      // Fuzzy match results
      const matched = fuzzyMatchSearchResults(query, this.state.allResults, {
        caseSensitive: false,
      });

      // Sort by score
      const sorted = sortSearchResultsByScore(matched);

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
    const promptLine = `Filter: ${query}`;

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
      `Grep String Error: ${message}`,
    );
    await this.close();
  }
}

/**
 * Creates and opens grep string picker
 *
 * @param denops - Denops instance
 * @param options - Picker options
 */
export async function grepString(
  denops: Denops,
  options: GrepStringOptions = {},
): Promise<void> {
  const picker = new GrepStringPicker(denops);
  await picker.open(options);
}
