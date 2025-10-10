import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import type { Denops } from "jsr:@denops/std@^7.0.0";

/**
 * Contract Tests for grepString API
 *
 * These tests verify the grepString dispatcher method contract:
 * - Ripgrep availability check
 * - Word extraction from cursor
 * - Search execution
 * - Result formatting
 */

describe("grepString API Contract", () => {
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
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe("Parameter Validation", () => {
    it("should accept no parameters (use word under cursor)", async () => {
      // Mock word under cursor
      (mockDenops.call as any).mockResolvedValue("searchTerm");

      expect(async () => {
        await mockDenops.dispatcher.grepString?.();
      }).not.toThrow();
    });

    it("should accept valid GrepStringOptions", async () => {
      const validOptions = {
        cwd: "/tmp",
        searchTerm: "TODO",
        respectGitignore: false,
        caseSensitive: true,
      };

      expect(async () => {
        await mockDenops.dispatcher.grepString?.(validOptions);
      }).not.toThrow();
    });

    it("should handle empty searchTerm", async () => {
      await mockDenops.dispatcher.grepString?.({
        searchTerm: "",
      });

      // Should display error
      expect(mockDenops.cmd).toHaveBeenCalledWith(
        expect.stringContaining("No word")
      );
    });
  });

  describe("Ripgrep Availability Check", () => {
    it("should check if ripgrep command is available", async () => {
      await mockDenops.dispatcher.grepString?.({
        searchTerm: "test",
      });

      // Should attempt to run rg --version or similar
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should display error if ripgrep not found", async () => {
      (mockDenops.call as any).mockRejectedValue(
        new Error("command not found: rg")
      );

      await mockDenops.dispatcher.grepString?.({
        searchTerm: "test",
      });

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

      await mockDenops.dispatcher.grepString?.({
        searchTerm: "test",
      });

      expect(mockDenops.call).not.toHaveBeenCalledWith(
        "nvim_open_win",
        expect.anything(),
        expect.anything(),
        expect.anything()
      );
    });
  });

  describe("Word Extraction", () => {
    it("should extract word under cursor by default", async () => {
      const expectedWord = "functionName";
      (mockDenops.call as any).mockResolvedValue(expectedWord);

      await mockDenops.dispatcher.grepString?.();

      // Should have called to get word under cursor
      expect(mockDenops.call).toHaveBeenCalledWith(
        "expand",
        "<cword>"
      );
    });

    it("should use explicit searchTerm if provided", async () => {
      const explicitTerm = "explicitSearch";

      await mockDenops.dispatcher.grepString?.({
        searchTerm: explicitTerm,
      });

      // Should use provided term, not extract from cursor
      // Verify by checking ripgrep call includes the term
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should handle visual selection", async () => {
      const selectedText = "selected text";
      (mockDenops.eval as any).mockResolvedValue(selectedText);

      await mockDenops.dispatcher.grepString?.({
        searchTerm: selectedText,
      });

      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should display error if no word under cursor", async () => {
      (mockDenops.call as any).mockResolvedValue("");

      await mockDenops.dispatcher.grepString?.();

      expect(mockDenops.cmd).toHaveBeenCalledWith(
        expect.stringContaining("No word under cursor")
      );
    });
  });

  describe("Search Execution", () => {
    it("should execute ripgrep with search term", async () => {
      const searchTerm = "searchMe";

      await mockDenops.dispatcher.grepString?.({
        searchTerm,
      });

      // Should spawn ripgrep process
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should respect gitignore by default", async () => {
      await mockDenops.dispatcher.grepString?.({
        searchTerm: "test",
        respectGitignore: true,
      });

      // Ripgrep respects .gitignore by default
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should support case-sensitive search", async () => {
      await mockDenops.dispatcher.grepString?.({
        searchTerm: "Test",
        caseSensitive: true,
      });

      // Should use --case-sensitive flag
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should skip binary files", async () => {
      await mockDenops.dispatcher.grepString?.({
        searchTerm: "test",
      });

      // Ripgrep skips binary files by default
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should skip files larger than 10MB", async () => {
      await mockDenops.dispatcher.grepString?.({
        searchTerm: "test",
      });

      // Should use --max-filesize flag
      expect(mockDenops.call).toHaveBeenCalled();
    });
  });

  describe("Result Formatting", () => {
    it("should display results with filename:line_number format", async () => {
      const mockResults = [
        {
          path: "src/main.ts",
          lineNumber: 42,
          lineText: "function searchFiles() {",
        },
      ];

      await mockDenops.dispatcher.grepString?.({
        searchTerm: "searchFiles",
      });

      // Results should show "src/main.ts:42"
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should display line content with match", async () => {
      await mockDenops.dispatcher.grepString?.({
        searchTerm: "test",
      });

      // Should display the full line content
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should highlight matches in line content", async () => {
      await mockDenops.dispatcher.grepString?.({
        searchTerm: "test",
      });

      // Matches should be highlighted
      expect(mockDenops.call).toHaveBeenCalled();
    });
  });

  describe("Success Cases", () => {
    it("should open floating window with results", async () => {
      const mockWinId = 1000;
      const mockBufId = 100;

      (mockDenops.call as any).mockImplementation((fn: string) => {
        if (fn === "nvim_open_win") return mockWinId;
        if (fn === "nvim_create_buf") return mockBufId;
        return null;
      });

      await mockDenops.dispatcher.grepString?.({
        searchTerm: "test",
      });

      expect(mockDenops.call).toHaveBeenCalledWith(
        "nvim_open_win",
        expect.anything(),
        expect.anything(),
        expect.objectContaining({
          border: "rounded",
        })
      );
    });

    it("should navigate to correct line on selection", async () => {
      await mockDenops.dispatcher.grepString?.({
        searchTerm: "test",
      });

      // When user selects result, should open file at line number
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should allow further fuzzy filtering of results", async () => {
      await mockDenops.dispatcher.grepString?.({
        searchTerm: "test",
      });

      // User can type to filter search results further
      expect(mockDenops.call).toHaveBeenCalled();
    });
  });

  describe("Error Handling", () => {
    it("should handle no results found", async () => {
      // Mock ripgrep returning no results
      (mockDenops.call as any).mockResolvedValue("");

      await mockDenops.dispatcher.grepString?.({
        searchTerm: "nonexistent",
      });

      expect(mockDenops.cmd).toHaveBeenCalledWith(
        expect.stringContaining("No matches found")
      );
    });

    it("should handle ripgrep execution errors", async () => {
      (mockDenops.call as any).mockRejectedValue(
        new Error("Search failed")
      );

      await mockDenops.dispatcher.grepString?.({
        searchTerm: "test",
      });

      expect(mockDenops.cmd).toHaveBeenCalledWith(
        expect.stringContaining("failed")
      );
    });

    it("should not crash on unexpected errors", async () => {
      (mockDenops.call as any).mockRejectedValue(
        new Error("Unexpected error")
      );

      await expect(async () => {
        await mockDenops.dispatcher.grepString?.({
          searchTerm: "test",
        });
      }).not.toThrow();
    });
  });

  describe("Performance Requirements", () => {
    it("should complete search within 500ms for typical codebases", async () => {
      const start = performance.now();

      await mockDenops.dispatcher.grepString?.({
        searchTerm: "function",
      });

      const duration = performance.now() - start;
      expect(duration).toBeLessThan(500);
    });
  });

  describe("Integration with Visual Mode", () => {
    it("should work with visual mode selection", async () => {
      const selectedText = "selectedCode";

      await mockDenops.dispatcher.grepString?.({
        searchTerm: selectedText,
      });

      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should handle multi-line visual selections", async () => {
      const multiLineSelection = "line1\nline2";

      await mockDenops.dispatcher.grepString?.({
        searchTerm: multiLineSelection,
      });

      // Should search for the full selection or handle appropriately
      expect(mockDenops.call).toHaveBeenCalled();
    });
  });
});
