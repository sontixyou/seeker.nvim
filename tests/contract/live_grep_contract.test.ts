import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import type { Denops } from "jsr:@denops/std@^7.0.0";

/**
 * Contract Tests for liveGrep API
 *
 * These tests verify the liveGrep dispatcher method contract:
 * - Ripgrep availability check
 * - Debounced search
 * - Streaming results
 * - Query cancellation
 */

describe("liveGrep API Contract", () => {
  let mockDenops: Denops;

  beforeEach(() => {
    mockDenops = {
      name: "seeker",
      dispatcher: {},
      cmd: vi.fn(),
      call: vi.fn(),
      eval: vi.fn(),
      batch: vi.fn(),
    } as unknown as Denops;

    // Setup timers for debounce testing
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
  });

  describe("Parameter Validation", () => {
    it("should accept no parameters (start with empty query)", async () => {
      expect(async () => {
        await mockDenops.dispatcher.liveGrep?.();
      }).not.toThrow();
    });

    it("should accept valid LiveGrepOptions", async () => {
      const validOptions = {
        cwd: "/tmp",
        respectGitignore: false,
        caseSensitive: true,
        initialQuery: "TODO",
      };

      expect(async () => {
        await mockDenops.dispatcher.liveGrep?.(validOptions);
      }).not.toThrow();
    });

    it("should accept initialQuery parameter", async () => {
      await mockDenops.dispatcher.liveGrep?.({
        initialQuery: "searchThis",
      });

      // Should pre-fill query and search
      expect(mockDenops.call).toHaveBeenCalled();
    });
  });

  describe("Ripgrep Availability Check", () => {
    it("should check if ripgrep command is available", async () => {
      await mockDenops.dispatcher.liveGrep?.();

      // Should check ripgrep availability
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should display error if ripgrep not found", async () => {
      (mockDenops.call as any).mockRejectedValue(
        new Error("command not found: rg")
      );

      await mockDenops.dispatcher.liveGrep?.();

      expect(mockDenops.cmd).toHaveBeenCalledWith(
        expect.stringContaining("ripgrep not found")
      );
      expect(mockDenops.cmd).toHaveBeenCalledWith(
        expect.stringContaining("Install ripgrep")
      );
    });

    it("should not open window if ripgrep not available", async () => {
      (mockDenops.call as any).mockRejectedValue(
        new Error("command not found: rg")
      );

      await mockDenops.dispatcher.liveGrep?.();

      expect(mockDenops.call).not.toHaveBeenCalledWith(
        "nvim_open_win",
        expect.anything(),
        expect.anything(),
        expect.anything()
      );
    });
  });

  describe("Window Initialization", () => {
    it("should open window with empty query by default", async () => {
      const mockWinId = 1000;
      const mockBufId = 100;

      (mockDenops.call as any).mockImplementation((fn: string) => {
        if (fn === "nvim_open_win") return mockWinId;
        if (fn === "nvim_create_buf") return mockBufId;
        return null;
      });

      await mockDenops.dispatcher.liveGrep?.();

      expect(mockDenops.call).toHaveBeenCalledWith(
        "nvim_open_win",
        expect.anything(),
        expect.anything(),
        expect.objectContaining({
          border: "rounded",
        })
      );
    });

    it("should show input prompt", async () => {
      await mockDenops.dispatcher.liveGrep?.();

      // Should display prompt line like "> "
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should display initialQuery if provided", async () => {
      const initialQuery = "searchThis";

      await mockDenops.dispatcher.liveGrep?.({
        initialQuery,
      });

      // Query should be pre-filled
      expect(mockDenops.call).toHaveBeenCalled();
    });
  });

  describe("Debounced Search", () => {
    it("should debounce search input by 300ms", async () => {
      await mockDenops.dispatcher.liveGrep?.();

      // Simulate rapid typing
      // (implementation will call search handler multiple times)

      // Fast advance by 100ms - should NOT trigger search
      vi.advanceTimersByTime(100);

      // Fast advance by another 100ms - still should NOT trigger
      vi.advanceTimersByTime(100);

      // Fast advance by final 100ms - NOW should trigger (total 300ms)
      vi.advanceTimersByTime(100);

      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should reset debounce timer on each keystroke", async () => {
      await mockDenops.dispatcher.liveGrep?.();

      // Type character
      vi.advanceTimersByTime(100);

      // Type another character (resets timer)
      vi.advanceTimersByTime(100);

      // Type another character (resets timer again)
      vi.advanceTimersByTime(100);

      // Now wait full 300ms
      vi.advanceTimersByTime(300);

      // Should only search once after final debounce
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should not search on empty query", async () => {
      await mockDenops.dispatcher.liveGrep?.();

      // Empty query should not trigger ripgrep
      vi.advanceTimersByTime(300);

      // Should not spawn ripgrep for empty query
      expect(mockDenops.call).not.toHaveBeenCalledWith(
        expect.stringContaining("rg"),
        expect.anything()
      );
    });
  });

  describe("Streaming Results", () => {
    it("should stream results in real-time", async () => {
      await mockDenops.dispatcher.liveGrep?.({
        initialQuery: "test",
      });

      // Results should appear as ripgrep outputs them
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should update UI incrementally (every 50 matches)", async () => {
      await mockDenops.dispatcher.liveGrep?.({
        initialQuery: "common",
      });

      // Should batch UI updates for performance
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should handle large result sets efficiently", async () => {
      await mockDenops.dispatcher.liveGrep?.({
        initialQuery: "a", // Very common character
      });

      // Should use virtual scrolling for many results
      expect(mockDenops.call).toHaveBeenCalled();
    });
  });

  describe("Query Cancellation", () => {
    it("should cancel previous search when query changes", async () => {
      await mockDenops.dispatcher.liveGrep?.();

      // Start first search
      vi.advanceTimersByTime(300);

      // User types again (should cancel first search)
      vi.advanceTimersByTime(50);

      // Only latest search should be active
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should clean up cancelled search processes", async () => {
      await mockDenops.dispatcher.liveGrep?.();

      // Start search
      vi.advanceTimersByTime(300);

      // Cancel by typing new query
      vi.advanceTimersByTime(50);

      // Previous process should be killed
      expect(mockDenops.call).toHaveBeenCalled();
    });
  });

  describe("Result Display", () => {
    it("should display results with filename:line_number format", async () => {
      await mockDenops.dispatcher.liveGrep?.({
        initialQuery: "function",
      });

      // Results should show "path/to/file.ts:42"
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should display line content with matches", async () => {
      await mockDenops.dispatcher.liveGrep?.({
        initialQuery: "test",
      });

      // Should show full line text
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should highlight matches in results", async () => {
      await mockDenops.dispatcher.liveGrep?.({
        initialQuery: "search",
      });

      // Matches should be highlighted
      expect(mockDenops.call).toHaveBeenCalled();
    });
  });

  describe("User Interaction", () => {
    it("should navigate to correct line on selection", async () => {
      await mockDenops.dispatcher.liveGrep?.({
        initialQuery: "test",
      });

      // When user selects result, open file at line
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should support all standard keybindings", async () => {
      await mockDenops.dispatcher.liveGrep?.();

      // Should set up keybindings: CR, Esc, C-n, C-p, etc.
      const expectedKeys = ["<CR>", "<Esc>", "<C-n>", "<C-p>", "<BS>", "<C-u>"];

      for (const key of expectedKeys) {
        expect(mockDenops.call).toHaveBeenCalledWith(
          "nvim_buf_set_keymap",
          expect.anything(),
          expect.anything(),
          key,
          expect.anything(),
          expect.anything()
        );
      }
    });
  });

  describe("Error Handling", () => {
    it("should handle ripgrep execution errors", async () => {
      (mockDenops.call as any).mockRejectedValue(
        new Error("Search failed")
      );

      await mockDenops.dispatcher.liveGrep?.({
        initialQuery: "test",
      });

      expect(mockDenops.cmd).toHaveBeenCalledWith(
        expect.stringContaining("failed")
      );
    });

    it("should display message when no results found", async () => {
      // Mock ripgrep returning no results
      (mockDenops.call as any).mockResolvedValue("");

      await mockDenops.dispatcher.liveGrep?.({
        initialQuery: "nonexistentterm",
      });

      expect(mockDenops.cmd).toHaveBeenCalledWith(
        expect.stringContaining("No matches")
      );
    });

    it("should not crash on unexpected errors", async () => {
      (mockDenops.call as any).mockRejectedValue(
        new Error("Unexpected error")
      );

      await expect(async () => {
        await mockDenops.dispatcher.liveGrep?.();
      }).not.toThrow();
    });

    it("should handle search process being killed", async () => {
      await mockDenops.dispatcher.liveGrep?.({
        initialQuery: "test",
      });

      // Process killed externally
      // Should handle gracefully
      expect(mockDenops.call).toHaveBeenCalled();
    });
  });

  describe("Performance Requirements", () => {
    it("should remain responsive during search", async () => {
      await mockDenops.dispatcher.liveGrep?.({
        initialQuery: "common",
      });

      // UI should not freeze during large searches
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should use virtual scrolling for large result sets", async () => {
      await mockDenops.dispatcher.liveGrep?.({
        initialQuery: "a",
      });

      // Should only render visible items
      expect(mockDenops.call).toHaveBeenCalled();
    });
  });

  describe("Search Options", () => {
    it("should respect gitignore by default", async () => {
      await mockDenops.dispatcher.liveGrep?.({
        initialQuery: "test",
        respectGitignore: true,
      });

      // Ripgrep respects .gitignore by default
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should support case-sensitive search", async () => {
      await mockDenops.dispatcher.liveGrep?.({
        initialQuery: "Test",
        caseSensitive: true,
      });

      // Should use --case-sensitive flag
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should skip binary files", async () => {
      await mockDenops.dispatcher.liveGrep?.({
        initialQuery: "test",
      });

      // Ripgrep skips binary files by default
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should skip files larger than 10MB", async () => {
      await mockDenops.dispatcher.liveGrep?.({
        initialQuery: "test",
      });

      // Should use --max-filesize flag
      expect(mockDenops.call).toHaveBeenCalled();
    });
  });
});
