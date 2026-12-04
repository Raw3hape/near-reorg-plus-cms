import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { REMOVED_POSTS } from '@/cms/lib/posts/removed'

// /admin and /api/admin need a session cookie (validated for real in the handlers via
// src/cms/lib/auth.ts; this is only a cheap early exit) and are never cached, framed or indexed.
// Of the site, only /blog/<slug> reaches this file (see `matcher`): the posts removed in the rebuild answer 410 Gone there.
export const config = {
  matcher: ['/admin', '/admin/:path*', '/api/admin/:path*', '/blog/:slug'],
}

const NO_STORE = 'private, no-store'
const SESSION_COOKIES = ['__Host-near_cms', 'near_cms']

// Admin routes reachable without a session.
const PUBLIC_ADMIN = [/^\/admin\/login$/, /^\/admin\/forgot-password$/, /^\/admin\/reset-password\/[^/]+$/, /^\/admin\/accept-invite\/[^/]+$/, /^\/admin\/verify-email\/[^/]+$/]
const PUBLIC_ADMIN_API = /^\/api\/admin\/auth\//
const API_TOKEN = /^Bearer ncms_[A-Za-z0-9_-]{43}$/

function adminHeaders(response: NextResponse, pathname = '') {
  response.headers.set('Cache-Control', NO_STORE)
  response.headers.set('X-Robots-Tag', 'noindex, nofollow')
  // The Claude consent screen must never be framed, not even by the CMS itself (clickjacking).
  const consent = pathname.startsWith('/admin/oauth/')
  response.headers.set('X-Frame-Options', consent ? 'DENY' : 'SAMEORIGIN')
  if (consent) response.headers.set('Content-Security-Policy', "frame-ancestors 'none'")
  response.headers.set('Referrer-Policy', 'same-origin')
  return response
}

// A removed post (src/cms/lib/posts/removed.ts) answers 410 Gone, so search engines drop it for good. A rewrite to the site's 404
// page would answer 404 whatever status is set here (the rewritten page's status wins), so the proxy answers with a small page of
// its own. Everything else under /blog passes untouched.
const GONE_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>This post was removed · NEAR</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:16px/1.5 system-ui,sans-serif;background:#f2f1ea;color:#111}main{max-width:32rem;padding:2rem}h1{font-size:2rem;line-height:1.1;margin:0 0 1rem;font-weight:500}a{color:inherit}</style></head><body><main><h1>This post was removed</h1><p>It is no longer on near.org. The latest news and stories are on <a href="/blog">the blog</a>, or start from <a href="/">the homepage</a>.</p></main></body></html>`

function blogPost(slug: string) {
  if (!REMOVED_POSTS.has(slug)) return NextResponse.next()
  return new NextResponse(GONE_HTML, {
    status: 410,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=3600', 'X-Robots-Tag': 'noindex' },
  })
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  if (pathname.startsWith('/blog/')) return blogPost(pathname.slice('/blog/'.length))
  const hasSession = SESSION_COOKIES.some((name) => request.cookies.has(name))
  const isApi = pathname.startsWith('/api/admin')
  const isPublic = isApi ? PUBLIC_ADMIN_API.test(pathname) : PUBLIC_ADMIN.some((re) => re.test(pathname))
  // API tokens (Claude MCP) only reach the admin API, never admin pages; the handler decides
  // whether it accepts them (route(…, { token: true })).
  const hasToken = isApi && !isPublic && API_TOKEN.test(request.headers.get('authorization') ?? '')

  if (!hasSession && !hasToken && !isPublic) {
    if (isApi) return adminHeaders(NextResponse.json({ error: 'Not signed in' }, { status: 401 }))
    const login = new URL('/admin/login', request.url)
    if (pathname !== '/admin') login.searchParams.set('next', pathname + search)
    return adminHeaders(NextResponse.redirect(login), pathname)
  }
  return adminHeaders(NextResponse.next(), pathname)
}
