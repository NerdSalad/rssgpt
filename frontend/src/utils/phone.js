// A 10-digit Indian number is shown with +91; anything else (an admin's login id, say) as it is.
export const showPhone = (p) => (/^\d{10}$/.test(p || '') ? `+91 ${p}` : p || '')
