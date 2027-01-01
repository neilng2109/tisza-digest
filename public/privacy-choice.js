// Google Analytics, loaded only if the visitor accepts. Used by the homepage and the briefing pages.
(function() {
  const GA_ID = 'G-KGFG6E1JPP';
  const CONSENT_KEY = 'tisza_analytics_consent';
  let analyticsLoaded = false;

  function getConsent() {
    try { return localStorage.getItem(CONSENT_KEY); } catch(e) { return null; }
  }

  function enableAnalytics() {
    window['ga-disable-' + GA_ID] = false;
    if (analyticsLoaded) return;
    analyticsLoaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function() { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', GA_ID);
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(s);
  }

  function disableAnalytics() {
    window['ga-disable-' + GA_ID] = true;
    // Google sets its cookies on the top-level domain, so clear both variants
    const domains = ['', '; domain=.' + location.hostname.replace(/^www\./, '')];
    document.cookie.split('; ').map(c => c.split('=')[0])
      .filter(name => name === '_ga' || name.startsWith('_ga_'))
      .forEach(name => domains.forEach(d => {
        document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + d;
      }));
  }

  const banner = document.createElement('section');
  banner.className = 'consent-banner';
  banner.ariaLabel = 'Analytics consent';
  banner.innerHTML = `
    <p>May we use Google Analytics to see how the site is used? It sets cookies and sends usage data to Google. The site works the same either way. <a href="/privacy.html">Privacy</a></p>
    <div class="consent-actions">
      <button type="button" id="consentDecline">Decline</button>
      <button type="button" id="consentAccept">Accept</button>
    </div>`;
  document.body.appendChild(banner);

  // Works on its own, because some browser extensions hide consent banners
  const toggle = document.getElementById('analyticsToggle');

  // Without a "yes", also clears cookies left from an earlier choice
  function apply() {
    const consent = getConsent();
    if (consent === 'yes') enableAnalytics(); else disableAnalytics();
    banner.hidden = Boolean(consent);
    toggle.hidden = false;
    toggle.textContent = consent === 'yes'
      ? 'Google Analytics cookies are on · turn off'
      : 'Google Analytics cookies are off · turn on';
  }

  function choose(value) {
    try { localStorage.setItem(CONSENT_KEY, value); } catch(e) {}
    apply();
    banner.hidden = true;
  }

  document.getElementById('consentAccept').addEventListener('click', () => choose('yes'));
  document.getElementById('consentDecline').addEventListener('click', () => choose('no'));
  toggle.addEventListener('click', () => choose(getConsent() === 'yes' ? 'no' : 'yes'));
  apply();
})();
