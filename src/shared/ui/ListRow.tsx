import type { ReactNode } from "react";
import { Link } from "react-router";
import { Icon, type IconName } from "./Icon";

/**
 * One tappable row: icon · title + subtitle · trailing (status text or chevron). Group rows in <ListGroup>.
 * Whole row is the target (≥ 44 px). Without `to`/`onClick` it is a plain row.
 */
export function ListRow({ icon, title, sub, trailing, to, onClick, current }: {
  icon?: IconName; title: ReactNode; sub?: ReactNode; trailing?: ReactNode; to?: string; onClick?: () => void; current?: boolean;
}) {
  const body = (
    <>
      {icon && <Icon name={icon} className="lr-ic" />}
      <span className="lr-text"><b>{title}</b>{sub && <small>{sub}</small>}</span>
      {trailing ?? ((to || onClick) && <Icon name="arrow" className="lr-go flip" />)}
    </>
  );
  const cls = `listrow${current ? " current" : ""}`;
  if (to) return <li><Link to={to} className={cls} aria-current={current ? "step" : undefined}>{body}</Link></li>;
  if (onClick) return <li><button type="button" className={cls} onClick={onClick}>{body}</button></li>;
  return <li><div className={cls}>{body}</div></li>;
}

export function ListGroup({ children, label }: { children: ReactNode; label?: string }) {
  return <ul className="listgroup" aria-label={label}>{children}</ul>;
}
