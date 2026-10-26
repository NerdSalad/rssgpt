// Analytics events. Sent to Google Analytics (gtag) or a tag manager's
// dataLayer when either is on the page, and dropped otherwise.
export function track(name, params = {}) {
  try {
    if (typeof window.gtag === 'function') window.gtag('event', name, params)
    else if (Array.isArray(window.dataLayer)) window.dataLayer.push({ event: name, ...params })
  } catch {
    // Analytics never breaks the page.
  }
}
