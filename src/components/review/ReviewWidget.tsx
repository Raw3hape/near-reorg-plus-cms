"use client";
// The comments widget (SitePing), for whoever opened a review link (/r/<code>) or a CMS user in review mode. Everyone else gets
// nothing: this renders no markup, and the widget's code is a separate chunk loaded only when the near_review_ui cookie says so
// (never import @siteping/* statically on the site). That cookie only decides whether to load it; /api/review checks the real one
// (httpOnly) on every request, so a revoked or expired link answers 401, and the widget then removes itself and the cookie.
// The server and the dashboard live in the CMS (src/cms/lib/review, Comments); see "Comments" in src/cms/README.md.
import { useEffect } from "react";

// Keep in sync with src/cms/lib/review/config.ts (the site cannot import the CMS; tests/site/review-widget.test.ts compares them).
const REVIEW_ENDPOINT = "/api/review";
const REVIEW_PROJECT = "near-org";
const REVIEW_UI_COOKIE = "near_review_ui";

// The widget draws its button inside a closed shadow root and has no option for a text label, so the label is ours: a pill set
// just left of the button, in the same colour, that opens the panel. Hidden while the panel is open or a comment is being placed.
const REVIEW_LABEL = "Site feedback";
const REVIEW_ACCENT = "#0b5fff";   // the widget's accent (accentColor) and the label's background, kept as one
const FAB = { size: 54, edge: 24 };   // the widget's button: 54px, 24px from the bottom-right corner (sp-fab--bottom-right)
const LABEL_H = 36;

function makeLabel(open: () => void) {
  const el = document.createElement("button");
  el.type = "button";
  el.textContent = REVIEW_LABEL;
  el.setAttribute("data-review-label", "");
  el.style.cssText = [
    "position:fixed", "z-index:2147483646",
    `bottom:${FAB.edge + (FAB.size - LABEL_H) / 2}px`, `right:${FAB.edge + FAB.size + 10}px`,
    `height:${LABEL_H}px`, "padding:0 16px", "border:0", "border-radius:999px",
    `background:${REVIEW_ACCENT}`, "color:#fff", "font:500 14px/1 var(--sans, system-ui, sans-serif)", "white-space:nowrap",
    `box-shadow:0 8px 24px color-mix(in srgb, ${REVIEW_ACCENT} 36%, transparent), 0 2px 6px rgba(0,0,0,.12)`,
    "cursor:pointer", "opacity:0", "transition:opacity .3s ease",
  ].join(";");
  el.addEventListener("click", open);
  document.body.append(el);
  requestAnimationFrame(() => { el.style.opacity = "1"; });
  return { show: (on: boolean) => { el.style.display = on ? "" : "none"; }, remove: () => el.remove() };
}

const inReviewMode = () => document.cookie.split("; ").includes(`${REVIEW_UI_COOKIE}=1`);
const leaveReviewMode = () => { document.cookie = `${REVIEW_UI_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`; };

export function ReviewWidget() {
  useEffect(() => {
    if (!inReviewMode()) return;
    let cancelled = false;
    let destroy: (() => void) | undefined;
    // Ask first whether the link still works: the widget only logs a failed first load (it calls onError for failed sends), so a
    // revoked or expired link would leave a widget that can do nothing. A 401 leaves review mode without downloading it.
    void fetch(`${REVIEW_ENDPOINT}?projectName=${REVIEW_PROJECT}&limit=1`, { credentials: "same-origin", cache: "no-store" }).then((probe) => {
      if (probe.status === 401) {
        leaveReviewMode();
        return null;
      }
      return cancelled ? null : import("@siteping/widget");
    }).then((widget) => {
      if (!widget || cancelled) return;
      const { initSiteping, isSitepingError } = widget;
      const label = makeLabel(() => instance.open());   // opens on click, after init has run
      const instance = initSiteping({
        endpoint: REVIEW_ENDPOINT,
        projectName: REVIEW_PROJECT,
        forceShow: true, // shown in production too: being here at all means review mode
        locale: "en",
        accentColor: REVIEW_ACCENT,
        enableScreenshot: true,
        deepLink: true, // ?siteping=<id> from the CMS inbox opens that comment
        onOpen: () => label.show(false),
        onClose: () => label.show(true),
        onAnnotationStart: () => label.show(false),
        onAnnotationEnd: () => label.show(true),
        onError: (error) => {
          // the link was revoked or expired (or the CMS session ended): leave review mode in this browser
          if (isSitepingError(error) && error.code === "AUTH" && error.status === 401) {
            leaveReviewMode();
            label.remove();
            instance.destroy();
          }
        },
      });
      destroy = () => { label.remove(); instance.destroy(); };
    }).catch(() => { /* the widget failed to load: the page stays as it is */ });
    return () => {
      cancelled = true;
      destroy?.();
    };
  }, []);
  return null;
}
