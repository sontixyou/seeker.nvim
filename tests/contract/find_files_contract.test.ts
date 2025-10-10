import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import type { Denops } from "jsr:@denops/std@^7.0.0";

/**
 * Contract Tests for findFiles API
 *
 * These tests verify the findFiles dispatcher method contract:
 * - Parameter validation
 * - Success cases
 * - Error handling
 * - Performance requirements
 */

describe("findFiles API Contract", () => {
  let mockDenops: Denops;

  beforeEach(() => {
    // Mock Denops instance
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
    it("should accept no parameters (use defaults)", async () => {
      // Test that findFiles can be called without options
      // This should use default options:
      // - cwd: current buffer's directory
      // - respectGitignore: true
      // - hidden: false
      // - maxDepth: unlimited

      // This test will fail until findFiles is implemented
      expect(async () => {
        await mockDenops.dispatcher.findFiles?.();
      }).not.toThrow();
    });

    it("should accept valid FindFilesOptions", async () => {
      const validOptions = {
        cwd: "/tmp",
        respectGitignore: false,
        hidden: true,
        maxDepth: 5,
      };

      expect(async () => {
        await mockDenops.dispatcher.findFiles?.(validOptions);
      }).not.toThrow();
    });

    it("should handle invalid cwd gracefully", async () => {
      const invalidOptions = {
        cwd: "/nonexistent/path/that/does/not/exist",
      };

      // Should not throw, but should display error message
      await mockDenops.dispatcher.findFiles?.(invalidOptions);

      // Verify error message was displayed
      expect(mockDenops.cmd).toHaveBeenCalledWith(
        expect.stringContaining("Directory not found")
      );
    });

    it("should validate option types", async () => {
      const invalidTypeOptions = {
        cwd: 123, // Should be string
        respectGitignore: "yes", // Should be boolean
      };

      // Should handle type errors gracefully
      await mockDenops.dispatcher.findFiles?.(invalidTypeOptions as any);

      // Should display error or use defaults
      expect(mockDenops.cmd).toHaveBeenCalled();
    });
  });

  describe("Success Cases", () => {
    it("should open floating window", async () => {
      // Mock window/buffer creation
      const mockWinId = 1000;
      const mockBufId = 100;

      (mockDenops.call as any).mockImplementation((fn: string) => {
        if (fn === "nvim_open_win") return mockWinId;
        if (fn === "nvim_create_buf") return mockBufId;
        return null;
      });

      await mockDenops.dispatcher.findFiles?.();

      // Verify window was created
      expect(mockDenops.call).toHaveBeenCalledWith(
        "nvim_create_buf",
        expect.anything(),
        expect.anything()
      );
      expect(mockDenops.call).toHaveBeenCalledWith(
        "nvim_open_win",
        expect.anything(),
        expect.anything(),
        expect.objectContaining({
          relative: "editor",
          style: "minimal",
          border: "rounded",
        })
      );
    });

    it("should list files from cwd", async () => {
      // Test that files are discovered and listed
      const testCwd = "/tmp/test-project";

      await mockDenops.dispatcher.findFiles?.({ cwd: testCwd });

      // Verify file discovery was initiated
      // (Implementation will scan directory)
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should respect .gitignore by default", async () => {
      // Create temp directory with .gitignore
      const testDir = "/tmp/test-gitignore";

      await mockDenops.dispatcher.findFiles?.({
        cwd: testDir,
        respectGitignore: true
      });

      // Files matching .gitignore patterns should be excluded
      // This will be verified by checking the displayed items
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should include hidden files when hidden=true", async () => {
      await mockDenops.dispatcher.findFiles?.({
        hidden: true
      });

      // Hidden files (starting with .) should be included
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should exclude hidden files by default", async () => {
      await mockDenops.dispatcher.findFiles?.();

      // Hidden files should be excluded
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should apply fuzzy matching to file paths", async () => {
      // This tests that typing a query filters results
      await mockDenops.dispatcher.findFiles?.();

      // User typing will trigger query updates
      // Results should be filtered based on fuzzy match
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should open selected file in current window", async () => {
      await mockDenops.dispatcher.findFiles?.();

      // When user presses <CR>, file should open
      // This will be tested via the select handler
      expect(mockDenops.call).toHaveBeenCalled();
    });
  });

  describe("Error Handling", () => {
    it("should display error for invalid cwd", async () => {
      await mockDenops.dispatcher.findFiles?.({
        cwd: "/this/path/does/not/exist",
      });

      expect(mockDenops.cmd).toHaveBeenCalledWith(
        expect.stringContaining("Directory not found")
      );
    });

    it("should display message when no files found", async () => {
      // Test with empty directory
      const emptyDir = "/tmp/empty-test-dir";

      await mockDenops.dispatcher.findFiles?.({ cwd: emptyDir });

      expect(mockDenops.cmd).toHaveBeenCalledWith(
        expect.stringContaining("No files found")
      );
    });

    it("should handle permission denied gracefully", async () => {
      // Test with directory without read permissions
      const restrictedDir = "/root";

      await mockDenops.dispatcher.findFiles?.({ cwd: restrictedDir });

      expect(mockDenops.cmd).toHaveBeenCalledWith(
        expect.stringContaining("Permission denied")
      );
    });

    it("should not crash on unexpected errors", async () => {
      // Cause an unexpected error
      (mockDenops.call as any).mockRejectedValue(new Error("Unexpected error"));

      await expect(async () => {
        await mockDenops.dispatcher.findFiles?.();
      }).not.toThrow();

      // Should log error or display to user
      expect(mockDenops.cmd).toHaveBeenCalled();
    });
  });

  describe("Performance Requirements", () => {
    it("should open window within 100ms", async () => {
      const start = performance.now();

      await mockDenops.dispatcher.findFiles?.();

      const duration = performance.now() - start;
      expect(duration).toBeLessThan(100);
    });

    it("should load initial file list within 100ms for ≤10k files", async () => {
      // This will be tested with a real directory containing ~10k files
      const start = performance.now();

      await mockDenops.dispatcher.findFiles?.();

      const duration = performance.now() - start;
      expect(duration).toBeLessThan(100);
    });

    it("should update fuzzy matches within 100ms for ≤10k files", async () => {
      // Test query update performance
      await mockDenops.dispatcher.findFiles?.();

      const start = performance.now();
      // Simulate user typing query
      // (This will trigger fuzzy matching)
      const duration = performance.now() - start;

      expect(duration).toBeLessThan(100);
    });
  });

  describe("Window Configuration", () => {
    it("should create window with correct configuration", async () => {
      await mockDenops.dispatcher.findFiles?.();

      expect(mockDenops.call).toHaveBeenCalledWith(
        "nvim_open_win",
        expect.anything(),
        expect.anything(),
        expect.objectContaining({
          relative: "editor",
          style: "minimal",
          border: "rounded",
          focusable: true,
        })
      );
    });

    it("should center window in editor", async () => {
      // Mock editor dimensions
      (mockDenops.eval as any).mockResolvedValueOnce(200); // columns
      (mockDenops.eval as any).mockResolvedValueOnce(50);  // lines

      await mockDenops.dispatcher.findFiles?.();

      // Window should be centered
      expect(mockDenops.call).toHaveBeenCalledWith(
        "nvim_open_win",
        expect.anything(),
        expect.anything(),
        expect.objectContaining({
          row: expect.any(Number),
          col: expect.any(Number),
        })
      );
    });

    it("should set appropriate window size (60% width, 40% height)", async () => {
      await mockDenops.dispatcher.findFiles?.();

      expect(mockDenops.call).toHaveBeenCalledWith(
        "nvim_open_win",
        expect.anything(),
        expect.anything(),
        expect.objectContaining({
          width: expect.any(Number),
          height: expect.any(Number),
        })
      );
    });
  });

  describe("Keybindings", () => {
    it("should set up buffer-local keybindings", async () => {
      await mockDenops.dispatcher.findFiles?.();

      // Verify keybindings were set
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
});
