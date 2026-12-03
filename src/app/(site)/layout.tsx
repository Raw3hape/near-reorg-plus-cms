import type { Metadata } from "next";
import { fontVariables } from "@/styles/fonts";
import { InlineScript } from "@/components/InlineScript";
import { VERSION_HEAD } from "@/components/shared/version";
import { ReviewWidget } from "@/components/review/ReviewWidget";
import { indexable, siteOrigin } from "@/lib/site";
import "../globals.css";
import "@/styles/view-transitions.css";

// when this page arrives through a page transition (styles/view-transitions.css), window.__vtDone (a promise, settled when it ends): the motion hook
// holds the page's intros, and the sections below the first screen, until then
const VT_HEAD = "addEventListener('pagereveal',function(e){if(e.viewTransition)window.__vtDone=e.viewTransition.finished.catch(function(){})});";

// every link that leaves the site opens in a new tab: the moment a pointer presses it or focus reaches it (before its click), an http(s) link to another
// host gets target="_blank" and rel="noopener noreferrer". Set lazily rather than in the markup, so it covers every section (v1/v7's included) and never
// touches hydration; a link that already names a target keeps it.
const EXTERNAL_HEAD = "(function(){function f(e){var a=e.target&&e.target.closest&&e.target.closest('a[href]');if(!a||a.hasAttribute('target'))return;"
  + "var u;try{u=new URL(a.href,location.href)}catch(_){return}if(!/^https?:$/.test(u.protocol)||u.hostname===location.hostname)return;"
  + "a.setAttribute('target','_blank');var r=(a.getAttribute('rel')||'').split(/\\s+/);['noopener','noreferrer'].forEach(function(k){if(r.indexOf(k)<0)r.push(k)});"
  + "a.setAttribute('rel',r.join(' ').trim())}['pointerdown','focusin','click'].forEach(function(t){document.addEventListener(t,f,true)})})();";

export const metadata: Metadata = {
  title: { default: "NEAR: Own your world", template: "%s · NEAR" },
  description: "NEAR is open infrastructure for the agent economy: one account across every chain, private AI you can verify, and money that moves at machine speed.",
  icons: { icon: "/brand/icon.svg" },
  metadataBase: siteOrigin(),
  // not indexed until launch (SITE_INDEXABLE, src/lib/site.ts); the explorations set their own noindex in next.config.ts headers()
  robots: indexable() ? { index: true, follow: true } : { index: false, follow: false },
  // shared by every page that has no card of its own (the picture: ./opengraph-image.jpg); a blog post brings its own
  openGraph: { type: "website", siteName: "NEAR", locale: "en_US" },
  twitter: { card: "summary_large_image", site: "@NEARProtocol" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-js is set before first paint, so motion layouts never flash their static fallback (and no-JS stays static).
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <head>
        <InlineScript html="document.documentElement.setAttribute('data-js','')" />
        {/* data-version (v1 | v2): which homepage direction the shared pieces render in (styles/versions.css). The homes fix their own. */}
        <InlineScript html={VERSION_HEAD} />
        {/* window.__vtDone, when this page arrives through a page transition */}
        <InlineScript html={VT_HEAD} />
        {/* links to other sites open in a new tab */}
        <InlineScript html={EXTERNAL_HEAD} />
      </head>
      {/* suppressHydrationWarning: browser extensions set attributes on <body> before React loads (contenteditable="false" seen on /); it covers
          the body's own attributes only, not its children */}
      <body suppressHydrationWarning>
        {children}
        {/* the comments widget, only for whoever opened a review link (Comments in the CMS); nothing for everyone else */}
        <ReviewWidget />
      </body>
    </html>
  );
}
