const origin = new URL(process.env.SITE_URL || 'https://www.intentdesk.tech')
export const site = new URL(origin.hostname === 'intentdesk.tech' ? 'https://www.intentdesk.tech' : origin.origin)
