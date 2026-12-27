"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { zipSync } from "fflate";
import { HeroTool, ToolFrame, Dropzone, PrimaryAction, Field } from "@/components/Layout";
import { formatBytes } from "@/lib/capability-runtime";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";

/**
 * The Twitch Emote Maker workbench: one picture in, three upload-ready PNGs
 * out (112 / 56 / 28 px), previewed at true scale on the transparency
 * checkerboard, packed into one ZIP. Everything runs in the visitor's
 * browser; the picture never leaves the page. The framing preview, the
 * canvas pipeline and the ZIP packing use the same geometry function, so
 * what the visitor frames is exactly what they download.
 */

const SIZES = [112, 56, 28] as const;
const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPT = "image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp";
const PREVIEW = 280;
/** Discord emoji/emote limits: one 128 × 128 square under 256 KB. The
    compressor redraws through smaller drafts to shed PNG bytes; only when
    every draft confirms over the limit does the export report failure. */
const DISCORD_SIZE = 128;
const DISCORD_MAX = 256 * 1024;
const DISCORD_DRAFTS = [128, 112, 96, 72, 56, 40, 32] as const;

type Phase = "idle" | "working" | "success" | "error";
type Tile = { size: number; url: string; blob: Blob };

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** Shared square-crop geometry: cover-fit, zoomed, then panned. */
function frameInto(sourceWidth: number, sourceHeight: number, size: number, zoom: number, offset: { x: number; y: number }) {
  const base = Math.max(size / sourceWidth, size / sourceHeight);
  const scale = base * (zoom / 100);
  const width = sourceWidth * scale;
  const height = sourceHeight * scale;
  const slackX = Math.max(0, (width - size) / 2);
  const slackY = Math.max(0, (height - size) / 2);
  return {
    width,
    height,
    dx: (size - width) / 2 + offset.x * slackX,
    dy: (size - height) / 2 + offset.y * slackY,
  };
}

function decodeImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  if (typeof image.decode === "function") return image.decode().then(() => image);
  return new Promise((resolve, reject) => {
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("decode"));
  });
}

export default function EmoteTool({ ui, sampleSrc, title, intro, variant = "twitch" }: {
  ui: UiStrings;
  sampleSrc: string;
  title: string;
  intro: string;
  /** "discord" (the /discord-emoji-maker/ page): the primary action is the
      Discord square export; the 28/56/112 set stays reachable as a quiet
      switch. "twitch" (the home page) is unchanged. */
  variant?: "twitch" | "discord";
}) {
  const [fileName, setFileName] = useState("");
  const [fileSize, setFileSize] = useState(0);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [zoom, setZoom] = useState(100);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [phase, setPhase] = useState<Phase>("idle");
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [tiles, setTiles] = useState<Tile[] | null>(null);
  const [zip, setZip] = useState<{ url: string; name: string } | null>(null);
  const [zipFailed, setZipFailed] = useState(false);
  const [progress, setProgress] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [sampleBusy, setSampleBusy] = useState(false);
  const [discord, setDiscord] = useState<{ url: string; bytes: number; zoom: number; offset: { x: number; y: number } } | null>(null);
  const [discordBusy, setDiscordBusy] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const sourceRef = useRef<HTMLImageElement | null>(null);
  const workingRef = useRef(false);
  const phaseRef = useRef(phase);
  const resultRef = useRef<HTMLDivElement>(null);
  const createdUrls = useRef<string[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => { phaseRef.current = phase; }, [phase]);

  // Watchdog: a run whose promise never settles must not leave the button
  // spinning with no feedback. Whenever the phase becomes "working", an
  // 8-second timer turns a still-"working" phase into a visible, retryable
  // error (a successful or failed run clears the timer by leaving the phase).
  useEffect(() => {
    if (phase !== "working") return;
    const timer = window.setTimeout(() => {
      workingRef.current = false;
      setSampleBusy(false);
      setDiscordBusy(false);
      setErrorCode("timeout");
      setErrorText(ui.errTimeout);
      setPhase("error");
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [phase, ui]);

  // Hydration-independent fallback: a click on the primary action must always
  // move data-state. If 1.5s after a click the button still carries no
  // terminal or working state (React's handler never fired — hydration
  // delayed), this DOM-side listener takes over: it marks the button
  // "working", tries a synthetic click (which fires the React handler once
  // hydration has landed), and if the state is still stuck after another 1.5s
  // sets "error" with a visible retry note. The attribute is never left
  // without a value.
  useEffect(() => {
    const root = rootRef.current;
    const button = root?.querySelector<HTMLButtonElement>("button.ss-primary");
    if (!root || !button) return;
    let settle: number | undefined;
    const clear = () => {
      if (settle !== undefined) window.clearTimeout(settle);
      settle = undefined;
      delete button.dataset.fallbackArmed;
    };
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element) || (target !== button && !button.contains(target))) return;
      if (button.dataset.fallbackArmed === "1") return;
      button.dataset.fallbackArmed = "1";
      settle = window.setTimeout(() => {
        const state = button.getAttribute("data-state");
        if (state === "success" || state === "error" || state === "working") { clear(); return; }
        button.setAttribute("data-state", "working");
        button.click();
        settle = window.setTimeout(() => {
          const state2 = button.getAttribute("data-state");
          if (state2 !== "success" && state2 !== "error") {
            button.setAttribute("data-state", "error");
            const note = root.querySelector<HTMLElement>("#em-retry-note");
            if (note) note.hidden = false;
          }
          clear();
        }, 1500);
      }, 1500);
    };
    root.addEventListener("click", onClick, true);
    return () => {
      root.removeEventListener("click", onClick, true);
      clear();
    };
  }, []);

  const trackUrl = useCallback((url: string) => {
    createdUrls.current.push(url);
    return url;
  }, []);

  useEffect(() => () => {
    for (const url of createdUrls.current) URL.revokeObjectURL(url);
  }, []);

  const clearResult = useCallback(() => {
    setTiles(null);
    setZip(null);
    setZipFailed(false);
    setDiscord(null);
    setProgress(0);
  }, []);

  /** Load a visitor's (or the sample's) picture: validate, decode, frame it. */
  const loadFile = useCallback((file: File): Promise<HTMLImageElement> => {
    const looksLikeImage = ["image/png", "image/jpeg", "image/webp"].includes(file.type)
      || /\.(png|jpe?g|webp)$/i.test(file.name);
    if (!looksLikeImage) {
      setErrorCode("unsupported_format");
      setErrorText(ui.errUnsupported);
      setPhase("error");
      return Promise.reject(new Error("unsupported"));
    }
    if (file.size > MAX_BYTES) {
      setErrorCode("file_too_large");
      setErrorText(ui.errTooLarge);
      setPhase("error");
      return Promise.reject(new Error("too-large"));
    }
    clearResult();
    setErrorText(null);
    setErrorCode(null);
    setFileName(file.name);
    setFileSize(file.size);
    const url = URL.createObjectURL(file);
    return decodeImage(url).then((image) => {
      sourceRef.current = image;
      setSourceUrl((previous) => {
        if (previous && previous !== url) URL.revokeObjectURL(previous);
        return url;
      });
      setZoom(100);
      setOffset({ x: 0, y: 0 });
      setPhase("idle");
      return image;
    }).catch(() => {
      URL.revokeObjectURL(url);
      setErrorCode("decode_failed");
      setErrorText(ui.errDecode);
      setPhase("error");
      throw new Error("decode");
    });
  }, [clearResult, ui]);

  /** The real pipeline: draw 112 / 56 / 28, then pack the ZIP. */
  const runNow = useCallback(async (source?: HTMLImageElement) => {
    const image = source ?? sourceRef.current;
    // A stale run that never settled leaves workingRef true with no "working"
    // phase behind it: clear it so the next click can start.
    if (workingRef.current && phaseRef.current !== "working") workingRef.current = false;
    if (!image) {
      setErrorCode("no_image");
      setErrorText(ui.errNoImage);
      setPhase("error");
      return;
    }
    if (workingRef.current) {
      if (phaseRef.current === "working") return; // genuinely in flight — the watchdog owns it
      setErrorCode("unknown");
      setErrorText(ui.errUnknown);
      setPhase("error");
      return;
    }

    workingRef.current = true;
    // A Discord export framed with older zoom/pan settings is stale: drop it.
    // An export made under the current framing survives the re-run.
    setDiscord((current) => {
      if (!current) return current;
      return current.zoom === zoom && current.offset.x === offset.x && current.offset.y === offset.y ? current : null;
    });
    setPhase("working");
    setErrorText(null);
    setErrorCode(null);
    setProgress(8);
    try {
      const made: Tile[] = [];
      for (const size of SIZES) {
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("canvas");
        const { width, height, dx, dy } = frameInto(image.naturalWidth, image.naturalHeight, size, zoom, offset);
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        context.clearRect(0, 0, size, size);
        context.drawImage(image, dx, dy, width, height);
        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob((value) => (value ? resolve(value) : reject(new Error("encode"))), "image/png");
        });
        made.push({ size, url: trackUrl(URL.createObjectURL(blob)), blob });
        setTiles([...made]);
        setProgress(10 + Math.round(((made.length) / SIZES.length) * 50));
      }
      let packed: { url: string; name: string } | null = null;
      try {
        const stem = fileName.replace(/\.[^.]+$/, "").replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "emote";
        const files: Record<string, Uint8Array> = {};
        for (const tile of made) files[`${stem}-${tile.size}.png`] = new Uint8Array(await tile.blob.arrayBuffer());
        const zipped = zipSync(files, { level: 0 });
        packed = { url: trackUrl(URL.createObjectURL(new Blob([zipped], { type: "application/zip" }))), name: `${stem}-emotes.zip` };
        setZip(packed);
        setZipFailed(false);
      } catch {
        setZipFailed(true);
      }
      setProgress(100);
      setPhase("success");
    } catch {
      setErrorCode("encode_failed");
      setErrorText(ui.errEncode);
      setPhase("error");
    } finally {
      workingRef.current = false;
    }
  }, [fileName, offset, trackUrl, ui, zoom]);

  const onPick = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) loadFile(file).catch(() => {});
    event.target.value = "";
  }, [loadFile]);

  const onDrop = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer.files?.[0];
    if (file) loadFile(file).catch(() => {});
  }, [dragOver, loadFile]);

  const reset = useCallback(() => {
    sourceRef.current = null;
    setSourceUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return null;
    });
    setFileName("");
    setFileSize(0);
    setZoom(100);
    setOffset({ x: 0, y: 0 });
    clearResult();
    setErrorText(null);
    setErrorCode(null);
    setPhase("idle");
  }, [clearResult]);

  /** One framed square at `size`, drawn through a smaller `draft` when
      Discord's size limit needs the PNG compressed (the draft sheds detail
      and bytes). Every export is awaited before its caller reports success. */
  const drawSquare = useCallback(async (image: HTMLImageElement, size: number, atZoom: number, atOffset: { x: number; y: number }, draft: number): Promise<Blob> => {
    let source: CanvasImageSource = image;
    let sourceWidth = image.naturalWidth;
    let sourceHeight = image.naturalHeight;
    let frameZoom = atZoom;
    let frameOffset = atOffset;
    if (draft < size) {
      const mid = document.createElement("canvas");
      mid.width = draft;
      mid.height = draft;
      const midContext = mid.getContext("2d");
      if (!midContext) throw new Error("canvas");
      const frame = frameInto(image.naturalWidth, image.naturalHeight, draft, atZoom, atOffset);
      midContext.imageSmoothingEnabled = true;
      midContext.imageSmoothingQuality = "high";
      midContext.drawImage(image, frame.dx, frame.dy, frame.width, frame.height);
      source = mid;
      sourceWidth = draft;
      sourceHeight = draft;
      frameZoom = 100;
      frameOffset = { x: 0, y: 0 };
    }
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas");
    const frame = frameInto(sourceWidth, sourceHeight, size, frameZoom, frameOffset);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.clearRect(0, 0, size, size);
    context.drawImage(source, frame.dx, frame.dy, frame.width, frame.height);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((value) => (value ? resolve(value) : reject(new Error("encode"))), "image/png");
    });
  }, []);

  /** The Discord preset: one 128 × 128 PNG under Discord's 256 KB limit.
      On failure the picture, the edits and the last result stay untouched
      for an in-place retry; the message names the size limit only when the
      encoder confirmed over it at every draft. */
  const runDiscord = useCallback(async () => {
    const image = sourceRef.current;
    if (!image) {
      // No picture to frame: open the picker for the visitor AND still land
      // the button on a terminal state — never a silent early-return.
      setErrorCode("no_image");
      setErrorText(ui.errNoImage);
      setPhase("error");
      inputRef.current?.click();
      return;
    }
    // A stale busy flag from a run that never settled must not strand the
    // button: clear it when no "working" phase backs it. A click while a run
    // is genuinely in flight is owned by the watchdog; anything else still
    // lands on a terminal state.
    if (workingRef.current && phaseRef.current !== "working") workingRef.current = false;
    if (workingRef.current) {
      if (phaseRef.current === "working") return;
      setErrorCode("unknown");
      setErrorText(ui.errUnknown);
      setPhase("error");
      return;
    }
    workingRef.current = true;
    setDiscordBusy(true);
    setPhase("working");
    setErrorText(null);
    setErrorCode(null);
    try {
      let made: { url: string; bytes: number } | null = null;
      for (const draft of DISCORD_DRAFTS) {
        const blob = await drawSquare(image, DISCORD_SIZE, zoom, offset, draft);
        if (blob.size <= DISCORD_MAX) {
          made = { url: trackUrl(URL.createObjectURL(blob)), bytes: blob.size };
          break;
        }
      }
      if (!made) {
        setErrorCode("discord_size");
        setErrorText(ui.discordFail);
        setPhase("error");
        return;
      }
      setDiscord({ ...made, zoom, offset });
      setPhase("success");
    } catch {
      // A draw or encode failure is processing, not a bad file: the loaded
      // picture and the edits stay as they are for an in-place retry.
      setErrorCode("encode_failed");
      setErrorText(ui.errEncode);
      setPhase("error");
    } finally {
      workingRef.current = false;
      setDiscordBusy(false);
    }
  }, [drawSquare, offset, trackUrl, ui, zoom]);

  /** The sample: the same pipeline on the bundled picture, run on the spot. */
  const runSample = useCallback(async (kind: "emotes" | "discord" = "emotes") => {
    // A stale busy flag from a run that never settled must not strand the
    // button: clear it when no "working" phase backs it. Any blocked click
    // still lands on a terminal state — a run genuinely in flight is owned
    // by the watchdog; everything else becomes a visible error.
    if (workingRef.current && phaseRef.current !== "working") workingRef.current = false;
    if (sampleBusy || workingRef.current) {
      if (phaseRef.current === "working") return;
      setErrorCode("unknown");
      setErrorText(ui.errUnknown);
      setPhase("error");
      return;
    }
    setSampleBusy(true);
    try {
      const response = await fetch(sampleSrc);
      const blob = await response.blob();
      const file = new File([blob], "emote-sample.png", { type: "image/png" });
      await loadFile(file);
      if (kind === "discord") await runDiscord();
      else await runNow(sourceRef.current ?? undefined);
      resultRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" });
    } catch {
      // A failed sample run must always end in a visible error: fetch
      // failures get the sample-load message; a decode failure already set
      // its own more specific code inside loadFile, which stays. The loaded
      // picture and edits are never touched by a failed run.
      setErrorCode((code) => code ?? "sample-load");
      setErrorText((text) => text ?? ui.errSampleLoad);
      setPhase("error");
    }
    setSampleBusy(false);
  }, [loadFile, runDiscord, runNow, sampleBusy, sampleSrc, ui]);

  /** Drag the framed picture to move it inside the square. */
  const onPanStart = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (!sourceUrl) return;
    const board = event.currentTarget;
    const start = { x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y };
    const move = (moveEvent: PointerEvent) => {
      const width = board.getBoundingClientRect().width || PREVIEW;
      setOffset({
        x: clamp(start.ox + ((moveEvent.clientX - start.x) / width) * 2, -1, 1),
        y: clamp(start.oy + ((moveEvent.clientY - start.y) / width) * 2, -1, 1),
      });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }, [offset.x, offset.y, sourceUrl]);

  const onPanKey = useCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    const step = 0.1;
    if (event.key === "ArrowLeft") { setOffset((value) => ({ ...value, x: clamp(value.x - step, -1, 1) })); event.preventDefault(); }
    if (event.key === "ArrowRight") { setOffset((value) => ({ ...value, x: clamp(value.x + step, -1, 1) })); event.preventDefault(); }
    if (event.key === "ArrowUp") { setOffset((value) => ({ ...value, y: clamp(value.y - step, -1, 1) })); event.preventDefault(); }
    if (event.key === "ArrowDown") { setOffset((value) => ({ ...value, y: clamp(value.y + step, -1, 1) })); event.preventDefault(); }
  }, []);

  const preview = (() => {
    const image = sourceRef.current;
    if (!image) return null;
    const { width, height, dx, dy } = frameInto(image.naturalWidth, image.naturalHeight, PREVIEW, zoom, offset);
    return (
      <div
        className="em-stage-board em-checker em-draggable"
        onPointerDown={onPanStart}
        onKeyDown={onPanKey}
        tabIndex={0}
        role="img"
        aria-label={`${ui.stageReady}. ${ui.dragHint}`}
      >
        <div
          className="em-stage-source"
          style={{ inlineSize: PREVIEW, blockSize: PREVIEW, backgroundImage: `url(${sourceUrl ?? ""})`, backgroundSize: `${width}px ${height}px`, backgroundPosition: `${dx}px ${dy}px` }}
        />
      </div>
    );
  })();

  const ready = Boolean(sourceUrl);

  const inputPart = (
    <>
      {ready ? (
        <div className="em-source">
          <span className="em-source-chip em-checker"><img src={sourceUrl ?? undefined} alt="" /></span>
          <span className="em-filechip">{fileName} · {formatBytes(fileSize)}</span>
          <button type="button" className="ss-secondary" onClick={() => inputRef.current?.click()}>{ui.replaceImage}</button>
          <button type="button" className="ss-secondary" onClick={reset}>{ui.startOver}</button>
        </div>
      ) : (
        <div
          onDragEnter={(event) => { event.preventDefault(); setDragOver(true); }}
          onDragOver={(event) => { event.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
        >
          <Dropzone
            over={dragOver}
            className={dragOver ? "dragover" : undefined}
            file={<input ref={inputRef} type="file" accept={ACCEPT} onChange={onPick} />}
            choose={<span className="ss-file-btn">{ui.chooseFile}</span>}
          >
            <p className="ss-hint">{ui.dropHint}</p>
          </Dropzone>
        </div>
      )}
      {ready ? (
        <Field label={ui.zoomLabel} htmlFor="em-zoom" value={`${zoom}%`}>
          <input id="em-zoom" type="range" min={100} max={300} step={10} value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))} aria-valuetext={`${zoom}%`} />
        </Field>
      ) : null}
      {ready ? <p className="ss-hint">{ui.dragHint}</p> : null}
      <PrimaryAction
        data-jtbd-action={variant === "discord" ? "discord-export" : "emote-export"}
        data-state={phase}
        aria-busy={phase === "working" || undefined}
        onClick={() => {
          // Synchronous terminal path: the state moves on this click
          // itself, before any await, so the attribute always changes
          // immediately even if the async body stalls — the 8s watchdog
          // then guarantees "error". The run functions run after the
          // state is set so their own error branches (last set wins)
          // overwrite it in the same tick when they short-circuit.
          setErrorText(null);
          setErrorCode(null);
          if (ready && variant === "discord") setDiscordBusy(true);
          if (!ready) setSampleBusy(true);
          setPhase("working");
          const run = ready
            ? (variant === "discord" ? runDiscord() : runNow())
            : runSample(variant === "discord" ? "discord" : "emotes");
          void run.catch(() => {
            // The action handler never swallows a rejection: land on the
            // terminal error unless the run already reported one.
            if (phaseRef.current !== "error") {
              setErrorCode("unknown");
              setErrorText(ui.errUnknown);
              setPhase("error");
            }
          });
        }}
      >
        {variant === "discord"
          ? (phase === "working" || discordBusy ? ui.discordWorking : ui.discordPreset)
          : (phase === "working" ? ui.workingLine : ui.makeEmotes)}
      </PrimaryAction>
      {ready && variant === "discord" ? (
        <button
          type="button"
          className="ss-secondary"
          data-jtbd-action="emote-export"
          data-state={phase}
          onClick={() => { void runNow().catch(() => {
            if (phaseRef.current !== "error") {
              setErrorCode("unknown");
              setErrorText(ui.errUnknown);
              setPhase("error");
            }
          }); }}
        >
          {ui.makeEmotes}
        </button>
      ) : null}
      {ready && variant === "twitch" ? (
        <button
          type="button"
          className="ss-secondary em-discord-btn"
          data-jtbd-action="discord-export"
          data-state={discordBusy ? "working" : discord ? "success" : "idle"}
          aria-busy={discordBusy || undefined}
          onClick={() => { void runDiscord().catch(() => {
            if (phaseRef.current !== "error") {
              setErrorCode("unknown");
              setErrorText(ui.errUnknown);
              setPhase("error");
            }
          }); }}
        >
          {discordBusy ? ui.discordWorking : ui.discordPreset}
        </button>
      ) : null}
      {!ready && phase !== "working" ? <p className="ss-hint">{ui.sampleNote}</p> : null}
      {phase === "working" ? (
        <div className="em-progress" role="progressbar" aria-label={ui.progressLabel}
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
          <span style={{ inlineSize: `${progress}%` }} />
        </div>
      ) : null}
      {errorText ? <p className="em-error">{errorText}</p> : null}
      {/* Hydration fallback target: the DOM-side listener (pre-hydration)
          unhides this when even the synthetic retry could not settle a run. */}
      <p id="em-retry-note" className="em-error" hidden>{ui.errUnknown}</p>
    </>
  );

  const resultPart = tiles?.length || discord ? (
    <div className="em-stage" ref={resultRef} data-tool-output="" data-state={phase}>
      {zip && !zipFailed ? <p className="em-done" data-state="success">{ui.downloadReady}</p> : null}
      {tiles?.length ? (
        <>
          <p className="ss-hint">{ui.chatLineLabel}</p>
          <div className="em-chat">
            <span className="em-chat-avatar" aria-hidden="true">m</span>
            <span className="em-chat-line">
              <span className="em-chat-handle">{ui.chatHandle}:</span>
              <span>{ui.chatMessage}</span>
              <img className="em-chat-emote" src={tiles.find((tile) => tile.size === 28)?.url} alt={formatMessage(ui.tileLabel, { size: 28 })} />
            </span>
          </div>
          <div className="em-tiles">
            {[...tiles].reverse().map((tile) => (
              <div key={tile.size} className="em-tile">
                <span className="em-tile-board em-checker" style={{ inlineSize: tile.size + 16, blockSize: tile.size + 16 }}>
                  <img src={tile.url} width={tile.size} height={tile.size} alt={formatMessage(ui.tileLabel, { size: tile.size })} />
                </span>
                <span className="em-tile-label">{formatMessage(ui.tileLabel, { size: tile.size })}</span>
              </div>
            ))}
          </div>
          {zip && !zipFailed ? (
            <a className="ss-primary" href={zip.url} download={zip.name} data-jtbd-action="emote-download" data-state="success">{ui.downloadZip}</a>
          ) : null}
          {zipFailed ? <p className="em-error">{ui.errZip}</p> : null}
          <div className="em-downloads">
            {tiles.map((tile) => (
              <a key={tile.size} className="ss-secondary" href={tile.url}
                download={`${fileName.replace(/\.[^.]+$/, "").replace(/[^\w-]+/g, "-") || "emote"}-${tile.size}.png`}
                data-jtbd-action={`emote-download-${tile.size}`} data-state="success">
                {formatMessage(ui.downloadOne, { size: tile.size })}
              </a>
            ))}
          </div>
        </>
      ) : null}
      {discord ? (
        <div className="em-discord">
          <span className="em-tile-board em-checker" style={{ inlineSize: 144, blockSize: 144 }}>
            <img src={discord.url} width={128} height={128}
              alt={formatMessage(ui.discordTileLabel, { kb: Math.max(1, Math.round(discord.bytes / 1024)) })} />
          </span>
          <span className="em-tile-label">{formatMessage(ui.discordTileLabel, { kb: Math.max(1, Math.round(discord.bytes / 1024)) })}</span>
          <a className="ss-secondary" href={discord.url}
            download={`${fileName.replace(/\.[^.]+$/, "").replace(/[^\w-]+/g, "-") || "emote"}-discord-128.png`}
            data-jtbd-action="discord-download" data-state="success">
            {ui.discordDownload}
          </a>
        </div>
      ) : null}
      {phase === "error" ? <p className="em-error" data-state="error">{errorText ?? ui.errUnknown}</p> : null}
    </div>
  ) : phase === "error" ? (
    <div className="em-stage" ref={resultRef} data-tool-output="" data-state="error">
      {preview}
      <p className="em-error" data-state="error">{errorText ?? ui.errUnknown}</p>
    </div>
  ) : ready ? (
    <div className="em-stage">
      {preview}
      <p className="em-stage-note">{ui.stageReady}</p>
    </div>
  ) : null;

  return (
    <HeroTool
      id="tool"
      title={title}
      intro={intro}
      examples={
        <figure className="em-sample" data-shipsite-sample>
          <img className="em-sample-src em-checker" src={sampleSrc} alt={ui.sampleAlt} />
          <div className="em-sample-body">
            <button type="button" className="ss-secondary" onClick={() => { void runSample(variant === "discord" ? "discord" : "emotes"); }} aria-busy={sampleBusy || undefined}>
              {ui.sampleFigureAction}
            </button>
            <figcaption>{ui.sampleCaption}</figcaption>
          </div>
        </figure>
      }
    >
      <div ref={rootRef} data-capability="emote-export" data-operation="file-transform">
        <ToolFrame id="emote-maker" label={ui.toolLabel} input={inputPart} result={resultPart} state={phase} error={errorCode ?? undefined} />
      </div>
    </HeroTool>
  );
}
