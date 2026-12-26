import { dayKey } from "../../domain/journey";
import { useApp } from "../../store";
import { useT } from "../../shared/i18n";
import { toast } from "../../shared/ui/toast";

/** Export / import the progress file (Settings and the Me page's "saved on this device" card). */
export function useBackup() {
  const t = useT();
  const exportData = useApp((s) => s.exportData);
  const importData = useApp((s) => s.importData);
  const doExport = () => {
    const blob = new Blob([exportData()], { type: "application/json" });
    const u = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = u; a.download = `deutschpfad-progress-${dayKey()}.json`; a.click();
    URL.revokeObjectURL(u);
  };
  const doImport = async (f: File | undefined) => {
    if (!f) return;
    try { importData(JSON.parse(await f.text())); toast(t.imported); } catch { toast(t.importFailed); }
  };
  return { doExport, doImport };
}
