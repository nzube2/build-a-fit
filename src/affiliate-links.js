// Opt-in local QA: no fetching, previews, redirects, or link validation requests.
// Normal shopping links work normally when this query parameter is absent.
function affiliateLinkTestEnabled() {
  return new URLSearchParams(location.search).get('affiliate_test') === '1';
}
function inspectAffiliateTestLink(event) {
  const link = event.target.closest?.('a[data-affiliate-link]');
  if (!link || !affiliateLinkTestEnabled()) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  window.alert(`Affiliate link test — no shopping page was opened.\n\nProduct ID: ${link.dataset.productId}\n\nSaved link: ${link.dataset.affiliateUrl}`);
}
document.addEventListener('click', inspectAffiliateTestLink, true);
document.addEventListener('auxclick', inspectAffiliateTestLink, true);
