import type { ReactNode } from "react";
import { Icon } from "./Icon";

/** Page title + one short line telling the learner what to do here. */
export function PageIntro({ title, hint, children }: { title: ReactNode; hint: string; children?: ReactNode }) {
  return (
    <div className="pageintro">
      <div className="row between">
        <h1>{title}</h1>
        {children}
      </div>
      <p className="hint"><Icon name="info" /> {hint}</p>
    </div>
  );
}
