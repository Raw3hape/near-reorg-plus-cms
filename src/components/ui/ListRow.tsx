import type { ReactNode } from "react";
import { Cell, Row } from "./Grid";
import { TextLink } from "./TextLink";
import type { CardLink } from "./CardShell";
import "./system.css";

// A list entry drawn as one ruled row across the page: icon (--ui-icon) and title on the left (5 of 12), body, who it is for and the link on the right.
// On phones the title row sits over the body. Replaces sx-sol (Solutions). Put the rows in <ListRows> (a <ul>).
export type ListRowProps = { title: string; body?: ReactNode; icon?: ReactNode; meta?: ReactNode; link?: CardLink; id?: string; as?: "h3" | "h4"; reveal?: boolean };

export function ListRow({ title, body, icon, meta, link, id, as: H = "h3", reveal = true }: ListRowProps) {
  return (
    <Row as="li" cols="5fr 7fr" className="ui-lrow" id={id} reveal={reveal}>
      <Cell className="ui-lrow__t">{icon && <span className="ui-lrow__ic" aria-hidden="true">{icon}</span>}<H className="t-h3">{title}</H></Cell>
      <Cell className="ui-lrow__b">
        {body && <p className="t-body">{body}</p>}
        {meta && <p className="ui-lrow__m t-small">{meta}</p>}
        {link && <p className="ui-lrow__a"><TextLink href={link.href} external={link.external} inline>{link.label}{link.external && <span className="ui-sr"> (opens in a new tab)</span>}</TextLink></p>}
      </Cell>
    </Row>
  );
}

export function ListRows({ children, label, className }: { children: ReactNode; label?: string; className?: string }) {
  return <ul className={["ui-lrows", className].filter(Boolean).join(" ")} aria-label={label}>{children}</ul>;
}
