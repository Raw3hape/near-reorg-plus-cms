// Whether a page's hero drawing follows the pointer (the slow "magnetic" drift). Off across the site since the Dec 1 review: the heroes keep
// their own idle motion but no longer react to the mouse. Every hero that had the drift reads this flag before listening to pointermove.
export const HERO_FOLLOWS_POINTER = false;
