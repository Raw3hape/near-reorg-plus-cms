// The legal pages (/terms, /privacy, /cookies): NEAR's documents as pure text on bare paper, inside v3's shell (BlogShell, in the route).
// A hero (the three documents as quiet tabs, the title, "Last updated …") closed by one hairline with a + at each end, then the document in a reading
// column. From 1024 up a sticky contents list (the H2s) sits to its left; below, the same list folds into a <details> above the text.
// No pictures, no motion of its own. Tokens from v3/blog/blog.css (.bl); the page's own layer in legal.css (.lg). Content: content/*.ts (doc.ts).
import type { ReactNode } from "react";
import { slug, type Block, type Item, type LegalDoc } from "./doc";
import "@/components/v3/blog/blog.css";
import "./legal.css";

const DOCS = [
  { href: "/terms", name: "Terms of Use" },
  { href: "/privacy", name: "Privacy Policy" },
  { href: "/cookies", name: "Cookie Policy" },
];

/* ── inline text: **bold**, *italic*, [text](href); emails and bare URLs become links ── */
const MARK = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*(.+?)\*\*|\*(.+?)\*/g;
const AUTO = /(https?:\/\/[^\s<]*[^\s<.,;:)])|([\w.+-]+@[\w-]+(?:\.[\w-]+)+)/g;

function auto(s: string, k: string): ReactNode[] {
  const out: ReactNode[] = [];
  let at = 0, i = 0;
  for (const m of s.matchAll(AUTO)) {
    if (m.index > at) out.push(s.slice(at, m.index));
    const href = m[1] ?? `mailto:${m[2]}`;
    out.push(<a key={`${k}a${i++}`} className="lg-a" href={href}>{m[0]}</a>);
    at = m.index + m[0].length;
  }
  if (at < s.length) out.push(s.slice(at));
  return out;
}

/** text outside the markup: autolinked, unless it already sits inside a link */
const plain = (s: string, k: string, linked: boolean) => (linked ? [s] : auto(s, k));

function inline(s: string, k = "i", linked = false): ReactNode[] {
  const out: ReactNode[] = [];
  let at = 0, i = 0;
  for (const m of s.matchAll(MARK)) {
    if (m.index > at) out.push(...plain(s.slice(at, m.index), `${k}${i}`, linked));
    const key = `${k}m${i++}`;
    if (m[1] !== undefined) out.push(<a key={key} className="lg-a" href={m[2]}>{inline(m[1], key, true)}</a>);
    else if (m[3] !== undefined) out.push(<strong key={key}>{inline(m[3], key, linked)}</strong>);
    else out.push(<em key={key}>{inline(m[4], key, linked)}</em>);
    at = m.index + m[0].length;
  }
  if (at < s.length) out.push(...plain(s.slice(at), `${k}e`, linked));
  return out;
}

/** every heading's anchor, made unique in order of appearance */
function anchors(body: Block[]) {
  const seen = new Map<string, number>();
  return body.map((b) => {
    if (b.t !== "h2" && b.t !== "h3" && b.t !== "h4") return "";
    const s = slug(b.text) || "section", n = seen.get(s) ?? 0;
    seen.set(s, n + 1);
    return n ? `${s}-${n + 1}` : s;
  });
}

/** each table's label: the heading it sits under */
function tableLabels(doc: LegalDoc) {
  let under = doc.title;
  const out: string[] = [];
  for (const b of doc.body) {
    if (b.t === "h2" || b.t === "h3") under = b.text;
    out.push(b.t === "table" ? `Table: ${under}` : "");
  }
  return out;
}

function List({ items, nested }: { items: Item[]; nested?: boolean }) {
  return (
    <ul className={nested ? "lg-ul lg-ul--in" : "lg-ul"}>
      {items.map((it, i) => typeof it === "string"
        ? <li key={i}>{inline(it)}</li>
        : <li key={i}>{inline(it.text)}<List items={it.items} nested /></li>)}
    </ul>
  );
}

function Table({ head, rows, label }: { head: string[]; rows: string[][][]; label: string }) {
  return (
    // scrolls sideways when the page is narrower than the table; focusable so the keyboard can scroll it
    <div className="lg-table" role="region" aria-label={label} tabIndex={0} style={{ ["--lg-cols" as string]: head.length }}>
      <table>
        <thead><tr>{head.map((h, i) => <th key={i} scope="col">{inline(h)}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>{r.map((c, j) => <td key={j}>{c.map((l, n) => <span key={n} className="lg-line">{inline(l)}</span>)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Toc({ items }: { items: { id: string; text: string }[] }) {
  return (
    <ol className="lg-toc__list">
      {items.map((h) => <li key={h.id}><a href={`#${h.id}`}>{h.text}</a></li>)}
    </ol>
  );
}

export function LegalPage({ doc, path }: { doc: LegalDoc; path: string }) {
  const ids = anchors(doc.body);
  const toc = doc.body.flatMap((b, i) => (b.t === "h2" ? [{ id: ids[i], text: b.text }] : []));
  const labels = tableLabels(doc);
  return (
    <div className="bl lg">
      <header className="lg-hero">
        <nav className="lg-docs" aria-label="Legal">
          <ul>
            {DOCS.map((d) => (
              <li key={d.href}><a href={d.href} aria-current={d.href === path ? "page" : undefined}>{d.name}</a></li>
            ))}
          </ul>
        </nav>
        <h1 className="lg-h1">{doc.title}</h1>
        <p className="lg-date">Last updated: {doc.updated}</p>
      </header>

      <div className="lg-body">
        {toc.length > 2 && (
          <>
            <nav className="lg-toc" aria-label="On this page">
              <p className="lg-toc__h">On this page</p>
              <Toc items={toc} />
            </nav>
            <details className="lg-toc-m">
              <summary>On this page</summary>
              <nav aria-label="On this page"><Toc items={toc} /></nav>
            </details>
          </>
        )}
        <article className="lg-doc">
          {doc.body.map((b, i) => {
            switch (b.t) {
              case "h2": return <h2 key={i} id={ids[i]} className="lg-h2">{inline(b.text)}</h2>;
              case "h3": return <h3 key={i} id={ids[i]} className="lg-h3">{inline(b.text)}</h3>;
              case "h4": return <h4 key={i} id={ids[i]} className="lg-h4">{inline(b.text)}</h4>;
              case "p": return <p key={i} className="lg-p">{inline(b.text)}</p>;
              case "ul": return <List key={i} items={b.items} />;
              case "table": return <Table key={i} head={b.head} rows={b.rows} label={labels[i]} />;
            }
          })}
        </article>
      </div>
    </div>
  );
}
