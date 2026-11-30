import type { DuplicateGroup } from "../types";

export function defaultDuplicateSelection(groups: DuplicateGroup[]): Set<string> {
  const selection = new Set<string>();

  groups.forEach((group) => {
    group.files.forEach((file) => {
      if (file.path !== group.recommendedPath) selection.add(file.path);
    });
  });

  return selection;
}

export function keptPathsFrom(groups: DuplicateGroup[]): Record<string, string> {
  return Object.fromEntries(groups.map((group) => [group.hash, group.recommendedPath]));
}
