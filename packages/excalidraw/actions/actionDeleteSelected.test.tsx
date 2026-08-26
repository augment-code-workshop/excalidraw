import React from "react";

import { KEYS } from "@excalidraw/common";

import { Excalidraw } from "../index";
import { API } from "../tests/helpers/api";
import { Keyboard } from "../tests/helpers/ui";
import { act, assertElements, fireEvent, render } from "../tests/test-utils";

import { actionDeleteSelected } from "./actionDeleteSelected";

const { h } = window;

const executeConfirmedDelete = () => {
  h.app.actionManager.executeAction(actionDeleteSelected, "api", {
    confirmed: true,
  });
};

const getConfirmDialog = () => document.querySelector(".confirm-dialog");

const clickConfirmDialogButton = (label: "Cancel" | "Confirm") => {
  const confirmDialog = getConfirmDialog();
  expect(confirmDialog).not.toBe(null);
  fireEvent.click(confirmDialog!.querySelector(`[aria-label="${label}"]`)!);
};

describe("delete selection confirmation", () => {
  beforeEach(async () => {
    await render(<Excalidraw handleKeyboardGlobally />);
  });

  it("deletes a single simple element immediately", () => {
    const rectangle = API.createElement({ type: "rectangle" });
    API.setElements([rectangle]);
    API.setSelectedElements([rectangle]);

    Keyboard.keyDown(KEYS.DELETE);

    expect(getConfirmDialog()).toBe(null);
    expect(h.elements[0].isDeleted).toBe(true);
  });

  it.each([KEYS.DELETE, KEYS.BACKSPACE])(
    "confirms a multi-element selection deleted with %s",
    (key) => {
      const rectangles = [
        API.createElement({ type: "rectangle" }),
        API.createElement({ type: "rectangle" }),
      ];
      API.setElements(rectangles);
      API.setSelectedElements(rectangles);

      Keyboard.keyDown(key);

      expect(getConfirmDialog()).not.toBe(null);
      expect(API.getSelectedElements()).toHaveLength(2);
      expect(h.elements.every((element) => !element.isDeleted)).toBe(true);

      clickConfirmDialogButton("Cancel");

      expect(getConfirmDialog()).toBe(null);
      expect(API.getSelectedElements()).toHaveLength(2);
      expect(h.elements.every((element) => !element.isDeleted)).toBe(true);

      Keyboard.keyDown(key);
      clickConfirmDialogButton("Confirm");

      expect(getConfirmDialog()).toBe(null);
      expect(API.getSelectedElements()).toHaveLength(0);
      expect(h.elements.every((element) => element.isDeleted)).toBe(true);
    },
  );

  it("confirms deleting a selected frame and preserves its children", () => {
    const frame = API.createElement({ type: "frame" });
    const child = API.createElement({ type: "rectangle", frameId: frame.id });
    API.setElements([frame, child]);
    API.setSelectedElements([frame]);

    Keyboard.keyDown(KEYS.BACKSPACE);
    clickConfirmDialogButton("Cancel");

    expect(API.getSelectedElements()).toEqual([frame]);
    expect(h.elements.every((element) => !element.isDeleted)).toBe(true);

    Keyboard.keyDown(KEYS.BACKSPACE);
    clickConfirmDialogButton("Confirm");

    assertElements(h.elements, [
      { id: frame.id, isDeleted: true },
      { id: child.id, isDeleted: false, selected: true },
    ]);
  });

  it("confirms deletion from the trash action", () => {
    const rectangles = [
      API.createElement({ type: "rectangle" }),
      API.createElement({ type: "rectangle" }),
    ];
    API.setElements(rectangles);
    API.setSelectedElements(rectangles);

    const trashButton = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Delete"]',
    );
    expect(trashButton).not.toBe(null);

    fireEvent.click(trashButton!);
    clickConfirmDialogButton("Cancel");

    expect(API.getSelectedElements()).toHaveLength(2);
    expect(h.elements.every((element) => !element.isDeleted)).toBe(true);

    fireEvent.click(trashButton!);
    clickConfirmDialogButton("Confirm");

    expect(API.getSelectedElements()).toHaveLength(0);
    expect(h.elements.every((element) => element.isDeleted)).toBe(true);
  });
});

describe("deleting selected elements when frame selected should keep children + select them", () => {
  beforeEach(async () => {
    await render(<Excalidraw />);
  });

  it("frame only", async () => {
    const f1 = API.createElement({
      type: "frame",
    });

    const r1 = API.createElement({
      type: "rectangle",
      frameId: f1.id,
    });

    API.setElements([f1, r1]);

    API.setSelectedElements([f1]);

    act(() => {
      executeConfirmedDelete();
    });

    assertElements(h.elements, [
      { id: f1.id, isDeleted: true },
      { id: r1.id, isDeleted: false, selected: true },
    ]);
  });

  it("frame + text container (text's frameId set)", async () => {
    const f1 = API.createElement({
      type: "frame",
    });

    const r1 = API.createElement({
      type: "rectangle",
      frameId: f1.id,
    });

    const t1 = API.createElement({
      type: "text",
      width: 200,
      height: 100,
      fontSize: 20,
      containerId: r1.id,
      frameId: f1.id,
    });

    h.app.scene.mutateElement(r1, {
      boundElements: [{ type: "text", id: t1.id }],
    });

    API.setElements([f1, r1, t1]);

    API.setSelectedElements([f1]);

    act(() => {
      executeConfirmedDelete();
    });

    assertElements(h.elements, [
      { id: f1.id, isDeleted: true },
      { id: r1.id, isDeleted: false, selected: true },
      { id: t1.id, isDeleted: false },
    ]);
  });

  it("frame + text container (text's frameId not set)", async () => {
    const f1 = API.createElement({
      type: "frame",
    });

    const r1 = API.createElement({
      type: "rectangle",
      frameId: f1.id,
    });

    const t1 = API.createElement({
      type: "text",
      width: 200,
      height: 100,
      fontSize: 20,
      containerId: r1.id,
      frameId: null,
    });

    h.app.scene.mutateElement(r1, {
      boundElements: [{ type: "text", id: t1.id }],
    });

    API.setElements([f1, r1, t1]);

    API.setSelectedElements([f1]);

    act(() => {
      executeConfirmedDelete();
    });

    assertElements(h.elements, [
      { id: f1.id, isDeleted: true },
      { id: r1.id, isDeleted: false, selected: true },
      { id: t1.id, isDeleted: false },
    ]);
  });

  it("frame + text container (text selected too)", async () => {
    const f1 = API.createElement({
      type: "frame",
    });

    const r1 = API.createElement({
      type: "rectangle",
      frameId: f1.id,
    });

    const t1 = API.createElement({
      type: "text",
      width: 200,
      height: 100,
      fontSize: 20,
      containerId: r1.id,
      frameId: null,
    });

    h.app.scene.mutateElement(r1, {
      boundElements: [{ type: "text", id: t1.id }],
    });

    API.setElements([f1, r1, t1]);

    API.setSelectedElements([f1, t1]);

    act(() => {
      executeConfirmedDelete();
    });

    assertElements(h.elements, [
      { id: f1.id, isDeleted: true },
      { id: r1.id, isDeleted: false, selected: true },
      { id: t1.id, isDeleted: false },
    ]);
  });

  it("frame + labeled arrow", async () => {
    const f1 = API.createElement({
      type: "frame",
    });

    const a1 = API.createElement({
      type: "arrow",
      frameId: f1.id,
    });

    const t1 = API.createElement({
      type: "text",
      width: 200,
      height: 100,
      fontSize: 20,
      containerId: a1.id,
      frameId: null,
    });

    h.app.scene.mutateElement(a1, {
      boundElements: [{ type: "text", id: t1.id }],
    });

    API.setElements([f1, a1, t1]);

    API.setSelectedElements([f1, t1]);

    act(() => {
      executeConfirmedDelete();
    });

    assertElements(h.elements, [
      { id: f1.id, isDeleted: true },
      { id: a1.id, isDeleted: false, selected: true },
      { id: t1.id, isDeleted: false },
    ]);
  });

  it("frame + children selected", async () => {
    const f1 = API.createElement({
      type: "frame",
    });
    const r1 = API.createElement({
      type: "rectangle",
      frameId: f1.id,
    });
    API.setElements([f1, r1]);

    API.setSelectedElements([f1, r1]);

    act(() => {
      executeConfirmedDelete();
    });

    assertElements(h.elements, [
      { id: f1.id, isDeleted: true },
      { id: r1.id, isDeleted: false, selected: true },
    ]);
  });
});
