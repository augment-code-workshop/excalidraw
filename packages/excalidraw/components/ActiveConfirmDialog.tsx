import { actionClearCanvas } from "../actions";
import { actionDeleteSelected } from "../actions/actionDeleteSelected";
import { useAtom } from "../editor-jotai";
import { t } from "../i18n";

import { useExcalidrawActionManager } from "./App";
import ConfirmDialog from "./ConfirmDialog";
import { activeConfirmDialogAtom } from "./ActiveConfirmDialogState";

export { activeConfirmDialogAtom } from "./ActiveConfirmDialogState";

export const ActiveConfirmDialog = () => {
  const [activeConfirmDialog, setActiveConfirmDialog] = useAtom(
    activeConfirmDialogAtom,
  );
  const actionManager = useExcalidrawActionManager();

  if (!activeConfirmDialog) {
    return null;
  }

  if (activeConfirmDialog === "deleteSelection") {
    return (
      <ConfirmDialog
        onConfirm={() => {
          actionManager.executeAction(actionDeleteSelected, "ui", {
            confirmed: true,
          });
          setActiveConfirmDialog(null);
        }}
        onCancel={() => setActiveConfirmDialog(null)}
        title={t("deleteSelectionDialog.title")}
      >
        <p className="clear-canvas__content">{t("alerts.deleteSelection")}</p>
      </ConfirmDialog>
    );
  }

  if (activeConfirmDialog === "clearCanvas") {
    return (
      <ConfirmDialog
        onConfirm={() => {
          actionManager.executeAction(actionClearCanvas);
          setActiveConfirmDialog(null);
        }}
        onCancel={() => setActiveConfirmDialog(null)}
        title={t("clearCanvasDialog.title")}
      >
        <p className="clear-canvas__content"> {t("alerts.clearReset")}</p>
      </ConfirmDialog>
    );
  }

  return null;
};
