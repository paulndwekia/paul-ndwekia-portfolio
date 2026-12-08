import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  EXPECTED_CATALOGUE_PROJECTS,
  getCatalogueRepositoryNames,
  selectCatalogueRepositories
} from "./github-progress.mjs";

const catalogue = JSON.parse(await readFile("data/projects.json", "utf8"));
const projects = catalogue.projects;
const names = getCatalogueRepositoryNames(projects);

assert.equal(names.length, EXPECTED_CATALOGUE_PROJECTS);
assert.equal(new Set(names.map((name) => name.toLowerCase())).size, 8);

const shuffledPublicRepositories = [
  { name: "unrelated-public-repository", private: false },
  ...[...names].reverse().map((name) => ({
    name,
    private: false,
    html_url: `https://github.com/${catalogue.owner}/${name}`
  }))
];

const selected = selectCatalogueRepositories(projects, shuffledPublicRepositories);
assert.deepEqual(selected.map((repository) => repository.name), names);
assert.equal(selected.length, 8);
assert.ok(!selected.some((repository) => repository.name === "unrelated-public-repository"));

const missingProjectRepositories = shuffledPublicRepositories.filter(
  (repository) => repository.name.toLowerCase() !== names[0].toLowerCase()
);
assert.throws(
  () => selectCatalogueRepositories(projects, missingProjectRepositories),
  /Catalogue repositories missing from GitHub lookup/
);

const withPrivateRepository = shuffledPublicRepositories.map((repository) =>
  repository.name.toLowerCase() === names[0].toLowerCase()
    ? { ...repository, private: true }
    : repository
);
assert.throws(
  () => selectCatalogueRepositories(projects, withPrivateRepository),
  /not confirmed public/
);

const withDuplicateCatalogueRepository = projects.map((project, index) =>
  index === 1 ? { ...project, repository: projects[0].repository } : project
);
assert.throws(
  () => getCatalogueRepositoryNames(withDuplicateCatalogueRepository),
  /duplicate repository names/
);
assert.throws(
  () => getCatalogueRepositoryNames(projects.slice(0, 7)),
  /exactly 8 products/
);

console.log("GitHub progress selection passed: all eight catalogue repositories are required, ordered, public and unique.");
