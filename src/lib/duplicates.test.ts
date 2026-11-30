import { describe, expect, it } from "vitest";
import type { DuplicateGroup } from "../types";
import { defaultDuplicateSelection, keptPathsFrom } from "./duplicates";

function file(path: string) {
  return {
    path,
    name: path,
    location: "/tmp",
    size: 10,
    modifiedAt: 0,
    fileType: "TXT",
    categories: ["duplicate" as const],
  };
}

const group: DuplicateGroup = {
  hash: "abc",
  size: 10,
  recoverableBytes: 10,
  recommendedPath: "/tmp/a.txt",
  files: [file("/tmp/b.txt"), file("/tmp/a.txt"), file("/tmp/c.txt")],
};

describe("duplicate defaults", () => {
  it("keeps the recommended copy unselected", () => {
    const selection = defaultDuplicateSelection([group]);

    expect(selection.has("/tmp/a.txt")).toBe(false);
    expect(selection.has("/tmp/b.txt")).toBe(true);
    expect(selection.has("/tmp/c.txt")).toBe(true);
  });

  it("tracks the recommended path per group", () => {
    expect(keptPathsFrom([group])).toEqual({ abc: "/tmp/a.txt" });
  });
});
