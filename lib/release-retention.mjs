const SHA_PATTERN = /^[0-9a-f]{40}$/;

export function partitionReleaseCleanupTargets(targets, retainSha) {
  if (!SHA_PATTERN.test(retainSha || "")) throw new Error("Cleanup requires one full --retain-sha for the previous working release.");

  const retainedPath = `/var/www/.polezno-old-${retainSha}`;
  const uniqueTargets = [...new Set(targets)];
  return {
    retained: uniqueTargets.filter((target) => target === retainedPath),
    removable: uniqueTargets.filter((target) => target !== retainedPath),
    retainedPath,
  };
}
