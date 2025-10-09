// Setup verification test
import { describe, expect, it } from "vitest";

describe("Setup verification", () => {
  it("should run tests successfully", () => {
    expect(true).toBe(true);
  });

  it("should support basic TypeScript", () => {
    const greeting = (name: string): string => `Hello, ${name}!`;
    expect(greeting("Seeker")).toBe("Hello, Seeker!");
  });

  it("should support async/await", async () => {
    const asyncFunction = async (): Promise<number> => {
      await new Promise((resolve) => setTimeout(resolve, 1));
      return 42;
    };
    const result = await asyncFunction();
    expect(result).toBe(42);
  });
});
