import { vi } from "vitest";

import { CURSOR_TYPE } from "@excalidraw/common";
import { getElementAbsoluteCoords } from "@excalidraw/element";

import { Excalidraw } from "../index";
import { getLinkHandleFromCoords } from "../components/hyperlink/helpers";

import { API } from "./helpers/api";
import { Pointer } from "./helpers/ui";
import { act, fireEvent, GlobalTestState, render, waitFor } from "./test-utils";

import type { Collaborator, ExcalidrawProps, SocketId } from "../types";

describe("laser tool interactions", () => {
  const h = window.h;
  const mouse = new Pointer("mouse");

  it.each(["laser", "annotation"] as const)(
    "opens links while using the %s tool",
    async (tool) => {
      const onLinkOpenSpy = vi.fn();
      const onLinkOpen: NonNullable<ExcalidrawProps["onLinkOpen"]> = (
        ...args
      ) => {
        onLinkOpenSpy(...args);
        args[1].preventDefault();
      };
      await render(<Excalidraw onLinkOpen={onLinkOpen} />);

      const linkedRect = API.createElement({
        type: "rectangle",
        x: 20,
        y: 20,
        width: 120,
        height: 90,
      });
      API.setElements([linkedRect]);
      API.updateElement(linkedRect, {
        link: "https://example.com",
      });

      act(() => {
        h.app.setActiveTool({ type: tool });
      });

      const elementsMap = h.app.scene.getNonDeletedElementsMap();
      const currentRect = API.getElement(linkedRect);
      const [x1, y1, x2, y2] = getElementAbsoluteCoords(
        currentRect,
        elementsMap,
      );
      const [linkX, linkY, linkWidth, linkHeight] = getLinkHandleFromCoords(
        [x1, y1, x2, y2],
        currentRect.angle,
        h.state,
      );
      const iconCenterX = linkX + linkWidth / 2;
      const iconCenterY = linkY + linkHeight / 2;

      mouse.moveTo(iconCenterX, iconCenterY);
      expect(GlobalTestState.interactiveCanvas.style.cursor).toBe(
        CURSOR_TYPE.POINTER,
      );

      mouse.clickAt(iconCenterX, iconCenterY);
      expect(onLinkOpenSpy).toHaveBeenCalledTimes(1);
    },
  );

  it.each(["laser", "annotation"] as const)(
    "activates embeddables on center click while using the %s tool",
    async (tool) => {
      await render(<Excalidraw />);

      const embeddable = API.createElement({
        type: "embeddable",
        x: 40,
        y: 40,
        width: 300,
        height: 180,
      });
      API.setElements([embeddable]);
      API.updateElement(embeddable, {
        link: "https://www.youtube.com/watch?v=gkGMXY0wekg",
      });

      act(() => {
        h.app.setActiveTool({ type: tool });
      });

      const handleIframeLikeCenterClickSpy = vi.spyOn(
        h.app as unknown as {
          handleIframeLikeCenterClick: () => void;
        },
        "handleIframeLikeCenterClick",
      );

      const centerX = embeddable.x + embeddable.width / 2;
      const centerY = embeddable.y + embeddable.height / 2;

      mouse.moveTo(centerX, centerY);
      expect(GlobalTestState.interactiveCanvas.style.cursor).toBe(
        CURSOR_TYPE.POINTER,
      );
      mouse.clickAt(centerX, centerY);

      expect(handleIframeLikeCenterClickSpy).toHaveBeenCalled();

      await waitFor(() => {
        expect(h.state.activeEmbeddable?.element.id).toBe(embeddable.id);
        expect(h.state.activeEmbeddable?.state).toBe("active");
      });

      handleIframeLikeCenterClickSpy.mockRestore();
    },
  );

  it("activates embeddables covered by a higher z-index canvas element", async () => {
    await render(<Excalidraw />);

    const embeddable = API.createElement({
      type: "embeddable",
      x: 40,
      y: 40,
      width: 300,
      height: 180,
    });
    const coveringRectangle = API.createElement({
      type: "rectangle",
      x: 40,
      y: 40,
      width: 300,
      height: 180,
      backgroundColor: "#ff0000",
      fillStyle: "solid",
    });
    API.setElements([embeddable, coveringRectangle]);
    API.updateElement(embeddable, {
      link: "https://www.youtube.com/watch?v=gkGMXY0wekg",
    });

    act(() => {
      h.app.setActiveTool({ type: "laser" });
    });

    const centerX = embeddable.x + embeddable.width / 2;
    const centerY = embeddable.y + embeddable.height / 2;

    mouse.moveTo(centerX, centerY);
    expect(GlobalTestState.interactiveCanvas.style.cursor).toBe(
      CURSOR_TYPE.POINTER,
    );
    mouse.clickAt(centerX, centerY);

    await waitFor(() => {
      expect(h.state.activeEmbeddable?.element.id).toBe(embeddable.id);
      expect(h.state.activeEmbeddable?.state).toBe("active");
    });
  });

  it.each(["laser", "annotation"] as const)(
    "doesn't pan in view mode when the %s tool is active",
    async (tool) => {
      await render(<Excalidraw />);

      API.setAppState({ viewModeEnabled: true });
      act(() => {
        h.app.setActiveTool({ type: tool });
      });

      expect(GlobalTestState.interactiveCanvas.style.cursor).toContain("");

      const initialScrollX = h.state.scrollX;
      const initialScrollY = h.state.scrollY;

      mouse.downAt(100, 100);
      mouse.moveTo(180, 160);
      mouse.upAt(180, 160);

      expect(h.state.scrollX).toBe(initialScrollX);
      expect(h.state.scrollY).toBe(initialScrollY);
      expect(GlobalTestState.interactiveCanvas.style.cursor).toContain("");
    },
  );

  it("keeps mobile annotations persistent and clears them in one action", async () => {
    await render(<Excalidraw UIOptions={{ getFormFactor: () => "phone" }} />);
    fireEvent.resize(window);
    await waitFor(() => expect(h.app.editorInterface.formFactor).toBe("phone"));

    fireEvent.click(
      GlobalTestState.renderResult.container.querySelector(
        ".App-toolbar__extra-tools-trigger--mobile",
      )!,
    );
    fireEvent.click(
      document.querySelector('[data-testid="toolbar-annotation"]')!,
    );

    expect(h.state.activeTool.type).toBe("annotation");

    mouse.downAt(20, 20);
    mouse.moveTo(80, 80);
    mouse.upAt(80, 80);
    mouse.downAt(100, 20);
    mouse.moveTo(160, 80);
    mouse.upAt(160, 80);

    await new Promise((resolve) => setTimeout(resolve, 1100));

    expect(h.app.laserTrails.annotationTrail.pastTrailsCount).toBe(2);
    expect(h.app.laserTrails.localTrail.pastTrailsCount).toBe(0);
    expect(h.elements).toHaveLength(0);

    fireEvent.click(
      GlobalTestState.renderResult.container.querySelector(
        ".App-toolbar__extra-tools-trigger--mobile",
      )!,
    );
    fireEvent.click(
      document.querySelector('[data-testid="clear-annotations"]')!,
    );

    expect(h.app.laserTrails.annotationTrail.pastTrailsCount).toBe(0);
    expect(h.state.activeTool.type).toBe("annotation");
  });

  it.each([
    ["laser", "laser"],
    ["annotation", "pointer"],
  ] as const)(
    "broadcasts the %s tool as a %s collaborator pointer",
    async (tool, pointerTool) => {
      const onPointerUpdate = vi.fn();
      await render(<Excalidraw onPointerUpdate={onPointerUpdate} />);

      act(() => {
        h.app.setActiveTool({ type: tool });
      });
      mouse.moveTo(40, 40);

      expect(onPointerUpdate).toHaveBeenLastCalledWith(
        expect.objectContaining({
          pointer: expect.objectContaining({ tool: pointerTool }),
        }),
      );
    },
  );

  it("keeps the default laser trail separate and fading", async () => {
    await render(<Excalidraw />);

    act(() => {
      h.app.setActiveTool({ type: "laser" });
    });

    mouse.downAt(20, 20);
    mouse.moveTo(80, 80);
    mouse.upAt(80, 80);

    expect(h.app.laserTrails.localTrail.getCurrentTrail()).toBeUndefined();
    expect(h.app.laserTrails.localTrail.pastTrailsCount).toBe(1);
    expect(h.app.laserTrails.annotationTrail.pastTrailsCount).toBe(0);

    await waitFor(
      () => {
        expect(h.app.laserTrails.localTrail.pastTrailsCount).toBe(0);
      },
      { timeout: 2000 },
    );
  });

  it("cleans up remote laser trails when the last collaborator leaves", async () => {
    await render(<Excalidraw />);

    const socketId = "socket-id" as SocketId;
    const collaborators = new Map<SocketId, Collaborator>([
      [
        socketId,
        {
          pointer: {
            x: 10,
            y: 10,
            tool: "laser",
          },
          button: "down",
        },
      ],
    ]);
    const svgLayer = document.querySelector(".SVGLayer svg")!;

    act(() => {
      h.app.updateScene({ collaborators });
    });

    expect(svgLayer.querySelectorAll("path")).toHaveLength(1);

    act(() => {
      h.app.updateScene({ collaborators: new Map() });
    });

    expect(svgLayer.querySelectorAll("path")).toHaveLength(0);
  });
});

describe("iframe-like element hit testing outside frame bounds", () => {
  const h = window.h;
  const mouse = new Pointer("mouse");
  const iframeLikeTypes = ["embeddable", "iframe"] as const;

  const addFramedIframeLikeElement = (type: typeof iframeLikeTypes[number]) => {
    const frame = API.createElement({
      type: "frame",
      x: 40,
      y: 40,
      width: 100,
      height: 180,
    });
    const iframeLikeElement = API.createElement({
      type,
      x: 80,
      y: 40,
      width: 300,
      height: 180,
      frameId: frame.id,
    });
    API.setElements([frame, iframeLikeElement]);
    if (type === "embeddable") {
      API.updateElement(iframeLikeElement, {
        link: "https://www.youtube.com/watch?v=gkGMXY0wekg",
      });
    }

    return { frame, iframeLikeElement };
  };

  it.each(iframeLikeTypes)(
    "activates the visible part of a %s outside its frame",
    async (type) => {
      await render(<Excalidraw />);
      const { frame, iframeLikeElement } = addFramedIframeLikeElement(type);

      act(() => {
        h.app.setActiveTool({ type: "laser" });
      });

      const centerX = iframeLikeElement.x + iframeLikeElement.width / 2;
      const centerY = iframeLikeElement.y + iframeLikeElement.height / 2;
      expect(centerX).toBeGreaterThan(frame.x + frame.width);

      mouse.moveTo(centerX, centerY);
      expect(GlobalTestState.interactiveCanvas.style.cursor).toBe(
        CURSOR_TYPE.POINTER,
      );
      mouse.clickAt(centerX, centerY);

      await waitFor(() => {
        expect(h.state.activeEmbeddable?.element.id).toBe(iframeLikeElement.id);
        expect(h.state.activeEmbeddable?.state).toBe("active");
      });
    },
  );

  it.each(iframeLikeTypes)(
    "drags a %s from its visible part outside its frame",
    async (type) => {
      await render(<Excalidraw />);
      const { frame, iframeLikeElement } = addFramedIframeLikeElement(type);
      const startX = frame.x + frame.width + 20;
      const startY = iframeLikeElement.y + iframeLikeElement.height / 2;
      const initialX = iframeLikeElement.x;
      const initialY = iframeLikeElement.y;

      mouse.moveTo(startX, startY);
      mouse.downAt(startX, startY);
      mouse.moveTo(startX + 30, startY + 20);
      mouse.upAt(startX + 30, startY + 20);

      const draggedElement = API.getElement(iframeLikeElement);
      expect(draggedElement.x).toBe(initialX + 30);
      expect(draggedElement.y).toBe(initialY + 20);
    },
  );
});
