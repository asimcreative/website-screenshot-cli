/**
 * Device presets. Each preset is a Playwright browser context option set
 * (viewport, deviceScaleFactor, isMobile, hasTouch, userAgent) plus a label.
 *
 * Sizes are CSS pixels, taken from the devices' real screen sizes.
 */

const IOS_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPAD_UA =
  'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const ANDROID_UA =
  'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const GALAXY_UA =
  'Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

export const PRESETS = Object.freeze({
  iphone: {
    label: 'iPhone 15',
    viewport: { width: 393, height: 852 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    userAgent: IOS_UA,
  },
  'iphone-se': {
    label: 'iPhone SE',
    viewport: { width: 375, height: 667 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent: IOS_UA,
  },
  'iphone-pro-max': {
    label: 'iPhone 15 Pro Max',
    viewport: { width: 430, height: 932 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    userAgent: IOS_UA,
  },
  pixel: {
    label: 'Pixel 8',
    viewport: { width: 412, height: 915 },
    deviceScaleFactor: 2.625,
    isMobile: true,
    hasTouch: true,
    userAgent: ANDROID_UA,
  },
  galaxy: {
    label: 'Galaxy S24',
    viewport: { width: 360, height: 780 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    userAgent: GALAXY_UA,
  },
  ipad: {
    label: 'iPad Air',
    viewport: { width: 820, height: 1180 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent: IPAD_UA,
  },
  'ipad-landscape': {
    label: 'iPad Air landscape',
    viewport: { width: 1180, height: 820 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent: IPAD_UA,
  },
  laptop: {
    label: 'Laptop 1366x768',
    viewport: { width: 1366, height: 768 },
    deviceScaleFactor: 1,
    isMobile: false,
    hasTouch: false,
  },
  desktop: {
    label: 'Desktop 1440x900',
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    isMobile: false,
    hasTouch: false,
  },
  'desktop-hd': {
    label: 'Desktop 1920x1080',
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
    isMobile: false,
    hasTouch: false,
  },
});

/** Short names people tend to type, mapped to a preset. */
const ALIASES = {
  mobile: 'iphone',
  phone: 'iphone',
  ios: 'iphone',
  'iphone-15': 'iphone',
  android: 'pixel',
  'pixel-8': 'pixel',
  tablet: 'ipad',
  'ipad-air': 'ipad',
  pc: 'desktop',
  '1080p': 'desktop-hd',
  fhd: 'desktop-hd',
};

const SIZE_RE = /^(\d{2,5})x(\d{2,5})(?:@(\d+(?:\.\d+)?)x?)?$/i;

/**
 * Turn a device name into context options.
 *
 * Accepts a preset name (`iphone`), an alias (`mobile`), a custom size
 * (`1280x720` or `1280x720@2x`), or any device name from Playwright's own
 * registry (`"Galaxy S9+"`) when `playwrightDevices` is passed in.
 *
 * @param {string} name
 * @param {{ playwrightDevices?: Record<string, object> }} [options]
 * @returns {{ name: string, label: string, viewport: {width:number,height:number},
 *   deviceScaleFactor: number, isMobile: boolean, hasTouch: boolean, userAgent?: string }}
 */
export function resolveDevice(name, { playwrightDevices } = {}) {
  const raw = String(name ?? '').trim();
  if (!raw) throw new Error('Device name is empty');
  const key = raw.toLowerCase();
  const presetKey = PRESETS[key] ? key : ALIASES[key];

  if (presetKey) {
    const p = PRESETS[presetKey];
    return { name: presetKey, ...structuredClone(p) };
  }

  const size = SIZE_RE.exec(raw);
  if (size) {
    const width = Number(size[1]);
    const height = Number(size[2]);
    const scale = size[3] ? Number(size[3]) : 1;
    if (width < 100 || height < 100 || width > 10000 || height > 10000) {
      throw new Error(`Viewport ${raw} is out of range (100 to 10000 pixels per side)`);
    }
    if (scale <= 0 || scale > 4) throw new Error(`Scale in ${raw} must be between 0 and 4`);
    return {
      name: `${width}x${height}${scale !== 1 ? `@${scale}x` : ''}`,
      label: `Custom ${width}x${height}`,
      viewport: { width, height },
      deviceScaleFactor: scale,
      isMobile: false,
      hasTouch: false,
    };
  }

  if (playwrightDevices) {
    const match = Object.keys(playwrightDevices).find((d) => d.toLowerCase() === key);
    if (match) {
      const d = playwrightDevices[match];
      return {
        name: slugifyDevice(match),
        label: match,
        viewport: { ...d.viewport },
        deviceScaleFactor: d.deviceScaleFactor ?? 1,
        isMobile: Boolean(d.isMobile),
        hasTouch: Boolean(d.hasTouch),
        userAgent: d.userAgent,
      };
    }
  }

  throw new Error(
    `Unknown device "${raw}". Use one of: ${Object.keys(PRESETS).join(', ')}, a size like 1280x720, or a Playwright device name.`
  );
}

/** Parse a comma separated device list, keeping order and dropping duplicates. */
export function resolveDevices(list, options) {
  const names = (Array.isArray(list) ? list : [list])
    .flatMap((v) => String(v).split(','))
    .map((v) => v.trim())
    .filter(Boolean);
  if (names.length === 0) names.push('desktop');
  const seen = new Set();
  const out = [];
  for (const n of names) {
    const d = resolveDevice(n, options);
    if (seen.has(d.name)) continue;
    seen.add(d.name);
    out.push(d);
  }
  return out;
}

export function slugifyDevice(name) {
  return String(name)
    .toLowerCase()
    .replace(/\+/g, '-plus')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Context options for Playwright, adjusted for the browser engine. */
export function contextOptionsFor(device, browserName = 'chromium') {
  const opts = {
    viewport: { ...device.viewport },
    deviceScaleFactor: device.deviceScaleFactor,
    hasTouch: device.hasTouch,
  };
  // Firefox does not support isMobile; passing it throws.
  if (browserName !== 'firefox') opts.isMobile = device.isMobile;
  if (device.userAgent) opts.userAgent = device.userAgent;
  return opts;
}

export function listPresets() {
  return Object.entries(PRESETS).map(([name, p]) => ({
    name,
    label: p.label,
    width: p.viewport.width,
    height: p.viewport.height,
    scale: p.deviceScaleFactor,
    mobile: p.isMobile,
  }));
}
