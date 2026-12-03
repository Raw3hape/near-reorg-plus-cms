// Comments: shared names for the review links (/r/<code>), the SitePing endpoint (/api/review) and the dashboard.
// No server imports, so the CMS's client components may read it too.
//
// The site's widget (src/components/review/ReviewWidget.tsx) cannot import this file (the site and the CMS do not import
// each other), so it repeats REVIEW_ENDPOINT, REVIEW_PROJECT and REVIEW_UI_COOKIE: keep them in sync
// (tests/site/review-widget.test.ts compares the two files).

/** The one SitePing project every comment is filed under; the widget and the inbox must name the same one. */
export const REVIEW_PROJECT = 'near-org'

/** SitePing's endpoint: the widget (reviewers) and the inbox (CMS) both talk to it. */
export const REVIEW_ENDPOINT = '/api/review'

/** httpOnly: the link's code. The only thing that lets a reviewer in (src/cms/lib/review/access.ts). */
export const REVIEW_COOKIE = 'near_review'
/** Readable by the page, value "1", no secret: it only tells the site to load the widget. */
export const REVIEW_UI_COOKIE = 'near_review_ui'

/** A link's code: 10 characters, A–Z a–z 0–9 (about 59 bits). */
export const LINK_CODE_LENGTH = 10
export const LINK_CODE_RE = /^[A-Za-z0-9]{10}$/

/** How long a new link lasts (days); null: until revoked. */
export const LINK_EXPIRY_DAYS = [7, 30, 90, null] as const
export const DEFAULT_LINK_EXPIRY_DAYS = 30

/** The review cookies never outlive this, even for a link that never expires: the reviewer opens the link again. */
export const REVIEW_COOKIE_MAX_DAYS = 90
/** The widget for a CMS user (Open site in review mode): their CMS session authorizes them, this only shows it. */
export const STAFF_UI_COOKIE_HOURS = 12
