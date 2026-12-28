import type { ReactNode } from "react";
import { Link } from "react-router";
import { Icon, type IconName } from "./Icon";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "destructive";
export type ButtonSize = "sm" | "md" | "lg";

type Common = { variant?: ButtonVariant; size?: ButtonSize; icon?: IconName; iconEnd?: IconName; children: ReactNode; className?: string };
type AsButton = Common & { to?: undefined; onClick?: () => void; type?: "button" | "submit"; disabled?: boolean; "aria-label"?: string };
type AsLink = Common & { to: string; onClick?: () => void };

const cls = (variant: ButtonVariant, size: ButtonSize, extra = "") =>
  ["btn", { primary: "", secondary: "secondary", ghost: "ghost", destructive: "bad" }[variant], { sm: "small", md: "", lg: "big" }[size], extra]
    .filter(Boolean).join(" ");

/**
 * The one button of the design system. Primary = green (one per screen), secondary = quiet fill,
 * ghost = outline, destructive = red. `lg` is the full-width main action; `to` renders a link.
 */
export function Button(props: AsButton | AsLink) {
  const { variant = "primary", size = "md", icon, iconEnd, children, className } = props;
  const inner = <>{icon && <Icon name={icon} />}{children}{iconEnd && <Icon name={iconEnd} className="flip" />}</>;
  if (props.to !== undefined) return <Link to={props.to} className={cls(variant, size, className)} onClick={props.onClick}>{inner}</Link>;
  return (
    <button type={props.type ?? "button"} className={cls(variant, size, className)} onClick={props.onClick} disabled={props.disabled} aria-label={props["aria-label"]}>
      {inner}
    </button>
  );
}
