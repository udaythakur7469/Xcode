import * as React from "react";
import { useRef, useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from "framer-motion";
import { Maximize, Menu, Minimize, RotateCcw, X } from "lucide-react";

const getKey = (dialogType: string, field: string) =>
  `fd_${dialogType}_${field}`;

const load = <T,>(dialogType: string, field: string, fallback: T): T => {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = sessionStorage.getItem(getKey(dialogType, field));
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const save = (dialogType: string, field: string, value: unknown) => {
  try {
    sessionStorage.setItem(getKey(dialogType, field), JSON.stringify(value));
  } catch {}
};

const clear = (dialogType: string, field: string) => {
  try {
    sessionStorage.removeItem(getKey(dialogType, field));
  } catch {}
};

interface FloatingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
  title?: React.ReactNode;
  dialogType: string;
  defaultSize?: { width: number; height: number };
  defaultPosition?: { x: number; y: number };
  enableReset?: boolean;
  enableMaximize?: boolean;
  enableSidebar?: boolean;
  sidebarContent?: React.ReactNode;
  defaultSidebarWidth?: number;
  forceSidebarClosed?: boolean;
  // Renders as a full-cover layer over the ENTIRE dialog body — sidebar
  // and main content together, same size/position as the dialog itself.
  // Used by Text Search / Node Search, which need to take over the whole
  // AI chat dialog rather than just its content pane. A render-prop
  // (rather than a plain node) since Maximize/Reset are private state
  // inside this component — this is the only way for the overlay's own
  // header buttons to actually trigger the dialog's real
  // maximize/restore/reset behavior instead of being decorative.
  overlayContent?: (controls: FloatingDialogOverlayControls) => React.ReactNode;
  // overlayContent is a function reference, which is always truthy
  // regardless of what it currently renders, so its mere presence can't
  // be used to decide whether to mount the (pointer-event-capturing)
  // overlay wrapper — that would silently block clicks to the chat
  // underneath whenever no panel is open. This must be explicit.
  overlayVisible?: boolean;
}

export interface FloatingDialogOverlayControls {
  isMaximized: boolean;
  onMaximize: () => void;
  onReset: () => void;
  // Closes the whole AI chat dialog — identical to the dialog's own header
  // X (both are literally () => onOpenChange(false)). Exposed because the
  // search panels cover the entire dialog including its real header while
  // open, making the real X physically unreachable — this gives the
  // search panel header a distinct "close everything" control alongside
  // its own "back to chat" one.
  onCloseDialog: () => void;
}

const FloatingDialog: React.FC<FloatingDialogProps> = ({
  open,
  onOpenChange,
  children,
  title,
  dialogType,
  defaultSize = { width: 600, height: 400 },
  defaultPosition = { x: 100, y: 100 },
  enableReset = false,
  enableMaximize = false,
  enableSidebar,
  sidebarContent,
  forceSidebarClosed = false,
  overlayContent,
  overlayVisible = false,
}) => {
  // The AI chat has its own larger layout. Its storage keys are versioned so a
  // size saved by the old design does not override the new default.
  const isAIChat = dialogType === "AIChat";
  const storageKey = isAIChat ? "AIChat_v2" : dialogType;
  const fittedDefaultSize = () =>
    isAIChat && typeof window !== "undefined"
      ? {
          width: Math.min(defaultSize.width, window.innerWidth * 0.94),
          height: Math.min(defaultSize.height, window.innerHeight * 0.9),
        }
      : defaultSize;
  const sidebarPercentFor = (width: number) =>
    isAIChat ? Math.min(70, (264 / width) * 100) : 31.1;
  const isNarrow = () =>
    typeof window !== "undefined" && window.innerWidth < 640;

  const [size, setSize] = useState(() =>
    load(storageKey, "size", fittedDefaultSize()),
  );
  const [isResizing, setIsResizing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [resizeDirection, setResizeDirection] = useState("");
  const [isMaximized, setIsMaximized] = useState(() =>
    load(storageKey, "isMaximized", false),
  );
  const [isSidebarOpen, setIsSidebarOpen] = useState(() =>
    isAIChat && isNarrow() ? false : enableSidebar,
  );
  const [sidebarWidthPercent, setSidebarWidthPercent] = useState(() =>
    sidebarPercentFor(size.width),
  );
  const userResizedSidebar = useRef(false);
  const [isResizingSidebar, setIsResizingSidebar] = useState(false);
  const [preMaximizeState, setPreMaximizeState] = useState<{
    size: { width: number; height: number };
    position: { x: number; y: number };
  } | null>(null);
  const [position, setPosition] = useState(() => {
    if (typeof window === "undefined") return defaultPosition;

    const saved = load<{ x: number; y: number } | null>(
      storageKey,
      "position",
      null,
    );
    if (saved) return saved;

    if (dialogType === "CommandBar") {
      return {
        x: Math.max(0, window.innerWidth / 2 - defaultSize.width / 2),
        y: Math.max(0, window.innerHeight / 2 - defaultSize.height / 2 - 100),
      };
    }

    const fitted = fittedDefaultSize();
    return {
      x: Math.max(0, window.innerWidth / 2 - fitted.width / 2),
      y: Math.max(0, window.innerHeight / 2 - fitted.height / 2),
    };
  });

  const dialogRef = useRef<HTMLDivElement>(null);
  const startPos = useRef({ x: 0, y: 0 });
  const startSize = useRef({ width: 0, height: 0 });
  const startPosition = useRef({ x: 0, y: 0 });
  const dragOffset = useRef({ x: 0, y: 0 });
  const sidebarResizeStart = useRef({ x: 0, widthPercent: 0 });

  const savedSidebarWidthPercent = useRef(sidebarWidthPercent);

  // Keep the AI chat sidebar at a fixed pixel width until the user drags it
  useEffect(() => {
    if (!isAIChat || userResizedSidebar.current) return;
    const percent = sidebarPercentFor(size.width);
    savedSidebarWidthPercent.current = percent;
    setSidebarWidthPercent(percent);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.width]);

  // Lock the page's own scroll while this dialog is open.
  //
  // Why this is more than `body { overflow: hidden }`:
  //  1. globals.css gives BOTH <html> and <body> `overflow-y: scroll`, so
  //     locking body alone leaves <html> scrollable — lock both.
  //  2. React attaches wheel/touch listeners as *passive*, so calling
  //     preventDefault() in an onWheel prop is silently ignored. A native
  //     non-passive listener is the only thing that can actually cancel
  //     the scroll.
  //  3. Wheel events inside the dialog must still scroll the dialog's own
  //     scrollable areas (chat list, sidebar, search results). We only cancel
  //     the event if nothing between the target and the dialog can consume it
  //     (this also stops "scroll chaining" at the top/bottom edge of a list
  //     from leaking through to the page).
  useEffect(() => {
    if (!open) return;

    const html = document.documentElement;
    const body = document.body;
    const scrollbarWidth = window.innerWidth - html.clientWidth;
    const original = {
      htmlOverflow: html.style.overflow,
      bodyOverflow: body.style.overflow,
      bodyPaddingRight: body.style.paddingRight,
    };

    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`;
    }

    const canConsumeScroll = (el: HTMLElement, dx: number, dy: number) => {
      const style = getComputedStyle(el);
      const scrollableY =
        /(auto|scroll)/.test(style.overflowY) &&
        el.scrollHeight > el.clientHeight;
      const scrollableX =
        /(auto|scroll)/.test(style.overflowX) &&
        el.scrollWidth > el.clientWidth;
      if (scrollableY && dy !== 0) {
        if (dy < 0 && el.scrollTop > 0) return true;
        if (dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1)
          return true;
      }
      if (scrollableX && dx !== 0) {
        if (dx < 0 && el.scrollLeft > 0) return true;
        if (dx > 0 && el.scrollLeft + el.clientWidth < el.scrollWidth - 1)
          return true;
      }
      return false;
    };

    // Radix dropdowns / alert dialogs open from inside this dialog are
    // portaled to <body>, i.e. outside dialogRef — they must stay scrollable.
    const PORTAL_SELECTOR =
      '[role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"], [data-radix-popper-content-wrapper]';

    // Walks from `target` up to `stopAt`, true if any ancestor can scroll.
    const someAncestorScrolls = (
      target: HTMLElement,
      stopAt: HTMLElement | null,
      dx: number,
      dy: number,
    ) => {
      let el: HTMLElement | null = target;
      while (el && el !== stopAt && el !== document.body) {
        if (canConsumeScroll(el, dx, dy)) return true;
        el = el.parentElement;
      }
      return false;
    };

    const guardWheel = (e: WheelEvent) => {
      const dialog = dialogRef.current;
      const target = e.target as HTMLElement | null;
      if (!dialog || !target) return;

      if (!dialog.contains(target)) {
        // Portaled UI (menus, confirm dialogs): scroll only its own content.
        if (target.closest(PORTAL_SELECTOR)) {
          if (!someAncestorScrolls(target, null, e.deltaX, e.deltaY))
            e.preventDefault();
          return;
        }
        // The blurred backdrop → never scroll the page.
        e.preventDefault();
        return;
      }
      // Panels that handle wheel themselves (e.g. node-tree zoom) opt out.
      if (target.closest("[data-wheel-owner]")) return;
      // Inside the dialog → allow only if some ancestor can actually scroll.
      if (!someAncestorScrolls(target, dialog, e.deltaX, e.deltaY))
        e.preventDefault();
    };

    let lastTouchY = 0;
    const onTouchStart = (e: TouchEvent) => {
      lastTouchY = e.touches[0]?.clientY ?? 0;
    };
    const guardTouch = (e: TouchEvent) => {
      const dialog = dialogRef.current;
      const target = e.target as HTMLElement | null;
      if (!dialog || !target) return;
      const y = e.touches[0]?.clientY ?? lastTouchY;
      const dy = lastTouchY - y;
      lastTouchY = y;

      if (!dialog.contains(target)) {
        if (target.closest(PORTAL_SELECTOR)) {
          if (!someAncestorScrolls(target, null, 0, dy)) e.preventDefault();
          return;
        }
        e.preventDefault();
        return;
      }
      if (target.closest("[data-wheel-owner]")) return;
      if (!someAncestorScrolls(target, dialog, 0, dy)) e.preventDefault();
    };

    document.addEventListener("wheel", guardWheel, {
      passive: false,
      capture: true,
    });
    document.addEventListener("touchstart", onTouchStart, {
      passive: true,
      capture: true,
    });
    document.addEventListener("touchmove", guardTouch, {
      passive: false,
      capture: true,
    });

    return () => {
      document.removeEventListener("wheel", guardWheel, { capture: true });
      document.removeEventListener("touchstart", onTouchStart, {
        capture: true,
      });
      document.removeEventListener("touchmove", guardTouch, { capture: true });
      html.style.overflow = original.htmlOverflow;
      body.style.overflow = original.bodyOverflow;
      body.style.paddingRight = original.bodyPaddingRight;
    };
  }, [open]);

  // Motion values for smooth animation
  const motionX = useMotionValue(position.x);
  const motionY = useMotionValue(position.y);
  const motionWidth = useMotionValue(size.width);
  const motionHeight = useMotionValue(size.height);

  // Motion value for sidebar width (in percentage)
  const motionSidebarWidthPercent = useMotionValue(
    enableSidebar && isSidebarOpen ? sidebarWidthPercent : 0,
  );

  // Sync motion value when sidebar should be open initially
  useEffect(() => {
    if (enableSidebar && isSidebarOpen && !forceSidebarClosed) {
      motionSidebarWidthPercent.set(sidebarWidthPercent);
    }
  }, [enableSidebar, motionSidebarWidthPercent, sidebarWidthPercent]);

  useEffect(() => {
    if (forceSidebarClosed) {
      // Save the current width before collapsing
      savedSidebarWidthPercent.current = sidebarWidthPercent;
      // Animate to 0 using the spring
      motionSidebarWidthPercent.set(0);
      // Delay the DOM removal so the animation can play
      setTimeout(() => setIsSidebarOpen(false), 300);
    } else if (!(isAIChat && isNarrow())) {
      // Restore: open sidebar and animate back to saved width
      setIsSidebarOpen(true);
      requestAnimationFrame(() => {
        motionSidebarWidthPercent.set(savedSidebarWidthPercent.current);
        setSidebarWidthPercent(savedSidebarWidthPercent.current);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forceSidebarClosed]);

  // Spring configuration for smooth animation
  const springConfig = { stiffness: 300, damping: 30 };
  const springX = useSpring(motionX, springConfig);
  const springY = useSpring(motionY, springConfig);
  const springWidth = useSpring(motionWidth, springConfig);
  const springHeight = useSpring(motionHeight, springConfig);
  const springSidebarWidthPercent = useSpring(
    motionSidebarWidthPercent,
    springConfig,
  );

  // Calculate actual sidebar width in pixels from percentage
  const springSidebarWidthPx = useTransform(
    [springWidth, springSidebarWidthPercent],
    ([w, p]) => (w * p) / 100,
  );

  // Update motion values when position or size changes
  useEffect(() => {
    motionX.set(position.x);
    motionY.set(position.y);
  }, [position.x, position.y, motionX, motionY]);

  useEffect(() => {
    motionWidth.set(size.width);
    motionHeight.set(size.height);
  }, [size.width, size.height, motionWidth, motionHeight]);

  // Persist to sessionStorage — survives reload, clears on tab close
  useEffect(() => {
    save(storageKey, "size", size);
  }, [storageKey, size]);
  useEffect(() => {
    save(storageKey, "position", position);
  }, [storageKey, position]);
  useEffect(() => {
    save(storageKey, "isMaximized", isMaximized);
  }, [storageKey, isMaximized]);

  // Boundary-aware position setter
  const setBoundaryPosition = useCallback(
    (newPos: { x: number; y: number }) => {
      if (typeof window === "undefined") {
        setPosition(newPos);
        return;
      }

      const maxX = Math.max(50, window.innerWidth - size.width);
      const maxY = Math.max(50, window.innerHeight - size.height);

      setPosition({
        x: Math.max(0, Math.min(newPos.x, maxX)),
        y: Math.max(0, Math.min(newPos.y, maxY)),
      });
    },
    [size.width, size.height],
  );

  // Reposition dialog when window is resized - AUTO RECENTER
  const repositionOnResize = useCallback(() => {
    if (typeof window === "undefined") return;

    // Constrain size to fit within window
    const newSize = {
      width: Math.min(size.width, window.innerWidth - 100),
      height: Math.min(size.height, window.innerHeight - 100),
    };
    setSize(newSize);

    // Recenter the dialog based on dialogType
    const yOffset = dialogType === "CommandBar" ? -100 : 0;
    const centeredPosition = {
      x: Math.max(0, window.innerWidth / 2 - newSize.width / 2),
      y: Math.max(0, window.innerHeight / 2 - newSize.height / 2 + yOffset),
    };

    setPosition(centeredPosition);
  }, [size.width, size.height, dialogType]);

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (isResizingSidebar) {
        if (forceSidebarClosed) return;
        const deltaX = e.clientX - sidebarResizeStart.current.x;
        const deltaPercent = (deltaX / size.width) * 100;
        const newPercent = Math.max(
          15,
          Math.min(100, sidebarResizeStart.current.widthPercent + deltaPercent),
        );

        // During manual resize, update both motion value and state instantly (no spring)
        userResizedSidebar.current = true;
        setSidebarWidthPercent(newPercent);
        savedSidebarWidthPercent.current = newPercent;
        motionSidebarWidthPercent.set(newPercent);
      } else if (isResizing) {
        const deltaX = e.clientX - startPos.current.x;
        const deltaY = e.clientY - startPos.current.y;

        let newWidth = startSize.current.width;
        let newHeight = startSize.current.height;
        let newX = startPosition.current.x;
        let newY = startPosition.current.y;

        if (resizeDirection.includes("right")) {
          newWidth = Math.max(300, startSize.current.width + deltaX);
        }
        if (resizeDirection.includes("left")) {
          newWidth = Math.max(300, startSize.current.width - deltaX);
          newX = startPosition.current.x + deltaX;
        }
        if (resizeDirection.includes("bottom")) {
          newHeight = Math.max(200, startSize.current.height + deltaY);
        }
        if (resizeDirection.includes("top")) {
          newHeight = Math.max(200, startSize.current.height - deltaY);
          newY = startPosition.current.y + deltaY;
        }

        setSize({ width: newWidth, height: newHeight });

        if (
          resizeDirection.includes("left") ||
          resizeDirection.includes("top")
        ) {
          setBoundaryPosition({ x: newX, y: newY });
        }
      } else if (isDragging) {
        const newX = e.clientX - dragOffset.current.x;
        const newY = e.clientY - dragOffset.current.y;
        setBoundaryPosition({ x: newX, y: newY });
      }
    },
    [
      isResizing,
      isDragging,
      isResizingSidebar,
      forceSidebarClosed,
      resizeDirection,
      setBoundaryPosition,
      size.width,
      motionSidebarWidthPercent,
    ],
  );

  const handleMouseUp = useCallback(() => {
    setIsResizing(false);
    setIsDragging(false);
    setIsResizingSidebar(false);
    setResizeDirection("");
  }, []);

  const handleResizeMouseDown = (e: React.MouseEvent, direction: string) => {
    e.stopPropagation();
    e.preventDefault();

    setIsResizing(true);
    setResizeDirection(direction);
    startPos.current = { x: e.clientX, y: e.clientY };
    startSize.current = { width: size.width, height: size.height };
    startPosition.current = { x: position.x, y: position.y };
  };

  const handleSidebarResizeMouseDown = (e: React.MouseEvent) => {
    if (forceSidebarClosed) return;
    e.stopPropagation();
    e.preventDefault();

    setIsResizingSidebar(true);
    sidebarResizeStart.current = {
      x: e.clientX,
      widthPercent: sidebarWidthPercent,
    };
  };

  const handleDragMouseDown = (e: React.MouseEvent) => {
    if (isResizing) return;

    e.preventDefault();
    setIsDragging(true);

    const rect = dialogRef.current?.getBoundingClientRect();
    if (rect) {
      dragOffset.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    }
  };

  // Reset to default position and size with smooth animation
  const handleReset = () => {
    clear(storageKey, "size");
    clear(storageKey, "position");
    clear(storageKey, "isMaximized");

    userResizedSidebar.current = false;
    const nextSize = fittedDefaultSize();

    if (typeof window !== "undefined") {
      const yOffset = dialogType === "CommandBar" ? -100 : 0;

      const centeredPosition = {
        x: Math.max(0, window.innerWidth / 2 - nextSize.width / 2),
        y: Math.max(0, window.innerHeight / 2 - nextSize.height / 2 + yOffset),
      };

      setSize(nextSize);
      setPosition(centeredPosition);
      setIsMaximized(false);

      // Animate sidebar back to 31.1% if it's open
      if (isSidebarOpen && !forceSidebarClosed) {
        const percent = sidebarPercentFor(nextSize.width);
        motionSidebarWidthPercent.set(percent);
        setSidebarWidthPercent(percent);
        savedSidebarWidthPercent.current = percent;
      }
    } else {
      setSize(defaultSize);
      setPosition(defaultPosition);
      setIsMaximized(false);
    }
  };

  // Maximize/Minimize functionality
  const handleMaximize = () => {
    if (typeof window === "undefined") return;

    if (isMaximized) {
      // Restore to previous state
      if (preMaximizeState) {
        setSize(preMaximizeState.size);
        setPosition(preMaximizeState.position);
      }
      setIsMaximized(false);
    } else {
      // Save current state before maximizing
      setPreMaximizeState({
        size: { ...size },
        position: { ...position },
      });

      // Maximize to full screen
      setSize({
        width: window.innerWidth,
        height: window.innerHeight,
      });
      setPosition({ x: 0, y: 0 });
      setIsMaximized(true);
    }
  };

  // Handle sidebar open/close with spring animation
  const handleSidebarToggle = () => {
    if (forceSidebarClosed) return;

    if (isSidebarOpen) {
      // Closing: animate from current width to 0
      motionSidebarWidthPercent.set(0);
      // Delay setting isSidebarOpen to false to allow animation to complete
      setTimeout(() => {
        setIsSidebarOpen(false);
      }, 300); // Match spring animation duration
    } else {
      // Opening: set open first, then animate
      setIsSidebarOpen(true);
      // Use requestAnimationFrame to ensure state is applied before animation
      requestAnimationFrame(() => {
        motionSidebarWidthPercent.set(sidebarWidthPercent);
      });
    }
  };

  useEffect(() => {
    if (isResizing || isDragging || isResizingSidebar) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);

      return () => {
        document.removeEventListener("mousemove", handleMouseMove);
        document.removeEventListener("mouseup", handleMouseUp);
      };
    }
  }, [
    isResizing,
    isDragging,
    isResizingSidebar,
    handleMouseMove,
    handleMouseUp,
  ]);

  // Handle window resize
  useEffect(() => {
    if (!open) return;

    const handleResize = () => {
      repositionOnResize();
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [open, repositionOnResize]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // A dialog stacked on top of this one (the auth dialogs open over the
      // shared chat) handles Esc first - Radix listens on the document in the
      // capture phase and marks the event as handled - so Esc should only
      // close the dialog on top, not this one underneath it as well.
      if (e.key === "Escape" && !e.defaultPrevented) {
        onOpenChange(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onOpenChange]);

  // Clicking outside never closes the dialog. It flashes the border and a
  // soft outer glow instead. Calling it again restarts the flash.
  const glowRef = useRef<HTMLDivElement>(null);
  const blinkAnimationRef = useRef<Animation | null>(null);

  const blinkDialog = () => {
    const glow = glowRef.current;
    if (!glow || typeof glow.animate !== "function") return;

    blinkAnimationRef.current?.cancel();

    // Resolve the brand color to explicit rgb so the glow never depends on
    // CSS variables or color functions inside animation keyframes
    const hex = getComputedStyle(document.documentElement)
      .getPropertyValue("--brand")
      .trim();
    const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
    const rgb = match
      ? match
          .slice(1)
          .map((part) => parseInt(part, 16))
          .join(", ")
      : "34, 197, 94";
    glow.style.boxShadow = `0 0 0 3px rgb(${rgb}), 0 0 32px 8px rgba(${rgb}, 0.7)`;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    // Two slow, gentle pulses, each rising and falling at the same pace. The
    // easing belongs on each segment: easing the whole animation instead makes
    // it speed up and slow down unevenly between the pulses.
    const ease = "ease-in-out";
    const keyframes = reduceMotion
      ? [
          { opacity: 0, offset: 0, easing: ease },
          { opacity: 1, offset: 0.5, easing: ease },
          { opacity: 0, offset: 1 },
        ]
      : [
          { opacity: 0, offset: 0, easing: ease },
          { opacity: 1, offset: 0.25, easing: ease },
          { opacity: 0, offset: 0.5, easing: ease },
          { opacity: 1, offset: 0.75, easing: ease },
          { opacity: 0, offset: 1 },
        ];

    blinkAnimationRef.current = glow.animate(keyframes, {
      duration: reduceMotion ? 1200 : 1600,
      easing: "linear",
    });
  };

  // Handle click outside to trigger blink effect
  const handleOverlayClick = (e: React.MouseEvent) => {
    // The dimmed backdrop covers the whole overlay, so a click outside the
    // dialog lands on the backdrop, not on the overlay element itself
    if (
      open &&
      dialogRef.current &&
      !dialogRef.current.contains(e.target as Node) &&
      !isResizing &&
      !isDragging &&
      !isResizingSidebar
    ) {
      blinkDialog();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
          className="fixed inset-0 z-[9999] flex items-center justify-center"
          onMouseDown={handleOverlayClick}
        >
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-md will-change-auto z-[0]"
            style={{ overscrollBehavior: "contain" }}
          />

          <motion.div
            ref={dialogRef}
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
            className={`bg-background border relative flex flex-col ${
              isAIChat
                ? `nova-chat border-zinc-700 shadow-[0_30px_80px_rgba(0,0,0,0.75),0_0_60px_rgba(34,197,94,0.08)] ${isMaximized ? "rounded-none" : "rounded-2xl"}`
                : "rounded-lg shadow-lg"
            }`}
            style={{
              width: springWidth,
              height: springHeight,
              left: springX,
              top: springY,
              position: "fixed",
              pointerEvents: isResizing ? "none" : "auto",
            }}
            onMouseDown={(e) => {
              e.stopPropagation();
              if (isResizing) e.stopPropagation();
            }}
          >
            {/* Blink glow: drawn outside the dialog edge, never blocks clicks */}
            <div
              ref={glowRef}
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 opacity-0 ${isAIChat ? "rounded-2xl" : "rounded-lg"}`}
            />
            {/* Edge Handles - Extended 20px on each side */}
            {/* Left */}
            <div
              className="absolute left-1 top-1/2 -translate-y-1/2 w-1 cursor-w-resize bg-[var(--brand)] rounded-full z-10 transition-all opacity-0 hover:opacity-60"
              style={{ height: "calc(1.5rem + 40px)" }}
              onMouseDown={(e) => handleResizeMouseDown(e, "left")}
            />
            {/* Right */}
            <div
              className="absolute right-1 top-1/2 -translate-y-1/2 w-1 cursor-e-resize bg-[var(--brand)] rounded-full z-10 transition-all opacity-0 hover:opacity-60"
              style={{ height: "calc(1.5rem + 40px)" }}
              onMouseDown={(e) => handleResizeMouseDown(e, "right")}
            />
            {/* Top */}
            <div
              className="absolute top-1 left-1/2 -translate-x-1/2 h-1 cursor-n-resize bg-[var(--brand)] rounded-full z-10 transition-all opacity-0 hover:opacity-60"
              style={{ width: "calc(2rem + 40px)" }}
              onMouseDown={(e) => handleResizeMouseDown(e, "top")}
            />
            {/* Bottom */}
            <div
              className="absolute bottom-1 left-1/2 -translate-x-1/2 h-1 cursor-s-resize bg-[var(--brand)] rounded-full z-10 transition-all opacity-0 hover:opacity-60"
              style={{ width: "calc(2rem + 40px)" }}
              onMouseDown={(e) => handleResizeMouseDown(e, "bottom")}
            />

            {/* Corner Handles */}
            {/* Top-left */}
            <div
              className="absolute left-0 top-0 cursor-nw-resize z-10 transition-all opacity-0 hover:opacity-100"
              onMouseDown={(e) => handleResizeMouseDown(e, "top-left")}
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M6 6H18M6 6V18"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            {/* Top-right */}
            <div
              className="absolute right-0 top-0 cursor-ne-resize z-10 transition-all opacity-0 hover:opacity-100"
              onMouseDown={(e) => handleResizeMouseDown(e, "top-right")}
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M18 6H6M18 6V18"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            {/* Bottom-left */}
            <div
              className="absolute left-0 bottom-0 cursor-sw-resize z-10 transition-all opacity-0 hover:opacity-100"
              onMouseDown={(e) => handleResizeMouseDown(e, "bottom-left")}
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M6 18H18M6 18V6"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            {/* Bottom-right */}
            <div
              className="absolute right-0 bottom-0 cursor-se-resize z-10 transition-all opacity-0 hover:opacity-100"
              onMouseDown={(e) => handleResizeMouseDown(e, "bottom-right")}
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M18 18H6M18 18V6"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </div>

            {/* Header */}
            <div
              className={`cursor-move active:cursor-grabbing flex flex-row items-center justify-between bg-gradient-to-b from-[var(--brand-muted)] to-transparent border-b ${
                isAIChat
                  ? "rounded-t-2xl border-zinc-700 px-4 py-3"
                  : "p-3 border-[var(--border)]/10"
              }`}
              onMouseDown={handleDragMouseDown}
            >
              <div className="flex items-center gap-2 flex-1 min-w-0">
                {enableSidebar && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={handleSidebarToggle}
                    onMouseDown={(e) => e.stopPropagation()}
                    className={`h-8 w-8 flex-shrink-0 ${
                      forceSidebarClosed
                        ? "opacity-30 cursor-not-allowed pointer-events-none"
                        : ""
                    }`}
                    title={
                      forceSidebarClosed
                        ? "Sidebar disabled in shared mode"
                        : isSidebarOpen
                          ? "Close sidebar"
                          : "Open sidebar"
                    }
                    disabled={forceSidebarClosed}
                  >
                    {isSidebarOpen && !isAIChat ? (
                      <X strokeWidth={3} className="text-green-500" />
                    ) : (
                      <Menu
                        strokeWidth={3}
                        className={isAIChat ? "text-white" : "text-green-500"}
                      />
                    )}
                  </Button>
                )}
                <div
                  className="flex-1 min-w-0"
                  onMouseDown={(e) => {
                    if (dialogType === "CommandBar") {
                      e.stopPropagation();
                    }
                  }}
                >
                  {title}
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                {enableMaximize && (
                  <Button
                    variant="secondary"
                    onClick={handleMaximize}
                    onMouseDown={(e) => e.stopPropagation()}
                    className={
                      isAIChat
                        ? "h-8 w-8 rounded-md bg-transparent p-0 hover:bg-white/10 text-white hover:text-white"
                        : "text-small text-[var(--brand)] hover:text-[var(--brand)] hover:bg-[var(--brand-muted)] rounded p-2"
                    }
                    title={isMaximized ? "Minimize" : "Maximize"}
                  >
                    {isMaximized ? (
                      <Minimize strokeWidth={3} />
                    ) : (
                      <Maximize strokeWidth={3} />
                    )}
                  </Button>
                )}
                {enableReset && (
                  <Button
                    variant="secondary"
                    onClick={handleReset}
                    onMouseDown={(e) => e.stopPropagation()}
                    className={
                      isAIChat
                        ? "h-8 w-8 rounded-md bg-transparent p-0 hover:bg-white/10 text-white hover:text-white"
                        : "text-small text-yellow-300 hover:text-yellow-500 hover:bg-yellow-900 rounded p-2"
                    }
                    title="Reset position and size"
                  >
                    <RotateCcw strokeWidth={3} />
                  </Button>
                )}
                <Button
                  variant="secondary"
                  onClick={() => onOpenChange(false)}
                  onMouseDown={(e) => e.stopPropagation()}
                  className={
                    isAIChat
                      ? "h-8 w-8 rounded-md bg-transparent p-0 hover:bg-white/10 text-red-400 hover:text-red-400"
                      : "text-small text-red-500 hover:text-red-500 hover:bg-red-900 rounded p-2"
                  }
                  title="Close"
                >
                  <X strokeWidth={3} />
                </Button>
              </div>
            </div>

            {/* Content Area with Sidebar */}
            <div className="flex flex-1 overflow-hidden">
              {/* Sidebar - Always render when open OR animating closed */}
              {enableSidebar && (
                <motion.div
                  className={`overflow-hidden flex-shrink-0 ${
                    isAIChat && isNarrow()
                      ? "absolute bottom-0 left-0 top-[57px] z-20 bg-background"
                      : "relative"
                  }`}
                  style={{
                    width: springSidebarWidthPx,
                    display:
                      isSidebarOpen || springSidebarWidthPercent.get() > 0
                        ? "block"
                        : "none",
                  }}
                >
                  <div
                    className={`h-full rounded-bl-lg overflow-auto ${
                      isAIChat ? "border-r border-zinc-700" : ""
                    }`}
                    style={{ overscrollBehavior: "contain" }}
                  >
                    {sidebarContent}
                  </div>

                  {/* Sidebar Resize Handle - invisible but functional */}
                  {isSidebarOpen && !forceSidebarClosed && (
                    <div
                      className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize z-20"
                      onMouseDown={handleSidebarResizeMouseDown}
                    />
                  )}
                </motion.div>
              )}

              {/* Main Content */}
              <div
                className={`flex-1 ${
                  isAIChat
                    ? "min-w-0 overflow-hidden"
                    : "border px-2 pb-2 overflow-auto"
                } ${isSidebarOpen ? "" : "rounded-b-lg"}`}
                style={
                  dialogType === "AIChat"
                    ? undefined
                    : { overscrollBehavior: "contain" }
                }
              >
                {children}
              </div>
            </div>

            {/* Full-dialog overlay (Text Search / Node Search) — sits above
                the header, sidebar, and content together, sized to match
                the dialog exactly since it's a sibling inside the same
                relative dialogRef container. Above resize handles (z-10/
                z-20) so it's fully interactive while open. */}
            {overlayVisible && overlayContent && (
              <div className="absolute inset-0 z-30 rounded-lg overflow-hidden">
                {overlayContent({
                  isMaximized,
                  onMaximize: handleMaximize,
                  onReset: handleReset,
                  onCloseDialog: () => onOpenChange(false),
                })}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};;;;;;

export default FloatingDialog;