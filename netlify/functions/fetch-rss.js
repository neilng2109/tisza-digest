const { proxy } = require('../lib/allowed-fetch');

const consentCookies = [
  'ckns_policy=111',
  'ckns_explicit=1',
  'OptanonAlertBoxClosed=true',
  'cookieconsent_status=allow',
  'euconsent-v2=1',
].join('; ');

exports.handler = (event) => proxy(event, {
  timeoutMs: 12000,
  headers: {
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'en-GB,en;q=0.9,hu;q=0.8',
    'Accept-Encoding': 'gzip, deflate, br',
    'Cache-Control': 'no-cache',
    'Pragma': 'no-cache',
    'Cookie': consentCookies,
  },
});
