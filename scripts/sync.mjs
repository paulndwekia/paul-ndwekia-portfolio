import { readFile, writeFile } from "node:fs/promises";
import {
  getCatalogueRepositoryNames,
  selectCatalogueRepositories
} from "./github-progress.mjs";

const owner = process.env.GITHUB_OWNER || "paulndwekia";
const token = process.env.GITHUB_TOKEN;
const headers = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  ...(token ? { Authorization: `Bearer ${token}` } : {})
};

async function api(path) {
  const response = await fetch(`https://api.github.com${path}`, { headers });
  if (!response.ok) throw new Error(`GitHub API ${response.status}: ${path}`);
  return response.json();
}

const catalogue = JSON.parse(await readFile("data/projects.json", "utf8"));
if (typeof catalogue.owner !== "string" || catalogue.owner.toLowerCase() !== owner.toLowerCase()) {
  throw new Error("GITHUB_OWNER must match the owner in the authoritative data/projects.json catalogue.");
}

const repositoryNames = getCatalogueRepositoryNames(catalogue.projects);

// Resolve each catalogue repository directly. This avoids silently dropping older
// projects because a recent-activity listing is paginated or sorted by push date.
const repositoryLookups = await Promise.all(
  repositoryNames.map((name) => api(`/repos/${owner}/${encodeURIComponent(name)}`))
);
const selected = selectCatalogueRepositories(catalogue.projects, repositoryLookups);

// Only public metadata from the eight authoritative catalogue repositories is
// written to the public website feed. Never silently publish a partial snapshot.
const activity = await Promise.all(selected.map(async (repo) => {
  let latest_commit = repo.description || "Public repository";
  try {
    const commits = await api(`/repos/${owner}/${encodeURIComponent(repo.name)}/commits?per_page=1`);
    latest_commit = commits[0]?.commit?.message?.split("\n")[0] || latest_commit;
  } catch (error) {
    latest_commit = "Recent commit details unavailable";
  }
  return {
    name: repo.name,
    html_url: repo.html_url,
    description: repo.description,
    language: repo.language,
    stars: repo.stargazers_count,
    pushed_at: repo.pushed_at,
    latest_commit
  };
}));

if (activity.length !== 8 || activity.some((repo, index) => repo.name.toLowerCase() !== repositoryNames[index].toLowerCase())) {
  throw new Error("GitHub progress snapshot did not resolve all eight catalogue repositories in catalogue order.");
}

const payload = { owner, generated_at: new Date().toISOString(), repositories: activity };
await writeFile("data/github-progress.json", JSON.stringify(payload, null, 2) + "\n");

console.log(`Synced all ${activity.length} authoritative catalogue repositories; data/projects.json was left unchanged.`);
