// True inside sandboxed previews (e.g. a Claude artifact) or when opened from disk.
export const SANDBOX = typeof window !== 'undefined' && (window.location.protocol === 'file:' || /claude|anthropic/i.test(window.location.hostname));
// Where the static area files live: site root on the website, next to the page in a preview.
export const assetUrl = (f) => (SANDBOX ? f : `/${f}`);
