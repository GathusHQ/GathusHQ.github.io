// Builds projects.json for the landing page.
//
// For every public repository it collects the description, topics, screenshots,
// latest release (version, zip link, download count) and last update date.
// Settings live in projects.config.json. Runs on Node 18+ with no dependencies.

import { readFile, writeFile } from "node:fs/promises";

const config = JSON.parse(await readFile("projects.config.json", "utf8"));
const OWNER = config.owner;
const API = "https://api.github.com";
const IMAGE_EXTENSIONS = /\.(png|jpe?g|webp|gif)$/i;

const headers = {
  Accept: "application/vnd.github+json",
  "User-Agent": OWNER + "-landing-page"
};

// Inside GitHub Actions a token is provided, which raises the API rate limit.
if (process.env.GITHUB_TOKEN) {
  headers.Authorization = "Bearer " + process.env.GITHUB_TOKEN;
}

// Returns parsed JSON, or null when GitHub answers "not found".
async function github(path) {
  const response = await fetch(API + path, { headers });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error("GitHub API " + response.status + " for " + path + ": " + (await response.text()));
  }
  return response.json();
}

async function listRepos() {
  const repos = [];
  for (let page = 1; ; page++) {
    const batch = await github("/users/" + OWNER + "/repos?per_page=100&type=owner&sort=updated&page=" + page);
    if (!batch || batch.length === 0) break;
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  return repos;
}

function isListed(repo) {
  const name = repo.name.toLowerCase();
  const excluded = (config.exclude || []).map(item => item.toLowerCase());
  return !repo.fork
    && !repo.archived
    && !repo.private
    && name !== (OWNER + ".github.io").toLowerCase()
    && !excluded.includes(name);
}

function titleFrom(name) {
  return name
    .split("-")
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

// Every image in the repo's screenshots folder, in natural filename order (2 before 10).
async function findScreenshots(repo) {
  const files = await github("/repos/" + OWNER + "/" + repo.name + "/contents/screenshots");
  if (!Array.isArray(files)) return [];
  return files
    .filter(file => file.type === "file" && IMAGE_EXTENSIONS.test(file.name))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    .map(file => file.download_url);
}

async function findRelease(repo) {
  const release = await github("/repos/" + OWNER + "/" + repo.name + "/releases/latest");
  if (!release) return null;
  const zip = (release.assets || []).find(asset => asset.name.toLowerCase().endsWith(".zip"));
  return {
    tag: release.tag_name,
    zipUrl: zip ? zip.browser_download_url : null,
    downloads: zip ? zip.download_count : 0
  };
}

async function describe(repo) {
  const override = (config.overrides || {})[repo.name] || {};
  const topics = [...(repo.topics || [])];
  const inSeries = config.seriesPrefix && repo.name.toLowerCase().startsWith(config.seriesPrefix.toLowerCase());
  if (inSeries && !topics.includes("nightfall")) topics.push("nightfall");

  const project = {
    name: repo.name,
    title: override.title || titleFrom(repo.name),
    description: override.description || repo.description || "",
    topics,
    url: repo.html_url,
    updated: repo.pushed_at,
    release: await findRelease(repo),
    screenshots: await findScreenshots(repo)
  };
  if (override.accent) project.accent = override.accent;
  return project;
}

// Projects named in "order" come first, in that order. The rest follow alphabetically.
function sortProjects(projects) {
  const order = (config.order || []).map(name => name.toLowerCase());
  const rank = project => {
    const index = order.indexOf(project.name.toLowerCase());
    return index === -1 ? order.length : index;
  };
  return projects.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

const repos = (await listRepos()).filter(isListed);
const projects = sortProjects(await Promise.all(repos.map(describe)));

await writeFile(
  "projects.json",
  JSON.stringify({ generated: new Date().toISOString(), owner: OWNER, projects }, null, 2) + "\n"
);

console.log("Wrote projects.json with " + projects.length + " projects:");
for (const project of projects) {
  console.log("  " + project.name + " (" + project.screenshots.length + " screenshots" +
    (project.release ? ", " + project.release.tag : "") + ")");
}
