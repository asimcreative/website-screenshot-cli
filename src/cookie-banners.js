/**
 * Selectors for common cookie consent and GDPR banners. Used by
 * --hide-cookie-banners. Each entry targets the outer container of a widely
 * used consent platform or plugin, so the page underneath is left alone.
 */
export const COOKIE_BANNER_SELECTORS = [
  // OneTrust
  '#onetrust-consent-sdk',
  '#onetrust-banner-sdk',
  // Cookiebot
  '#CybotCookiebotDialog',
  '#CybotCookiebotDialogBodyUnderlay',
  // CookieYes / Cookie Law Info (WordPress)
  '.cky-consent-container',
  '.cky-overlay',
  '#cookie-law-info-bar',
  '.cli-modal-backdrop',
  // Complianz (WordPress)
  '#cmplz-cookiebanner-container',
  '.cmplz-cookiebanner',
  // Cookie Notice by Hu-manity (WordPress)
  '#cookie-notice',
  // GDPR Cookie Compliance (Moove, WordPress)
  '#moove_gdpr_cookie_info_bar',
  // Borlabs Cookie (WordPress)
  '#BorlabsCookieBox',
  // Osano
  '.osano-cm-window',
  '.osano-cm-dialog',
  // Quantcast Choice
  '#qc-cmp2-container',
  '.qc-cmp2-container',
  // TrustArc
  '#truste-consent-track',
  '#consent_blackbar',
  '.truste_overlay',
  '.truste_box_overlay',
  // Didomi
  '#didomi-host',
  // Usercentrics
  '#usercentrics-root',
  '#usercentrics-cmp-ui',
  // iubenda
  '#iubenda-cs-banner',
  // Termly
  '#termly-code-snippet-support',
  '[data-testid="termly-banner"]',
  // Klaro
  '.klaro .cookie-notice',
  '.klaro .cookie-modal',
  // Sourcepoint
  '[id^="sp_message_container_"]',
  // Shopify customer privacy banner
  '#shopify-pc__banner',
  // Axeptio
  '#axeptio_overlay',
  // Cookie Script
  '#cookiescript_injected',
  '#cookiescript_injected_wrapper',
  // Generic names used by many themes and small scripts
  '#cookie-banner',
  '#cookie-consent',
  '#cookieConsent',
  '#gdpr-cookie-notice',
  '.cookie-banner',
  '.cookie-consent',
  '.cookie-notice',
  '.cc-window',
  '.cc-banner',
  '.cc-revoke',
  '[aria-label="cookieconsent"]',
];

/** CSS that hides every selector. display:none so the space is given back. */
export function cookieBannerCss() {
  return `${COOKIE_BANNER_SELECTORS.join(',\n')} { display: none !important; }\n` +
    // Some platforms lock scrolling while the banner is open.
    'html, body { overflow: visible !important; }\n';
}
