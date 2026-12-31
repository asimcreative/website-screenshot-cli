# Changelog

All notable changes to this project are documented in this file. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## 1.0.3 - 2026-12-31

Published from GitHub Actions with npm provenance, so npm shows where and how this version was built.

## 1.0.2 - 2026-12-31

Published to npm as `@asimcreative/website-screenshot-cli`.

### Fixed

- A screenshot just under 1 MB, such as 1,048,575 bytes, was reported as `1024 KB`. It is now `1.0 MB`.

### Security

- Headers given with `--header` (such as `Authorization` for a staging site, or an API token) were sent with every request the page made, including those to third-party hosts such as analytics, font and CDN servers. They now go only to the site being captured: its origin, plus its `www`/non-`www` and `http` to `https` variants. A `User-Agent` given this way is still sent everywhere.

## 1.0.1 - 2026-12-21

### Fixed

- A URL typed without a scheme but with a port, such as `example.com:8080` or `mysite.test:8000/about`, was rejected as an unsupported URL scheme. It now gets `https://` added like any other host name (`localhost` keeps `http://`).
- A URL with a stray `%` or a non UTF-8 escape in its path (`https://example.com/sale-100%`, `/men%FC`) stopped the whole run with "URI malformed" before the first capture. Such parts are now used as typed for the file name.
- A quoted CSV field with a comma was still split at the comma, so `"https://example.com/maps/@24.86,67.01,12z",office` captured `https://example.com/maps/@24.86` under the name `67.01` without an error. Quoted fields in a URL list are now kept whole, including commas, ` #` and doubled quotes.

## 1.0.0 - 2026-12-16

First public release.

### Added

- `website-screenshot` CLI built on Playwright: screenshots of one URL or a whole list.
- Device presets for iPhone 15, iPhone SE, iPhone 15 Pro Max, Pixel 8, Galaxy S24, iPad Air (portrait and landscape), laptop, desktop and full HD desktop, plus custom sizes like `1280x720@2x` and every Playwright device name.
- Full page, viewport and single element captures.
- Dark mode (`--dark`, `--theme both`) through `prefers-color-scheme` emulation.
- `--hide-cookie-banners` for OneTrust, Cookiebot, CookieYes, Complianz, Cookie Notice, Osano, Quantcast, Didomi, Usercentrics, iubenda and more; `--hide`, `--remove`, `--click` and `--css` for anything else.
- `--delay`, `--wait-until`, `--wait-for`, `--scroll` for lazy content and `--disable-animations`.
- PNG, JPEG (with quality) and PDF output, several formats from one page load.
- URL list files with names, comments and CSV support.
- File name templates with `{name}`, `{host}`, `{path}`, `{device}`, `{theme}`, `{index}` and `{date}`, safe on every OS and de-duplicated.
- Concurrency, retries, timeouts, custom headers, user agent, `--ignore-https-errors`, `--channel` for an installed Chrome or Edge.
- `--json` output and exit codes for scripts and cron.
- Node.js library API (`takeScreenshots`).
- Unit tests and end to end tests against a local server that skip when no browser is installed.
