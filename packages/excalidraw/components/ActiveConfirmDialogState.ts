import { atom } from "../editor-jotai";

export type ActiveConfirmDialogName = "clearCanvas" | "deleteSelection";

export const activeConfirmDialogAtom = atom<ActiveConfirmDialogName | null>(
  null,
);
