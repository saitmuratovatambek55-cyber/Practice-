# IELTS 42 — Study Tracker

A dependency-free, static IELTS preparation planner for the 42-day schedule. Open `index.html` locally, or host it with GitHub Pages.

## Features

- Six weekly views with all 42 study days and checkable activities.
- Per-day notes for scores, errors and reflections.
- Automatic save and resume using this browser's `localStorage`; refreshing or leaving the site will not clear progress.
- Export/import a JSON backup to move progress between browsers or devices.
- Mobile-friendly layout and no external services, frameworks, analytics or account required.

## Publish with GitHub Pages

A GitHub Actions workflow is included at `.github/workflows/deploy-pages.yml`. It deploys this static site when changes are pushed to the `main` branch, or when the workflow is started manually.

In the GitHub repository, open **Settings → Pages**, set the build and deployment source to **GitHub Actions**, and save. After the workflow completes, GitHub Pages will show the published site URL in that settings page and in the workflow deployment.

## About saved progress

Progress is saved on the device and browser where you use the site. GitHub Pages only hosts static files; it does not provide per-user cloud storage. Use **Export backup** and **Import** to transfer or safeguard your progress. Clearing browser site data will erase its local copy, so keep a backup if you want an extra safeguard.
