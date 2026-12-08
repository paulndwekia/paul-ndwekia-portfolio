export const EXPECTED_CATALOGUE_PROJECTS = 8;

export function getCatalogueRepositoryNames(projects) {
  if (!Array.isArray(projects) || projects.length !== EXPECTED_CATALOGUE_PROJECTS) {
    throw new Error(`The authoritative catalogue must contain exactly ${EXPECTED_CATALOGUE_PROJECTS} products.`);
  }

  const names = projects.map((project) =>
    typeof project?.repository === "string" ? project.repository.trim() : ""
  );

  if (names.some((name) => !name)) {
    throw new Error("Every catalogue product must declare a repository name.");
  }

  const normalized = names.map((name) => name.toLowerCase());
  if (new Set(normalized).size !== normalized.length) {
    throw new Error("The catalogue contains duplicate repository names.");
  }

  return names;
}

export function selectCatalogueRepositories(projects, repositories) {
  const names = getCatalogueRepositoryNames(projects);
  if (!Array.isArray(repositories)) {
    throw new Error("GitHub repository lookup did not return a repository list.");
  }

  const byName = new Map(
    repositories
      .filter((repository) => repository && typeof repository.name === "string")
      .map((repository) => [repository.name.toLowerCase(), repository])
  );

  const missing = names.filter((name) => !byName.has(name.toLowerCase()));
  if (missing.length) {
    throw new Error(
      `Catalogue repositories missing from GitHub lookup: ${missing.join(", ")}. Progress snapshot was not updated.`
    );
  }

  return names.map((name) => {
    const repository = byName.get(name.toLowerCase());
    if (repository.private !== false) {
      throw new Error(
        `Catalogue repository "${name}" is not confirmed public. Refusing to publish its metadata.`
      );
    }
    return repository;
  });
}
