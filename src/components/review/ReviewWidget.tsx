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
      const instance = initSiteping({
        endpoint: REVIEW_ENDPOINT,
        projectName: REVIEW_PROJECT,
        forceShow: true, // shown in production too: being here at all means review mode
        locale: "en",
        enableScreenshot: true,
        deepLink: true, // ?siteping=<id> from the CMS inbox opens that comment
        onError: (error) => {
          // the link was revoked or expired (or the CMS session ended): leave review mode in this browser
          if (isSitepingError(error) && error.code === "AUTH" && error.status === 401) {
            leaveReviewMode();
            instance.destroy();
          }
        },
      });
      destroy = () => instance.destroy();
    }).catch(() => { /* the widget failed to load: the page stays as it is */ });
    return () => {
      cancelled = true;
      destroy?.();
    };
  }, []);
  return null;
}
