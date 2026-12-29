import { useEffect } from "react";
import { isTimedPage, stretchSeconds } from "../domain/studyClock";
import { useApp } from "../store";

/** Adds the time spent on a learning page when the learner leaves it or hides the tab. */
export function useStudyClock(pathname: string) {
  const timed = isTimedPage(pathname);
  useEffect(() => {
    if (!timed) return;
    let start: number | null = document.hidden ? null : Date.now();
    const stop = () => {
      if (start == null) return;
      const seconds = stretchSeconds(start, Date.now());
      start = null;
      if (seconds) useApp.getState().logStudy(seconds);
    };
    const onVisibility = () => { if (document.hidden) stop(); else start = Date.now(); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => { document.removeEventListener("visibilitychange", onVisibility); stop(); };
  }, [timed, pathname]);
}
