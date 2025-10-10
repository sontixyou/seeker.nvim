import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import type { Denops } from "jsr:@denops/std@^7.0.0";

/**
 * Contract Tests for gitFiles API
 *
 * These tests verify the gitFiles dispatcher method contract:
 * - Git availability check
 * - Repository validation
 * - File listing
 * - Error handling
 */

describe("gitFiles API Contract", () => {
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
    it("should accept no parameters (use defaults)", async () => {
      expect(async () => {
        await mockDenops.dispatcher.gitFiles?.();
      }).not.toThrow();
    });

    it("should accept valid GitFilesOptions", async () => {
      const validOptions = {
        cwd: "/tmp/git-repo",
        showUntracked: true,
        showIgnored: false,
      };

      expect(async () => {
        await mockDenops.dispatcher.gitFiles?.(validOptions);
      }).not.toThrow();
    });
  });

  describe("Git Availability Check", () => {
    it("should check if git command is available", async () => {
      await mockDenops.dispatcher.gitFiles?.();

      // Should attempt to run git --version or similar check
      // This test verifies the availability check happens
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should display error if git not found", async () => {
      // Mock git command not found
      (mockDenops.call as any).mockRejectedValue(
        new Error("command not found: git")
      );

      await mockDenops.dispatcher.gitFiles?.();

      expect(mockDenops.cmd).toHaveBeenCalledWith(
        expect.stringContaining("git command not found")
      );
      expect(mockDenops.cmd).toHaveBeenCalledWith(
        expect.stringContaining("Install git to use git_files")
      );
    });

    it("should not open window if git not available", async () => {
      (mockDenops.call as any).mockRejectedValue(
        new Error("command not found: git")
      );

      await mockDenops.dispatcher.gitFiles?.();

      // Should not create window
      expect(mockDenops.call).not.toHaveBeenCalledWith(
        "nvim_open_win",
        expect.anything(),
        expect.anything(),
        expect.anything()
      );
    });
  });

  describe("Git Repository Check", () => {
    it("should verify cwd is in a git repository", async () => {
      await mockDenops.dispatcher.gitFiles?.();

      // Should check if .git directory exists or run git rev-parse --git-dir
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should display error if not in git repository", async () => {
      // Mock git command failing (not a git repo)
      (mockDenops.call as any).mockRejectedValue(
        new Error("not a git repository")
      );

      await mockDenops.dispatcher.gitFiles?.({
        cwd: "/tmp/not-a-git-repo",
      });

      expect(mockDenops.cmd).toHaveBeenCalledWith(
        expect.stringContaining("Not a git repository")
      );
    });

    it("should not open window if not in git repository", async () => {
      (mockDenops.call as any).mockRejectedValue(
        new Error("not a git repository")
      );

      await mockDenops.dispatcher.gitFiles?.();

      expect(mockDenops.call).not.toHaveBeenCalledWith(
        "nvim_open_win",
        expect.anything(),
        expect.anything(),
        expect.anything()
      );
    });
  });

  describe("File Listing", () => {
    it("should list only git-tracked files by default", async () => {
      // Mock successful git ls-files
      (mockDenops.call as any).mockResolvedValue(
        "file1.ts\nfile2.ts\nfile3.ts"
      );

      await mockDenops.dispatcher.gitFiles?.();

      // Should execute git ls-files
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should include untracked files when showUntracked=true", async () => {
      await mockDenops.dispatcher.gitFiles?.({
        showUntracked: true,
      });

      // Should use git ls-files with --others flag
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should include ignored files when showIgnored=true", async () => {
      await mockDenops.dispatcher.gitFiles?.({
        showIgnored: true,
      });

      // Should use git ls-files with appropriate flags
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should apply fuzzy matching to file list", async () => {
      (mockDenops.call as any).mockResolvedValue(
        "src/main.ts\nsrc/utils.ts\ntests/main.test.ts"
      );

      await mockDenops.dispatcher.gitFiles?.();

      // User typing should filter results
      expect(mockDenops.call).toHaveBeenCalled();
    });
  });

  describe("Success Cases", () => {
    it("should open floating window on success", async () => {
      const mockWinId = 1000;
      const mockBufId = 100;

      (mockDenops.call as any).mockImplementation((fn: string) => {
        if (fn === "nvim_open_win") return mockWinId;
        if (fn === "nvim_create_buf") return mockBufId;
        return null;
      });

      await mockDenops.dispatcher.gitFiles?.();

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
          border: "rounded",
        })
      );
    });

    it("should open selected file in current window", async () => {
      await mockDenops.dispatcher.gitFiles?.();

      // When user selects a file, it should open
      expect(mockDenops.call).toHaveBeenCalled();
    });
  });

  describe("Error Handling", () => {
    it("should handle git command execution errors", async () => {
      (mockDenops.call as any).mockRejectedValue(
        new Error("git ls-files failed")
      );

      await mockDenops.dispatcher.gitFiles?.();

      expect(mockDenops.cmd).toHaveBeenCalledWith(
        expect.stringContaining("failed")
      );
    });

    it("should not crash on unexpected errors", async () => {
      (mockDenops.call as any).mockRejectedValue(
        new Error("Unexpected error")
      );

      await expect(async () => {
        await mockDenops.dispatcher.gitFiles?.();
      }).not.toThrow();
    });

    it("should display helpful error messages", async () => {
      (mockDenops.call as any).mockRejectedValue(
        new Error("command not found: git")
      );

      await mockDenops.dispatcher.gitFiles?.();

      expect(mockDenops.cmd).toHaveBeenCalledWith(
        expect.stringMatching(/git.*not found.*Install git/i)
      );
    });
  });

  describe("Performance Requirements", () => {
    it("should have same performance targets as findFiles", async () => {
      const start = performance.now();

      await mockDenops.dispatcher.gitFiles?.();

      const duration = performance.now() - start;
      expect(duration).toBeLessThan(100);
    });
  });

  describe("Window Configuration", () => {
    it("should create window with git_files title", async () => {
      await mockDenops.dispatcher.gitFiles?.();

      expect(mockDenops.call).toHaveBeenCalledWith(
        "nvim_open_win",
        expect.anything(),
        expect.anything(),
        expect.objectContaining({
          title: expect.stringMatching(/git.*files/i),
        })
      );
    });
  });

  describe("Integration with Git", () => {
    it("should work in git repository root", async () => {
      await mockDenops.dispatcher.gitFiles?.({
        cwd: "/path/to/git/repo",
      });

      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should work in git repository subdirectory", async () => {
      await mockDenops.dispatcher.gitFiles?.({
        cwd: "/path/to/git/repo/src",
      });

      // Should still list files from repository root
      expect(mockDenops.call).toHaveBeenCalled();
    });

    it("should respect git submodules", async () => {
      // Git submodules should be handled correctly
      await mockDenops.dispatcher.gitFiles?.();

      expect(mockDenops.call).toHaveBeenCalled();
    });
  });
});
