import type { ReactNode } from "react";
import { Link } from "react-router";
import { Icon } from "./Icon";

/** "‹ Back to …" — always visible at the top of sub-pages so nobody gets stuck. */
export const BackLink = ({ to, label }: { to: string; label: ReactNode }) => (
  <Link className="backbtn" to={to}><Icon name="back" className="flip-rtl" /> {label}</Link>
);
