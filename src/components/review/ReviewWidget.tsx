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

// The widget draws its button inside a closed shadow root and has no option for a text label (nor a way to open its menu or start a
// comment from outside), so the label is ours and only says what the button is: a pill set just left of it, in the same colour, that
// clicks pass through. It hides while the button's menu is open (it would sit on "Show sidebar"), while the panel is open and while
// a comment is being placed.
const REVIEW_LABEL = "Site feedback";
const REVIEW_ACCENT = "#0b5fff";   // the widget's accent (accentColor) and the label's background, kept as one
const FAB = { size: 54, edge: 24 };   // the widget's button: 54px, 24px from the bottom-right corner (sp-fab--bottom-right)
const LABEL_H = 36;

type Hide = "menu" | "panel" | "annotating";

function makeLabel() {
  const el = document.createElement("span");
  el.textContent = REVIEW_LABEL;
  el.setAttribute("data-review-label", "");
  el.setAttribute("aria-hidden", "true");   // the button has its own accessible name; this is its caption for the eye
  el.style.cssText = [
    "position:fixed", "z-index:2147483646", "display:flex", "align-items:center",
    `bottom:${FAB.edge + (FAB.size - LABEL_H) / 2}px`, `right:${FAB.edge + FAB.size + 10}px`,
    `height:${LABEL_H}px`, "padding:0 16px", "border-radius:999px",
    `background:${REVIEW_ACCENT}`, "color:#fff", "font:500 14px/1 var(--sans, system-ui, sans-serif)", "white-space:nowrap",
    `box-shadow:0 8px 24px color-mix(in srgb, ${REVIEW_ACCENT} 36%, transparent), 0 2px 6px rgba(0,0,0,.12)`,
    "pointer-events:none", "user-select:none", "opacity:0", "transition:opacity .2s ease",
  ].join(";");
  document.body.append(el);

  const hidden = new Set<Hide>();
  const paint = () => { el.style.opacity = hidden.size ? "0" : "1"; };
  const set = (why: Hide, on: boolean) => { if (on) hidden.add(why); else hidden.delete(why); paint(); };

  // The menu: a click on the button toggles it, any other click (an item, the page) or Escape closes it. Clicks inside a closed
  // shadow root reach the document with the host as their target, so the button is found by where the click landed.
  const onFab = (e: MouseEvent) => {
    const x = window.innerWidth - e.clientX, y = window.innerHeight - e.clientY;
    return x >= FAB.edge && x <= FAB.edge + FAB.size && y >= FAB.edge && y <= FAB.edge + FAB.size;
  };
  const onClick = (e: MouseEvent) => {
    const host = e.target instanceof Element && e.target.tagName === "SITEPING-WIDGET";
    set("menu", host && onFab(e) ? !hidden.has("menu") : false);
  };
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") set("menu", false); };
  document.addEventListener("click", onClick, true);
  document.addEventListener("keydown", onKey, true);
  requestAnimationFrame(paint);

  return {
    set,
    remove: () => { document.removeEventListener("click", onClick, true); document.removeEventListener("keydown", onKey, true); el.remove(); },
  };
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
      const label = makeLabel();
      const instance = initSiteping({
        endpoint: REVIEW_ENDPOINT,
        projectName: REVIEW_PROJECT,
        forceShow: true, // shown in production too: being here at all means review mode
        locale: "en",
        accentColor: REVIEW_ACCENT,
        enableScreenshot: true,
        deepLink: true, // ?siteping=<id> from the CMS inbox opens that comment
        onOpen: () => label.set("panel", true),
        onClose: () => { label.set("panel", false); label.set("menu", false); },
        onAnnotationStart: () => { label.set("annotating", true); label.set("menu", false); },
        onAnnotationEnd: () => label.set("annotating", false),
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
