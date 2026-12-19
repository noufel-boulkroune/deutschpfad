import { create } from "zustand";

const useToast = create<{ msg: string; n: number }>(() => ({ msg: "", n: 0 }));
let timer: ReturnType<typeof setTimeout> | undefined;

export function toast(msg: string) {
  useToast.setState((s) => ({ msg, n: s.n + 1 }));
  clearTimeout(timer);
  timer = setTimeout(() => useToast.setState({ msg: "" }), 2600);
}

export function Toaster() {
  const msg = useToast((s) => s.msg);
  return <div id="toast" role="status" aria-live="polite" className={msg ? "show" : ""}>{msg}</div>;
}
