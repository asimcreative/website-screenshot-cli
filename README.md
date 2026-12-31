# website-screenshot-cli: take website screenshots from the command line

website-screenshot-cli is a free, open-source command-line tool for developers, designers and agencies that takes website screenshots of one URL or hundreds: full page or viewport, on iPhone, Pixel, iPad and desktop sizes, in light and dark mode, with cookie banners hidden, as PNG, JPEG or PDF. It is built by [Muhammad Asim Saleem](https://www.asimsaleem.dev) on [Playwright](https://playwright.dev), so pages render in a real Chromium, Firefox or WebKit browser.

```bash
npx @asimcreative/website-screenshot-cli https://example.com --channel chrome
```

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
![Node.js 20+](https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white)
![Playwright](https://img.shields.io/badge/built%20on-Playwright-2EAD33?logo=playwright&logoColor=white)
[![CI](https://github.com/asimcreative/website-screenshot-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/asimcreative/website-screenshot-cli/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@asimcreative/website-screenshot-cli.svg)](https://www.npmjs.com/package/@asimcreative/website-screenshot-cli)

## Sample output

A real run on Windows (hence the backslashes) against a static site served on localhost: a list of three URLs, one of which does not exist, each captured full page on an iPhone and a desktop with the installed Google Chrome:

```text
$ cat urls.txt
http://localhost:8981/ home
http://localhost:8981/pages/terminal/ terminal
http://localhost:8981/pages/does-not-exist/ missing

$ website-screenshot --file urls.txt -d iphone,desktop --full-page --hide-cookie-banners --channel chrome
[1/6] OK    iphone light  http://localhost:8981/pages/terminal/ -> screenshots\terminal-iphone.png (407 KB) in 5.1s
[2/6] OK    desktop light  http://localhost:8981/pages/terminal/ -> screenshots\terminal-desktop.png (287 KB) in 2.6s
[3/6] OK    desktop light  http://localhost:8981/ -> screenshots\home-desktop.png (985 KB) in 8.7s
[4/6] OK    desktop light  http://localhost:8981/pages/does-not-exist/ -> screenshots\missing-desktop.png (6 KB) in 927ms  [HTTP 404]
[5/6] OK    iphone light  http://localhost:8981/pages/does-not-exist/ -> screenshots\missing-iphone.png (70 KB) in 4.3s  [HTTP 404]
[6/6] OK    iphone light  http://localhost:8981/ -> screenshots\home-iphone.png (3.0 MB) in 12.1s
6 files saved (4.7 MB) from 6 captures in 18.4s
```

Captures run in parallel, so they finish in any order. The missing page is still saved, and the `[HTTP 404]` note shows the server's status.

## Why

Screenshots of a whole site are needed more often than you would think: a client handover, a portfolio, a before and after of a redesign, a quick check that the staging deploy looks right on a phone, or proof of what a page looked like on a given day. Doing it by hand in DevTools is slow and inconsistent. This tool does it in one command, the same way every time.

## Features

- **One or many URLs**: pass them as arguments or read them from a list file (one per line, optional name, `#` comments, CSV works too).
- **Device presets**: `iphone`, `iphone-se`, `iphone-pro-max`, `pixel`, `galaxy`, `ipad`, `ipad-landscape`, `laptop`, `desktop`, `desktop-hd`, with real viewport sizes, pixel ratios, touch and mobile user agents. Custom sizes (`1280x720@2x`) and every Playwright device name (`"Galaxy S9+"`) work too.
- **Full page** or viewport screenshots, or a single element (`--element`).
- **Dark mode**: emulates `prefers-color-scheme: dark`, or `--theme both` for one capture per theme.
- **Hide clutter**: `--hide-cookie-banners` hides OneTrust, Cookiebot, CookieYes, Complianz, Cookie Notice, Osano, Quantcast, Didomi, Usercentrics, iubenda and more. `--hide` / `--remove` take your own selectors (chat widgets, popups), `--click` presses an *Accept* button.
- **Wait for the page**: `--delay`, `--wait-until networkidle`, `--wait-for <selector>`, and `--scroll` to trigger lazy loaded images.
- **PNG, JPEG (with quality) and PDF** output, several at once from one page load. PDFs keep backgrounds and can use screen or print styles.
- **Concurrency and retries**: captures run in parallel in one browser, each in its own isolated context. One broken URL does not stop the rest.
- **Readable file names** from the URL (`example.com_blog_post-1-iphone.png`) or your own template with `{name}`, `{host}`, `{path}`, `{device}`, `{theme}`, `{index}` and `{date}`.
- **Scriptable**: `--json` output and exit codes (`0` all saved, `1` some failed, `2` usage or browser error). Also usable as a Node.js library.

---

## Contents

- [Install](#install)
- [Usage](#usage)
- [Devices](#devices)
- [URL list file](#url-list-file)
- [File names](#file-names)
- [Options](#options)
- [Recipes](#recipes)
- [Using it as a library](#using-it-as-a-library)
- [FAQ](#faq)
- [Development](#development)
- [License](#license)

---

## Install

Node.js 20 or newer.

Run it once without installing, using the Google Chrome you already have:

```bash
npx @asimcreative/website-screenshot-cli https://example.com --channel chrome
```

Or install the `website-screenshot` command globally:

```bash
npm install -g @asimcreative/website-screenshot-cli
website-screenshot https://example.com --channel chrome
```

From a clone:

```bash
git clone https://github.com/asimcreative/website-screenshot-cli.git
cd website-screenshot-cli
npm install
npx playwright install chromium   # downloads the browser once (about 150 MB)
npm link                          # optional: makes "website-screenshot" available everywhere
```

Already have Google Chrome or Microsoft Edge? Skip the download and add `--channel chrome` (or `--channel msedge`) to every command.

On a Linux server, install the system libraries the browser needs with `npx playwright install --with-deps chromium`.

## Usage

```bash
# Desktop screenshot of the visible part of the page
website-screenshot https://example.com

# Whole page on an iPhone and a desktop, in dark mode
website-screenshot https://example.com -d iphone,desktop --full-page --dark

# Every URL in a file, 5 at a time, without cookie banners
website-screenshot --file urls.txt --concurrency 5 --hide-cookie-banners

# PNG and PDF of the same page
website-screenshot https://example.com/invoice/1042 --pdf --full-page

# Light and dark versions side by side
website-screenshot https://example.com --theme both -d iphone

# Only the pricing section, at 2x
website-screenshot https://example.com --element "#pricing" -d 1440x900@2x
```

Screenshots go to `./screenshots` unless you pass `-o <folder>`.

## Devices

```text
$ website-screenshot --list-devices
NAME            DEVICE              VIEWPORT   SCALE    TYPE
iphone          iPhone 15           393x852    @3x      mobile
iphone-se       iPhone SE           375x667    @2x      mobile
iphone-pro-max  iPhone 15 Pro Max   430x932    @3x      mobile
pixel           Pixel 8             412x915    @2.625x  mobile
galaxy          Galaxy S24          360x780    @3x      mobile
ipad            iPad Air            820x1180   @2x      mobile
ipad-landscape  iPad Air landscape  1180x820   @2x      mobile
laptop          Laptop 1366x768     1366x768   @1x      desktop
desktop         Desktop 1440x900    1440x900   @1x      desktop
desktop-hd      Desktop 1920x1080   1920x1080  @1x      desktop
```

Short aliases: `mobile`, `phone`, `ios` (iphone), `android` (pixel), `tablet` (ipad), `pc` (desktop), `fhd` / `1080p` (desktop-hd).

Any other size: `-d 1280x720`, or `-d 1280x720@2x` for a retina capture. Playwright's own device list works too: `-d "Galaxy S9+"`, `-d "iPad Pro 11 landscape"`.

Mobile presets set the mobile user agent, touch support and the `isMobile` flag, so sites that serve a different mobile layout (or redirect to `m.` subdomains) behave as they do on a real phone.

## URL list file

```text
# urls.txt
https://example.com                 home
https://example.com/pricing         pricing
https://example.com/contact         contact   # form page
example.org
localhost:8000/dashboard            local-dashboard
```

- One URL per line, an optional name after it (used for `{name}`).
- Blank lines and `#` comments are ignored. A `#` inside a URL is kept.
- `https://` is added when the scheme is missing; `localhost` and `127.x` get `http://`.
- A CSV export with `url,name` columns (header optional) works as is. Put a URL or name that contains a comma in double quotes, as spreadsheets do: `"https://example.com/maps/@24.86,67.01",map`.
- Every bad line is reported at once, before any browser is started.

See [`urls.example.txt`](urls.example.txt).

## File names

The default template is `{name}-{device}`. `{name}` is the name from the list file, or a slug of the URL:

| URL | Device | File |
| --- | --- | --- |
| `https://www.example.com/` | desktop | `example.com-desktop.png` |
| `https://example.com/blog/post-1.html?page=2` | iphone | `example.com_blog_post-1_page-2-iphone.png` |
| `http://localhost:3000/about` | pixel | `localhost-3000_about-pixel.png` |

Change it with `--name`. A `/` in the template creates sub folders:

```bash
website-screenshot -f urls.txt -d iphone,desktop --name "{date}/{device}/{index}-{name}"
# screenshots/2026-12-16/iphone/01-home.png
```

| Placeholder | Value |
| --- | --- |
| `{name}` | List name, or the URL slug |
| `{host}` | Host without `www.` (port added as `-3000`) |
| `{path}` | Path and query as a slug, `home` for `/` |
| `{device}` | Device name |
| `{theme}` | `light` or `dark` (added automatically with `--theme both`) |
| `{index}` | Position in the URL list, zero padded |
| `{date}` | Today as `YYYY-MM-DD` |

Names are made safe for Windows, macOS and Linux, cannot escape the output folder, and get `-2`, `-3` when two captures would clash.

## Options

| Option | Default | Description |
| --- | --- | --- |
| `-f, --file <path>` | | URL list file |
| `-d, --device <list>` | `desktop` | Device presets, sizes or Playwright device names; repeat or comma separate |
| `-F, --full-page` | off | Capture the whole scrollable page |
| `--dark` | off | Emulate `prefers-color-scheme: dark` |
| `--theme <t>` | `light` | `light`, `dark` or `both` |
| `--delay <time>` | `0` | Extra wait after load: `1500`, `1500ms`, `2s` |
| `--wait-until <event>` | `load` | `load`, `domcontentloaded`, `networkidle`, `commit` |
| `--wait-for <selector>` | | Wait until an element is visible |
| `--hide <selectors>` | | Hide elements, keeping their space (`visibility: hidden`) |
| `--hide-cookie-banners` | off | Hide common consent banners |
| `--remove <selectors>` | | Remove elements from the layout (`display: none`) |
| `--click <selector>` | | Click before capturing; repeatable; missing targets are a warning |
| `--css <css>` | | Inject extra CSS |
| `--scroll` | off | Scroll to the bottom first so lazy content loads |
| `--disable-animations` | off | Stop animations and transitions, emulate reduced motion |
| `--element <selector>` | | Capture one element |
| `-o, --out <dir>` | `screenshots` | Output folder |
| `-n, --name <template>` | `{name}-{device}` | File name template |
| `--format <list>` | `png` | `png`, `jpeg`, `pdf` |
| `--pdf` | off | Also save a PDF |
| `--quality <0-100>` | | JPEG quality |
| `--omit-background` | off | Transparent PNG background |
| `--pdf-paper <size>` | `A4` | `A0`-`A6`, `Letter`, `Legal`, `Tabloid`, `Ledger` |
| `--pdf-landscape` | off | Landscape PDF |
| `--pdf-media <type>` | `screen` | `screen` looks like the site, `print` uses print styles |
| `-c, --concurrency <n>` | `3` | Captures at the same time (1-32) |
| `-t, --timeout <time>` | `30s` | Navigation and wait timeout |
| `--retries <n>` | `1` | Retries per failed capture |
| `-b, --browser <name>` | `chromium` | `chromium`, `firefox`, `webkit` |
| `--channel <name>` | | Installed browser: `chrome`, `msedge`, `chrome-beta`, ... |
| `--user-agent <ua>` | | Override the user agent |
| `-H, --header <h>` | | Extra request header, `"Name: value"`; repeatable. Sent only to the site being captured (its origin, plus `http` to `https` and `www` variants), never to third-party hosts the page loads from |
| `--ignore-https-errors` | off | Accept self-signed or expired certificates |
| `--json` | off | Print the results as JSON |
| `-q, --quiet` | off | Only print failures |
| `--list-devices` | | Show device presets |

Exit codes: `0` every capture saved, `1` at least one capture failed, `2` usage error, unreadable list file or no browser.

Pages that answer with an HTTP error (404, 500) are still captured, since that is often what you want to see. The status is shown as a warning and is in the JSON output.

## Recipes

**Client handover or portfolio shots**

```bash
website-screenshot -f urls.txt -d iphone,ipad,desktop-hd -F --hide-cookie-banners \
  --scroll --disable-animations --name "{device}/{index}-{name}"
```

**Check a staging deploy on phones before going live** (basic auth and a self-signed certificate):

```bash
website-screenshot https://staging.example.com -d iphone-se,galaxy,pixel -F \
  -H "Authorization: Basic dXNlcjpwYXNz" --ignore-https-errors
```

**Local Laravel, WordPress or Vite site**

```bash
website-screenshot localhost:8000 localhost:8000/login -d iphone,desktop --theme both
```

**Archive a page as PDF every day** (cron):

```cron
0 6 * * * cd /srv/archive && website-screenshot https://example.com/rates -F --pdf --name "{date}-{name}" -q
```

**Sites with a chat bubble or a popup**

```bash
website-screenshot https://example.com --remove "#tawk-bubble, .intercom-lightweight-app" \
  --click "button[aria-label='Close']" --delay 2s
```

## Using it as a library

```js
import { takeScreenshots } from '@asimcreative/website-screenshot-cli';

const run = await takeScreenshots({
  urls: ['https://example.com'],
  devices: ['iphone', 'desktop'],
  outDir: 'shots',
  fullPage: true,
  theme: 'dark',
  formats: ['png', 'pdf'],
  hideCookieBanners: true,
  concurrency: 2,
  timeout: 30000,
  waitUntil: 'load',
  retries: 1,
});

for (const r of run.results) {
  console.log(r.ok ? r.files.map((f) => f.path) : r.error);
}
```

The same options as the CLI are accepted (see `parseCli` in `src/args.js` for the full shape). `onStart`, `onDone` and `onRetry` hooks can be passed as the second argument.

## FAQ

### Is website-screenshot-cli free?

Yes. It is open source under the MIT licence. It runs on your own computer or server with Playwright, so there is no screenshot API, account or per-capture cost.

### Which browsers can it use?

Chromium by default, or Firefox and WebKit with `--browser`. Use `--channel chrome` or `--channel msedge` to run the Google Chrome or Microsoft Edge you already have instead of downloading a browser.

### What if it says the browser is not downloaded?

Run `npx playwright install chromium`, or use the Chrome or Edge you already have with `--channel chrome` / `--channel msedge`.

### Why are images missing further down the page?

Many sites load images only when they scroll into view. Add `--scroll`, and `--wait-until networkidle` or `--delay 2s` if the site is slow.

### What if a cookie banner is still visible?

`--hide-cookie-banners` knows the big consent platforms and common class names. For anything else, find the banner's selector in DevTools and pass it to `--remove`, or click its button with `--click "#accept-cookies"`.

### Why does a full page screenshot of a mobile preset look so tall?

Mobile presets use the device pixel ratio (3x for iPhone), so a 393 px wide page becomes a 1179 px wide image. Use a custom size like `-d 393x852` for 1x.

### Can I capture pages behind a login?

For token or basic auth use `--header`. For session logins, use the library and pass your own logged in Playwright context, or capture a staging URL with auth disabled.

### Does PDF work in Firefox or WebKit?

No. Playwright can only print PDFs with Chromium, so `--pdf` requires `--browser chromium` (the default).

### How much memory does concurrency use?

All captures share one browser process; each one opens an isolated context. A concurrency of 3-5 is fine on a laptop; full page captures of long pages at 3x are the heaviest.

## Development

```bash
npm install
npx playwright install chromium
npm test
```

`npm test` runs Node's built-in test runner. Unit tests cover argument parsing, devices, URL lists, file names, job planning and output. End to end tests start a local HTTP server with a fixture page and check real screenshots pixel by pixel: device size and scale, full page height, dark mode, hidden and clicked banners, element capture, JPEG and PDF output, URL lists, HTTP errors and unreachable hosts. If no browser is installed the end to end tests are skipped, not failed. Set `SCREENSHOT_TEST_CHANNEL=chrome` to run them with an installed Chrome. CI runs the whole suite, end to end tests included, in Chromium on Node.js 20, 22 and 24, and fails if any test is skipped.

## License

[MIT](LICENSE) © 2026 Muhammad Asim Saleem

Built by [Asim Saleem](https://www.asimsaleem.dev).
