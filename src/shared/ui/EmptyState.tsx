import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

/** Calm empty screen: icon, one line of what this place is for, optional action ("No mistakes yet — nice!"). */
export function EmptyState({ icon = "done", title, text, action }: { icon?: IconName; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <Icon name={icon} />
      <h3>{title}</h3>
      {text && <p className="muted">{text}</p>}
      {action}
    </div>
  );
}
