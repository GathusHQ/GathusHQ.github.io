# GathusHQ landing page

The source for [gathushq.github.io](https://gathushq.github.io).

The page lists my public projects and keeps itself up to date. Nothing needs editing by hand when a repo gets a new screenshot, topic, or release.

## How it works

1. A GitHub Action runs every hour, whenever this repo changes, and on demand.
2. It runs `scripts/build-projects.mjs`, which asks GitHub for every public repo and collects the description, topics, screenshots, latest release, and download count into `projects.json`.
3. It publishes `index.html` and `projects.json` to GitHub Pages.

`projects.json` is created fresh on every run and isn't stored in the repo.

## What a repo needs to appear

- It's public, and isn't a fork or archived.
- Its **About** description and **topics** are filled in.
- Optional: a `screenshots/` folder at the top level. Every image in it is shown, in filename order.
- Optional: a release with a `.zip` attached, which adds a download button and a download count.

Repos named `nightfall-...` appear in the Nightfall showcase automatically. Everything else goes on the Obsidian shelf.

## Settings

Everything is in `projects.config.json`:

- `exclude`: repos to leave out of the page.
- `order`: projects to list first, in this order.
- `overrides`: a custom `title`, `description`, or `accent` color for a repo.
- `seriesPrefix`: repos starting with this are shown in the Nightfall showcase.

## Refreshing right away

Open the **Actions** tab, choose **Build and deploy site**, then **Run workflow**. The page updates in about a minute.
