# NEAR CMS (core)

The blog CMS: people with two roles, a Notion-like post editor, scheduling, search and social metadata, a media library, a dashboard, and an MCP server so Claude can draft and publish through a personal API token.

Ported from `near/near-org-website-primary` (commit `5133bfd`) and trimmed to the core. Banners, linktrees, forms, pages, redirects, downloads, preview links and the Claude Desktop extension were left out on purpose; they can be brought back later.

## Where it lives

| Path | What |
|---|---|
| `src/cms/lib` | Server logic: auth, sessions, permissions, posts, media, audit log, rate limits, sanitizing |
| `src/cms/components` | Admin UI (shadcn-style `ui/`, editor, media, posts, users) |
| `src/cms/mcp` | MCP server (stdio) for Claude Code; an HTTP client of `/api/admin/*` |
| `src/app/(cms)` | Routes: its own root layout, `/admin/*` pages, `/api/admin/*` handlers, `/cms/*` media, and the public review routes `/r/<code>` and `/api/review` (Comments) |
| `src/proxy.ts` | Early sign-in check and no-store headers for `/admin` and `/api/admin`; 410 Gone for the blog posts removed in the rebuild (`/blog/<slug>`, see **Removed posts**) |
| `prisma/schema.prisma` | The database, shared with the site; client generated into `src/generated/prisma` |

## The boundary with the site

The site (`src/app/(site)`, `src/components`, `src/lib`, `src/styles`) and the CMS share only the npm project and the database. Neither imports the other (ESLint `no-restricted-imports` in `eslint.config.mjs`), they have separate root layouts and stylesheets, and they do not call each other over HTTP, with one exception: the comments widget (`src/components/review/ReviewWidget.tsx`, whose SitePing code loads only in review mode) calls the CMS's `/api/review` from the browser (see **Comments**).

A future public blog reads posts straight from the database with `src/generated/prisma`. The contract:

- A post is **live** when `status = 'PUBLISHED'` and `publishedAt <= now()`. A published post with a future `publishedAt` is **scheduled** and goes live on its own; nothing runs at that moment.
- `visibility = 'PUBLIC'` posts are listed and indexed; `UNLISTED` ones are reachable by URL only (noindex).
- `body` is sanitized HTML. Title fallbacks for sharing: `metaTitle` → `title`; description: `metaDescription` → `excerpt`; image: `metaImage` → `featuredImage`.
- Cached reads should use the tags `cms:posts`, `cms:post:<slug>` and `cms:categories`; the CMS expires them on every write (`src/cms/lib/cache-tags.ts`).

Besides the comments widget (which writes through the CMS's `/api/review`, not on its own), the site writes in one place only: the contact form (`POST /api/contact`, `src/lib/contact`) saves `ContactMessage` rows and counts its rate limit in `RateLimit` rows named `contact:*`. No IP is stored (the rate-limit key is a keyed hash). The CMS reads them under **Messages** (below).

## Roles

- **Publisher**: write, schedule, publish and delete posts; upload and describe media; categories and tags; their own API tokens.
- **Admin**: everything, plus people, deleting media, taking over another editor's lock and the contact form's messages.

Permissions live in one place, `src/cms/lib/permissions.ts`. API tokens are capped further (`TOKEN_CAP`): no deletes, no people, no lock takeover, and a published post keeps its URL and visibility.

## Local setup

```bash
docker compose up -d            # Postgres 18 on 127.0.0.1:5433
cp .env.example .env            # set AUTH_SECRET
npm install                     # also runs prisma generate
npm run db:migrate
npm run cms:create-user -- --email you@near.org --name "You" --role ADMIN
npm run dev                     # http://localhost:3000/admin
```

Accounts created from the command line can sign in right away. Without `RESEND_API_KEY`, emails (invitations, password resets) are only logged.

## Deploying

- Run behind a proxy that sets `X-Real-IP` / `X-Forwarded-For` (Railway, Vercel). Per-IP sign-in limits trust those headers; exposed directly, a client could spoof them (per-account limits still apply).
- Set `CMS_ORIGIN` to the public address: emails link to it, Claude is told to use it, and same-origin checks accept it.
- Run `npm run db:deploy` on release. Secure cookies (`__Host-`) are used in production.

## Writing a post: story mode

Besides the text, a post can carry the parts the public layouts draw:
- **Layout** (properties): Cover (the default), Ruled or Notebook. `?layout=a|b|c` on the public URL still switches for a look.
- **Takeaways** (properties): up to three one-line key points; every layout shows them.
- **Format** (properties): Article, or **Video**. A video post (`Post.video`) plays its video at the top of the public page in the video layout (`/post-v`, `src/components/v3/post/v/PostV.tsx`), shows as **Watch** with a play mark in the blog index, and its text is optional. A post that becomes a video post goes in the **Watch** category, first (the editor picks it when Format turns to Video, and the server on save; the person can change it later; migration `watch_category` makes the category). The video is an MP4/WebM uploaded from the Video field (up to 100 MB, sent in parts: see Media uploads) or a YouTube/Vimeo link (stored as the privacy-mode player URL, `src/cms/lib/posts/video.ts`). The cover is the video's poster and the index picture. A media file used as a video can only be replaced by another MP4/WebM.
- **Cover sizes** (under the cover; Dec 3, 2026): the cover in **16:9**, **1:1** and **9:16** (`Post.imageWide`, `imageSquare`, `imageTall`). Each is **Auto** (the site crops the cover from its centre) until it gets its own: **Crop** opens a crop tool on the cover (a frame locked to the ratio, drag and zoom, a preview), and Save cuts that part on the server from the image's best copy (`POST /api/admin/media/crop`, `src/cms/lib/media-crop.ts`) as a new library item named "<file> · 1-1"; **Upload** picks or uploads an image of its own; **Auto** clears it. The site uses 16:9 for News from NEAR's first cover and the blog's cards, 1:1 for News' second cover; 9:16 is kept for tall layouts. Video posts get the same; their cover is still the video's poster frame when none is chosen. Media used as a cut counts as in use. The posts list sorts by **Publish date** by default.
- **Blocks** (type `/`): Pull quote (a last line "— Name, role"), Callout (the first line is the title), Figures (2–4 numbers on an ink band, with a source note), Image pair, and an image's width (Column / Wide / Full bleed, on the selected image).
- **Footnotes**: type `/footnote` after a word, or select words and press the footnote button (✱) in the toolbar. A green number marks it; click it to edit or remove the note. The site numbers the notes in order and lists them at the end of the post (`src/lib/blog/html.ts`); the admin preview lists them too. Stored as `<sup data-type="footnote" data-footnote="…"></sup>`.

## Media uploads
- Files are typed by their bytes, never by name (`src/cms/lib/media.ts` `sniff`), stored in the bucket (or `public/cms` locally without one) and served from `/cms/<key>`. Photos become a WebP of at most 2000 px, with the original kept.
- **One request** (`POST /api/admin/media`): images and documents. A request passes `src/proxy.ts`, and Next hands a route at most 10 MB of a body behind a proxy, cut off silently, so videos in one request stop at 9 MB.
- **Videos, in parts** (`src/cms/lib/chunked-upload.ts`, `/api/admin/media/uploads`): MP4, WebM and MOV up to 100 MB go up in 6 MiB parts, one request each, so no body passes the proxy's limit and no request nears Railway's 5 minutes for a body. With a bucket the parts are an S3 multipart upload: nothing exists in the bucket until it is complete, and part 1 is checked by its bytes before it is stored. A failed part is sent again on its own; cancelling or leaving the page aborts the upload, and uploads left unfinished for a day are aborted in the background. Signed-in people only: Claude uploads images only. No change outside the repo (no CORS, no new variables).
- **Video posters and length** (`Media.posterUrl`, `Media.duration`): while a video goes up, the browser reads its size and length and takes a frame about a second in (`src/cms/components/media/video-poster.ts`); after complete the frame is sent to `PUT /api/admin/media/uploads/poster`, re-encoded to WebP like an imported image, and stored as an image of the library (`<name> poster.webp`). Tiles show the poster and the length; a video without one (uploaded before, or one the browser could not decode) shows a frame of itself, loaded once its tile is on screen. The detail panel can choose or remove a poster; deleting the image removes it from the video. Choosing a video for a post without a cover makes its poster the cover.
- Video keys are random (`cms/<32 hex>.<ext>`): the hash of a file sent in parts is not known up front, so the same video uploaded twice is stored twice.

## Messages

What people send from the site's contact form (`/contact`), at `/admin/messages` (`src/cms/lib/messages.ts`, `src/cms/components/messages`).
- **Admins only** (permission `message:manage`): Publishers do not see it, and API tokens and Claude cannot reach it in any way (the routes take a session only, and the permission is outside `TOKEN_CAP`). The messages are personal data.
- Views: Inbox (not archived), Unread, Archived and Spam; search on name, email and text. Opening a message shows it as plain text and marks it read; from there, Reply by email, Mark as unread, Archive / Move to inbox, Mark as spam / Not spam, and Delete (permanent, after a confirmation).
- **Spam is never refused, only sorted.** The site saves every valid message and marks spam (`spam`, `spamReason`: `src/lib/contact/store.ts`, `spam.ts`): the honeypot filled, no valid page token (`ct_token`, `src/lib/contact/token.ts`) or one sent under 2 s after the page opened, more than 5 from one address in 10 minutes, more than 100 an hour, more than 3 links, HTML/BBCode links, a link in the name. Spam stays out of Inbox, Unread, Archived and the unread count; its reason shows as a badge. Under a flood (60 a minute from one address, more than 600 writes a minute on one instance) only messages that look like a person (first from the address, a good token, no spam signal) are written; the rest are answered as sent and not written, as is the same message again within an hour. Past 1,800 writes a minute nothing is written, and a person's message gets 503 (the form offers to send it by email).
- **Export CSV** downloads the current view and search (newest first, at most 5,000 a file; the screen says when it is cut). It is a `POST` (`/api/admin/messages/export`), so it passes the same-origin check and there is no URL to share or cache; 10 exports a minute per admin. Every cell is quoted, and a cell that starts like a formula (`= + - @`, tab, return) gets a leading apostrophe, so a message from the public form can never run in Excel or Sheets (`src/cms/lib/csv.ts`). The file is personal data: keep it private.
- Archiving, moving back, spam / not spam, deleting and exporting are in the audit log (`MESSAGE_*`), with the topic (or, for an export, the view, whether a search was used and the count) but never the text, the addresses or the search. Reading is not logged.

## Removed posts

The near.org rebuild drops 289 old blog posts (the team's list, `near-org_blog-removal-list_2026-12-04.xlsx`, chosen from traffic data and editorial review); every other post keeps its slug. The list is `src/cms/lib/posts/removed.ts` (a test checks its counts and slugs):
- **The site.** `/blog/<slug>` of the 288 in `REMOVED_POSTS` answers **410 Gone** (`src/proxy.ts`: a small page of its own, `noindex`, linking to the blog; Next keeps a rewritten page's own status, so the 404 page cannot carry a 410). The one in `MOVED_POSTS` answers a single **301** to its equivalent, also from its old `.html` address (`next.config.ts`). A trailing slash adds Next's own 308 first. The www/apex and `pages.near.org` variants are the domain's job (Railway/DNS), not this code's.
- **The CMS.** While any of them is not archived, Posts shows a notice to Admins and Publishers: **Review and archive** lists how many will be archived, which are already archived or not in the CMS at all, whether the 301's target is live, and which live posts link to a removed one (fix those links in the editor). One button archives them all with the posts list's bulk action (a revision and an audit entry each, the site's cache refreshed): `/api/admin/posts/removed`, session only. Not through API tokens or Claude on purpose: through a token, unpublishing is capped at 10 posts an hour. Archived, not deleted: the content stays and the slug stays taken.
- **No post can take their place.** A typed slug from the list is refused (409); one that follows the title takes the next free variant (`-2`); a removed post cannot be published again (`src/cms/lib/posts/service.ts`).
- **The legacy import** (`npm run cms:import-legacy`) brings them in archived (its report lists them under `removedToArchived`), so running it again never puts them back on the site.
- To change the list: edit `removed.ts` (and its test's counts). Taking a slug off it brings that address back to whatever the CMS has there.

## Comments

Review links let anyone comment on the site's pages, pinned to the spot they mean, with no CMS account: `/admin/comments` (`src/cms/lib/review`, `src/cms/components/review`). It is the core of [SitePing](https://github.com/siteping/siteping) (`@siteping/widget`, `@siteping/adapter-prisma`, `@siteping/dashboard`, at exact versions; their `@siteping/server` is held by the lockfile), as the old near-org CMS ran it.
- **Who:** ADMIN and PUBLISHER (permission `review:manage`). Links and deletes never reach API tokens or Claude (outside `TOKEN_CAP` and every OAuth scope); the comments themselves do, through their own permissions (see **Claude** below). Deleting every comment at once is ADMIN only.
- **Share links.** A link has a name (who or what it is for) and lasts 7, 30 or 90 days or until revoked: `https://<cms>/r/<code>`, 10 random letters and digits (`ReviewLink`). Opening it sets two cookies for as long as the link lasts (at most 90 days): `near_review` (the code, httpOnly) and `near_review_ui=1` (readable, only tells the site to load the widget), then goes to `/` (or `?to=/a/page`, same site only). An unknown, expired or revoked code gets a plain 404 page. `/r/off` leaves review mode. **Revoke** works at once, also for whoever already opened the link: every call they make gets 401. The widget goes away on their next page load (it asks first) or when they next send a comment; their comments stay. The code is stored as is (not hashed, unlike sessions and tokens) so the list can show it again: it only allows commenting.
- **The widget.** The site's root layout mounts `ReviewWidget`, which renders nothing; only with `near_review_ui=1` does it load SitePing's widget (a separate chunk, so other visitors download nothing). The first comment asks for a name and email, remembered in that browser; that is how a comment says who left it.
- **The API.** `/api/review` (`src/cms/lib/review/handler.ts`, `access.ts`) is SitePing's handler with our policy: a CMS session with `review:manage` is staff (everything; their comments and replies are signed with their CMS name and email), a valid link cookie is a reviewer (create comments, list them without anyone's email, reply), anyone else 401. Writes must be same-origin; a reviewer's writes are limited to 60 per 10 minutes per link and 120 per address; opening links to 30 per 10 minutes per address. A comment's page is kept as a path on this site (`/` when it was anything else). Anyone holding a link sees every comment (names, text, screenshots; never emails). Responses are `no-store` and `noindex`, and `/r` is never indexed.
- **Inbox.** SitePing's inbox under the links: filters, status (open, in progress, resolved, won't fix), replies as the team, delete. "Open on page" shows the comment on the site (opening Comments puts the CMS user in review mode for 12 hours; so does **Open site in review mode**).
- **Screenshots** are re-encoded to WebP (sharp, like uploads) and stored at `cms/review/<random>.webp` in the bucket (served from `/cms/...`), deleted with their comment. Without a bucket in production the comment is kept without its screenshot. Pictures from another origin can show up blank in a screenshot.
- **Claude.** The MCP (local and connector) reads, resolves and answers comments through `/api/admin/comments` (`src/cms/lib/review/inbox.ts`, tools in `src/cms/mcp/tools/comments.ts`): `list_comments` (filters: status, type, page, text, date), `get_comment` (everything a comment carries: author and email, viewport and browser, diagnostics, where it is pinned, the thread, and the screenshot as an image, loaded only from this CMS's own `/cms/review/*.webp`), `resolve_comment` and `reply_comment` (a `team` reply signed with the person's CMS name, 30 per 10 minutes). Permissions `review:read` and `review:write` (ADMIN and PUBLISHER, inside `TOKEN_CAP`), OAuth scopes of the same names, both optional at consent; a connection made before they existed reconnects to get them. Claude asks before each status change or reply.
- Creating and revoking links are in the audit log (`REVIEW_LINK_*`, with the link's name, never its code). A status change or reply through the API is too (`REVIEW_COMMENT_STATUS`, `REVIEW_COMMENT_REPLY`); comments left through the widget and changes made in the inbox are not.

## Claude

### Connector: Claude Desktop, Cowork and claude.ai

The CMS is a remote MCP server at `<CMS_ORIGIN>/api/mcp` with its own OAuth sign-in (`src/cms/lib/oauth`, `src/app/(cms)/api/oauth`, `src/app/(cms)/.well-known`). Turn it on with `CMS_MCP_ENABLED=true`.

- **Connecting.** People add the URL in Claude (Settings › Connectors › Add custom connector; on Team and Enterprise an Owner adds it once for everyone), click Connect, sign in to the CMS and allow it. The exact URL is in Settings › Claude, which also lists each person's connections with a Disconnect button.
- **What Claude can do.** The local MCP's tools, minus the file ones, limited by what the person allowed (read, write drafts, add images, publish) and by `TOKEN_CAP`. Never deletes, never manages people.
- **Publishing.** Publishing tools are marked destructive, so Claude asks before each call. They also take the title and `updatedAt` of the version the person reviewed: a post changed after the review is refused. At most 10 publish/schedule/unpublish actions an hour per connection. The owner gets an email for each one. Owners should set the publish tools to "Needs approval" in Claude.
- **Story mode.** `create_draft`, `update_post` and `update_live_post` also take `layout` (`"a"` Ruled, `"b"` Cover, `"c"` Notebook, `null` = Cover), `takeaways` (up to three lines) and `video` (a YouTube/Vimeo link or an uploaded MP4/WebM's `/cms/…` URL from `list_media` with `type: "video"`; `null` clears it); `get_post` returns them. Claude cannot upload videos. The guide (`src/cms/mcp/guide.ts`, "Story mode") tells Claude how to write the story blocks and footnotes in the body's HTML.
- **Images** come in only through Google Docs: `import_google_doc` makes a new draft with the Doc's text and images. Images attached in a chat never reach MCP tools (a Claude limitation).
- **Security model.**
  - Authorization code with PKCE S256 only, for public clients.
  - Clients are identified by metadata documents fetched only from `CMS_OAUTH_CLIENT_HOSTS`.
  - Redirects must match exactly: Claude's callback, or loopback for Claude Code.
  - Tokens are opaque, stored hashed and bound to the exact `/api/mcp` URL. Access tokens last 1 h; refresh tokens rotate, with reuse detection; a connection lasts 90 days at most.
  - Connections are revoked with password resets, role changes and deactivation.
  - `/api/mcp` serves only the `CMS_ORIGIN` host, refuses other web origins, and calls the `/api/admin` handlers in process: same checks and audit, and the token never reaches them.
- **Deploying it.** `CMS_ORIGIN` must be the exact public https address, with no redirects in front of `/api/mcp`; connectors are IPv4 only. Try the sign-in with MCP Inspector, with `CMS_OAUTH_DCR_ENABLED=true` on staging only.

### Google Doc import

`POST /api/admin/import/google-doc` (and the MCP tool `import_google_doc`) takes a Doc link, keeps only its id, and downloads it as .docx:

1. **Shared with the service account.** Through the Drive API, read-only, if the person shared the Doc with the service account email (`GOOGLE_SERVICE_ACCOUNT_JSON`). The Doc stays private.
2. **Public by link.** Otherwise through Google's public export, if the Doc is "Anyone with the link" (undocumented; `CMS_GOOGLE_PUBLIC_EXPORT=false` turns it off).

Setup:
1. Create a Google Cloud project, enable the Drive API and create a service account with a JSON key.
2. Set `GOOGLE_SERVICE_ACCOUNT_JSON` to the key, base64-encoded.
3. If the Workspace restricts sharing outside the organization, allow the service account's address.

The service account can read every Doc shared with it, so it is never a shortcut to someone else's Doc. The person importing must be able to open it in Google themselves: as owner, shared with their CMS email, or shared with their domain or "anyone with the link". Group shares cannot be checked. The audit log records the Doc id of each import.

The real safeguards for publishing are:
- the `cms:publish` scope (untick it when connecting to keep Claude to drafts);
- Claude's own approval prompt (set the publish tools to "Needs approval");
- the hourly limit and the email to the owner.

The title and version check in the publish tools stops stale or mistaken publishes, but a model can supply those values itself.

Fetches go through `safeFetch` (`src/cms/lib/safe-fetch.ts`): allowlisted https hosts only, resolved addresses checked against private and metadata ranges, no automatic redirects, size and time caps.

The document is untrusted:
- text a reader would not see is dropped;
- images are re-encoded to WebP with no metadata, and SVG and other formats are skipped;
- text that reads like instructions for an AI is reported;
- the result is always a draft.

### Claude Code

Either the connector (`claude mcp add --transport http near-cms <CMS_ORIGIN>/api/mcp`) or, from this repository, a personal token:

1. In the CMS: Settings › Claude › create a token.
2. `npm run mcp:cms:login` stores it (macOS Keychain, or `~/.config/near-cms` elsewhere).
3. Start Claude Code in this repository and approve the `near-cms` server (`.mcp.json`).

The local server can also upload images and import Word documents from the upload folder (`NEAR_CMS_UPLOAD_DIR`).

## Checks

```bash
npm run typecheck && npm run lint && npm test && npm run build
TEST_DATABASE_URL=postgresql://cms:cms@localhost:5433/near_cms_migrate_test npm test   # with the database suites
```
