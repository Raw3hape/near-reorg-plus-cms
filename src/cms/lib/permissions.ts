import type { Role } from '@/generated/prisma/client'

// Single source of truth for who may do what in the CMS. Every route handler and admin page
// checks a permission from this list (src/cms/lib/auth.ts); nothing compares roles inline.
export const PERMISSIONS = [
  'admin:access',
  'content:read',
  'post:write',
  'post:publish',
  'post:delete',
  'media:upload',
  'media:edit',
  'media:delete',
  'taxonomy:manage',
  'user:manage',
  'audit:read',
  'lock:override',
  'apitoken:manage',
  // Contact form messages (Messages): personal data, so ADMIN only, never a PUBLISHER, an API token or Claude (not in TOKEN_CAP).
  'message:manage',
  // Comments (review links and the comments left through them): ADMIN and PUBLISHER, never an API token or Claude
  // (not in TOKEN_CAP nor any OAuth scope). Deleting every comment at once stays ADMIN only (src/cms/lib/review/access.ts).
  'review:manage',
  // The comments themselves through the API and Claude (src/cms/lib/review/inbox.ts): read them with what they carry (reviewers'
  // names and addresses, screenshots), set their status, reply as the team. Never links, never deletes (those stay review:manage).
  'review:read',
  'review:write',
] as const

export type Permission = (typeof PERMISSIONS)[number]

// Two roles. PUBLISHER runs the blog: writes, publishes and deletes posts, uploads and describes
// media, manages categories and tags, may create API tokens for Claude, and shares review links and
// triages the comments left through them. ADMIN has everything,
// plus people, the audit log, deleting media, taking over another editor's lock and the contact form's messages.
const PUBLISHER: Permission[] = [
  'admin:access',
  'content:read',
  'post:write',
  'post:publish',
  'post:delete',
  'media:upload',
  'media:edit',
  'taxonomy:manage',
  'apitoken:manage',
  'review:manage',
  'review:read',
  'review:write',
]

const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  PUBLISHER: new Set(PUBLISHER),
  ADMIN: new Set(PERMISSIONS),
}

export const can = (role: Role | null | undefined, permission: Permission) =>
  !!role && ROLE_PERMISSIONS[role].has(permission)

// The most an API token can ever do, whatever its owner's role: write blog content, upload and
// describe media, add categories and tags, read and answer the site's comments. No deletes, no
// lock takeover and nothing else outside the blog. src/cms/lib/posts/token-rules.ts narrows this further (a published post keeps its URL).
export const TOKEN_CAP: ReadonlySet<Permission> = new Set<Permission>([
  'admin:access',
  'content:read',
  'post:write',
  'post:publish',
  'media:upload',
  'media:edit',
  'taxonomy:manage',
  'review:read',
  'review:write',
])

export type Via = 'session' | 'token'

/**
 * OAuth scopes (Claude connectors) and what each allows, inside TOKEN_CAP. A grant without
 * cms:publish can write drafts but never publish, schedule or unpublish.
 */
export const SCOPE_PERMISSIONS: Record<string, readonly Permission[]> = {
  'cms:read': ['admin:access', 'content:read'],
  'cms:write': ['post:write', 'taxonomy:manage'],
  'media:write': ['media:upload', 'media:edit'],
  'cms:publish': ['post:publish'],
  'review:read': ['review:read'],
  'review:write': ['review:write'],
}
export const SCOPES = Object.keys(SCOPE_PERMISSIONS)
export const scopesAllow = (scopes: readonly string[], permission: Permission) =>
  scopes.some((scope) => SCOPE_PERMISSIONS[scope]?.includes(permission))

/** `can` for whoever is acting: a token never exceeds TOKEN_CAP, even for an admin, nor its OAuth scopes. */
export const canActor = (user: { role: Role; via?: Via; scopes?: readonly string[] }, permission: Permission) =>
  can(user.role, permission) && (user.via !== 'token' || TOKEN_CAP.has(permission)) && (!user.scopes || scopesAllow(user.scopes, permission))
