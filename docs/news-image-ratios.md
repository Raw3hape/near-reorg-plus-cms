# News from NEAR: covers per aspect ratio (option C, to pick up later)

Status: **built** (Dec 3, 2026, branch feat/cover-ratios): the CMS keeps the three cuts and the site uses them; option A's centre crop stays the fallback. See "Writing a post" in `src/cms/README.md`.

## Where we are (option A)

The News sections (the homepage's "News from NEAR", and the News section of /protocol, /chain-abstraction and /quantum-security) show two covers and a
capped list:

- the first cover is **16:9**, the second **1:1**, the same height in their exact ratios. Their columns are sized so that
  `(a − 2·pad) · 9/16 = b − 2·pad`: with the list's column `L` and `R = 100% − L`, `b = (9R + 14·pad) / 25` and `a = (16R − 14·pad) / 25`
  (`src/components/v3/proof-deeper/proof-deeper.css` and `src/components/protocol/final/protocol-final.css`, "News from NEAR's shape");
- the list never sets the section's height (size-contained to the covers' rows, titles held to two lines) and shows **as many posts as fit whole**
  beside the covers (`FitTiles.tsx` measures and hides the rest; up to six): three at 1280–1440 px, four at 1920;
- tablet: the covers side by side, three posts under them; phone: the wide cover full width, the square one as a row (cover ~38 % | text), three posts.

(First built as 1:1 + 9:16 the same day; switched to 16:9 + 1:1 because the CMS's images are 16:9: the first cover is whole, the second loses its
sides only, and the section fits one screen.)

**The limit:** the CMS keeps one image per post (`Post.featuredImage`), so both covers are that image **cropped from its centre** (`object-fit: cover`).
A 16:9 image shows whole in the first cover; in the square one it loses its sides (it keeps the middle 56 %), so a subject off-centre can be cut.
Going back to 1:1 + 9:16 (a taller section, more posts beside it) only makes sense with option C, since a 9:16 crop of a 16:9 image keeps a third of it.

## Option C: the CMS keeps a cut per ratio (built)

As built: three fields (`imageWide`, `imageSquare`, `imageTall`; the 16:9 too, so a cover that is not 16:9 can be cut for the wide slots), a crop tool in the editor that cuts on the server (no canvas, full resolution, a new library item), Upload / Auto per cut, the MCP tools and guide, the media references. The plan as first written follows.

Each post carries its cover in the three ratios the site uses, composed for each one, so nothing is cropped by the browser:

| Ratio | Where it is used |
|---|---|
| 16:9 | News from NEAR's first cover, the post's own page, Open Graph |
| 1:1  | News from NEAR's second cover, the phone's row, square cards |
| 9:16 | a taller News layout (1:1 + 9:16) if we go back to it, stories / mobile backgrounds |

### What it needs

1. **Schema** (`prisma/schema.prisma`, `Post`): two optional fields next to `featuredImage`, e.g. `imageSquare String?` and `imageTall String?`
   (Media URLs, like `featuredImage`). A migration, nothing else changes.
2. **CMS editor**: in the post's image panel, the two cuts under the main image, each with its own upload / pick from the media library, and a preview
   of each ratio. Optional: a crop tool that makes a cut from the main image (a box locked to the ratio, saved as a new Media item), for posts whose
   image was not generated in three sizes.
3. **Image generator** (the blog image skill, Granola Dec 1: "on final image selection, auto-generate 16:9, 1:1 and 9:16"): when an image is chosen,
   it writes the three cuts and fills `featuredImage`, `imageSquare` and `imageTall`.
4. **The site's reads** (`src/lib/blog/posts.ts` → `PostCard`, `src/lib/blog/deeper.ts` → `DeeperPost`): carry `square` and `tall` beside `img`.
5. **The sections**: the second cover takes `square ?? img` (and, with a 1:1 + 9:16 layout, the first `square` and the second `tall`). With a cut missing, option A's centre crop is the fallback,
   so posts without the new fields keep working and the change can ship before every post has them.

### Why it is worth it

- No subject is cut: each ratio is composed for itself (a tall image can stack what a wide one spreads).
- The covers stay sharp: a 9:16 crop of a 16:9 image uses a third of its pixels; a proper tall cut uses all of them.
- Editors see exactly what each section will show.

### Related

- Notion: "Evaluate a CMS focal point (per-image pin) or a crop overlay when uploading the image" (deprecated in favour of the image generator)
  and the blog image skill task (Abraham / Lawrence).
- A lighter middle step, if C waits: a **focal point** per image (`imageFocus` as `x,y` percentages) used as `object-position`, so the centre crop
  keeps the subject. One field, one click in the editor; still crops, but in the right place.
