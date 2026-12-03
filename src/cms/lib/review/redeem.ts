import 'server-only'
import { hashIp } from '@/cms/lib/crypto'
import { clientIp } from '@/cms/lib/http'
import { rateLimit } from '@/cms/lib/rate-limit'
import { REVIEW_COOKIE, REVIEW_UI_COOKIE } from './config'
import { cookieSeconds, findActiveLink, touchLink } from './links'

// /r/<code>: opening a review link. A valid code sets two cookies and sends the reviewer on to the site:
// - near_review: the code, httpOnly — what /api/review checks, every request, against the link (so revoking it works at once);
// - near_review_ui=1, readable — only tells the site's pages to load the widget.
// Both last as long as the link has left (at most config.ts REVIEW_COOKIE_MAX_DAYS). SameSite=Lax, so a link opened from
// Slack or an email still works. An unknown, expired or revoked code gets a plain page, never a redirect.

const SECURE = process.env.NODE_ENV === 'production'
const OPEN_PER_IP = 30
const OPEN_WINDOW_SECONDS = 600

const HEADERS = {
  'cache-control': 'private, no-store',
  'x-robots-tag': 'noindex, nofollow',
  'referrer-policy': 'no-referrer',
}

/**
 * Where to go after the link: a path on this site from ?to=, else the home page. Control characters, spaces and backslashes are
 * refused outright (browsers drop tabs and newlines, so "/\t/evil.com" would become "//evil.com"), and the result must stay on
 * this origin.
 */
export function safeDestination(to: string | null) {
  if (!to || !to.startsWith('/') || /[\u0000- \\\u007f]/.test(to)) return '/'
  try {
    const url = new URL(to, 'http://x')
    // dot segments are resolved here: "/.//evil.com" becomes "//evil.com", which a browser reads as another host
    if (url.origin !== 'http://x' || url.pathname.startsWith('//')) return '/'
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return '/'
  }
}

function page(title: string, message: string, status: number) {
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · NEAR</title></head><body style="font-family:system-ui,sans-serif;max-width:32rem;margin:4rem auto;padding:0 1rem;color:#262626"><h1 style="font-size:1.25rem;font-weight:600">${title}</h1><p>${message}</p><p><a href="/">Go to near.org</a></p></body></html>`,
    { status, headers: { ...HEADERS, 'content-type': 'text/html; charset=utf-8', 'x-frame-options': 'DENY', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'" } },
  )
}

function cookie(name: string, value: string, maxAge: number, httpOnly: boolean) {
  return `${name}=${value}; Path=/; Max-Age=${maxAge}; SameSite=Lax${httpOnly ? '; HttpOnly' : ''}${SECURE ? '; Secure' : ''}`
}

function redirect(to: string, cookies: string[]) {
  const headers = new Headers({ ...HEADERS, location: to })
  for (const c of cookies) headers.append('set-cookie', c)
  return new Response(null, { status: 303, headers })
}

export async function openReviewLink(req: Request, code: string) {
  if (!(await rateLimit(`review:open:ip:${hashIp(clientIp(req)) ?? 'unknown'}`, OPEN_PER_IP, OPEN_WINDOW_SECONDS)).ok) {
    return page('Too many attempts', 'Wait a few minutes and open the link again.', 429)
  }
  const link = await findActiveLink(code)
  if (!link) return page('This review link does not work', 'It may have expired or been turned off. Ask whoever sent it for a new one.', 404)
  await touchLink(link)
  const seconds = cookieSeconds(link)
  return redirect(safeDestination(new URL(req.url).searchParams.get('to')), [
    cookie(REVIEW_COOKIE, code, seconds, true),
    cookie(REVIEW_UI_COOKIE, '1', seconds, false),
  ])
}

/** /r/off: leave review mode in this browser. */
export function leaveReview() {
  return redirect('/', [cookie(REVIEW_COOKIE, '', 0, true), cookie(REVIEW_UI_COOKIE, '', 0, false)])
}

/** The widget for a CMS user: their session authorizes them on /api/review; this cookie only shows the widget. */
export function staffUiCookie(hours: number) {
  return cookie(REVIEW_UI_COOKIE, '1', hours * 60 * 60, false)
}
