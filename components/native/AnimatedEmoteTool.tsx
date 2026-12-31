"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { zipSync } from "fflate";
import { GIFEncoder, quantize, applyPalette } from "gifenc";
import { HeroTool, ToolFrame, Fields, Field, Dropzone, PrimaryAction } from "@/components/Layout";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";

type Phase = "idle" | "working" | "success" | "error";

type EmoteFrame = {
  id: string;
  name: string;
  url: string;
  image: HTMLImageElement;
};

type GifResult = {
  size: number;
  name: string;
  url: string;
  bytes: number;
  blob: Blob;
};

/** One crop shared by every frame and every size: the square each export draws. */
type Geometry = { zoom: number; x: number; y: number };

const EXPORT_SIZES = [112, 56, 28, 128];
const TWITCH_SIZES = [112, 56, 28];
const TWITCH_CAP_BYTES = 1024 * 1024;
const DISCORD_CAP_BYTES = 256 * 1024;
const PREVIEW_SIZES = [112, 56, 28];
const MAX_FRAMES = 16;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ACCEPTED = ["image/png", "image/jpeg", "image/webp"];
const DEFAULT_DELAY = 250;

let frameSeq = 0;

/** Draw one frame through the shared crop into a square canvas. */
function drawFramed(canvas: HTMLCanvasElement, image: HTMLImageElement, geo: Geometry) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const s = canvas.width;
  ctx.clearRect(0, 0, s, s);
  const base = Math.max(s / image.naturalWidth, s / image.naturalHeight) * geo.zoom;
  const w = image.naturalWidth * base;
  const h = image.naturalHeight * base;
  ctx.drawImage(image, s / 2 + geo.x - w / 2, s / 2 + geo.y - h / 2, w, h);
}

/** Keep the picture covering the square: pan and zoom cannot show empty corners. */
function clampGeo(geo: Geometry, image: HTMLImageElement | null): Geometry {
  if (!image) return geo;
  const s = 112;
  const base = Math.max(s / image.naturalWidth, s / image.naturalHeight) * geo.zoom;
  const maxX = Math.max(0, (image.naturalWidth * base - s) / 2);
  const maxY = Math.max(0, (image.naturalHeight * base - s) / 2);
  return {
    ...geo,
    x: Math.min(maxX, Math.max(-maxX, geo.x)),
    y: Math.min(maxY, Math.max(-maxY, geo.y)),
  };
}

function zipStem(name: string): string {
  const base = name
    .replace(/\.[^.]+$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return base || "animated-emote";
}

/** Hand control back to the browser between sizes; MessageChannel callbacks are not throttled in background tabs. */
function yieldToUi(): Promise<void> {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => resolve();
    channel.port2.postMessage(0);
  });
}

/** Encode the frames into one looping, transparent GIF at one size. */
function encodeGif(frames: EmoteFrame[], geo: Geometry, delay: number, size: number): Blob {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  const gif = GIFEncoder();
  frames.forEach((frame, index) => {
    drawFramed(canvas, frame.image, geo);
    const { data } = ctx.getImageData(0, 0, size, size);
    const palette = quantize(data, 256, { format: "rgba4444", oneBitAlpha: true });
    const indexArray = applyPalette(data, palette, "rgba4444");
    const transparentIndex = palette.findIndex((color) => (color[3] ?? 255) === 0);
    gif.writeFrame(indexArray, size, size, {
      palette,
      delay,
      transparent: transparentIndex >= 0,
      transparentIndex: transparentIndex >= 0 ? transparentIndex : undefined,
      dispose: 2,
      ...(index === 0 ? { repeat: 0 } : {}),
    });
  });
  gif.finish();
  return new Blob([new Uint8Array(gif.bytes())], { type: "image/gif" });
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/** The sample loop, drawn in code: a blocky magenta face whose mouth opens wider frame by frame. */
function drawSampleFace(ctx: CanvasRenderingContext2D, size: number, step: number) {
  const u = size / 512;
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = "#D6246E";
  roundedRect(ctx, 56 * u, 51 * u, 400 * u, 410 * u, 56 * u);
  ctx.fill();
  ctx.lineWidth = 16 * u;
  ctx.strokeStyle = "#7A1440";
  roundedRect(ctx, 56 * u, 51 * u, 400 * u, 410 * u, 56 * u);
  ctx.stroke();
  ctx.fillStyle = "#FFF9F4";
  ctx.fillRect(136 * u, 170 * u, 80 * u, 80 * u);
  ctx.fillRect(296 * u, 170 * u, 80 * u, 80 * u);
  ctx.fillStyle = "#2B1B23";
  ctx.fillRect(161 * u, 196 * u, 30 * u, 30 * u);
  ctx.fillRect(321 * u, 196 * u, 30 * u, 30 * u);
  const mouthHeights = [40, 100, 170];
  const mouthH = mouthHeights[step] * u;
  const mouthRadius = Math.min(120 * u, mouthH) / 2;
  ctx.fillStyle = "#FFF9F4";
  roundedRect(ctx, 196 * u, 360 * u - mouthH / 2, 120 * u, mouthH, mouthRadius);
  ctx.fill();
  ctx.lineWidth = 12 * u;
  ctx.strokeStyle = "#7A1440";
  roundedRect(ctx, 196 * u, 360 * u - mouthH / 2, 120 * u, mouthH, mouthRadius);
  ctx.stroke();
}

function sampleFaceCanvas(step: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) drawSampleFace(ctx, 512, step);
  return canvas;
}

function sampleFiles(): Promise<File[]> {
  return Promise.all(
    [0, 1, 2].map(
      (step) =>
        new Promise<File>((resolve, reject) => {
          sampleFaceCanvas(step).toBlob((blob) => {
            if (!blob) {
              reject(new Error("sample-blob"));
              return;
            }
            resolve(new File([blob], `animated-sample-${step + 1}.png`, { type: "image/png" }));
          }, "image/png");
        }),
    ),
  );
}

export default function AnimatedEmoteTool({
  ui,
  title,
  lead,
  intro,
}: {
  ui: UiStrings;
  title: ReactNode;
  lead?: ReactNode;
  intro?: ReactNode;
}) {
  const t = ui;
  const [phase, setPhase] = useState<Phase>("idle");
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [frames, setFrames] = useState<EmoteFrame[]>([]);
  const [delay, setDelay] = useState(DEFAULT_DELAY);
  const [geo, setGeo] = useState<Geometry>({ zoom: 1, x: 0, y: 0 });
  const [over, setOver] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [frameIndex, setFrameIndex] = useState(0);
  const [gifs, setGifs] = useState<GifResult[]>([]);
  const [zip, setZip] = useState<{ url: string; name: string } | null>(null);
  const [zipFailed, setZipFailed] = useState(false);
  const [sampleBusy, setSampleBusy] = useState(false);

  const phaseRef = useRef<Phase>("idle");
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const urlsRef = useRef<string[]>([]);
  const trackUrl = useCallback((url: string) => {
    urlsRef.current.push(url);
  }, []);
  useEffect(
    () => () => {
      for (const url of urlsRef.current) URL.revokeObjectURL(url);
    },
    [],
  );

  // The 8-second watchdog: a click that never resolves still gets a terminal state.
  useEffect(() => {
    if (phase !== "working") return;
    const timer = window.setTimeout(() => {
      if (phaseRef.current !== "working") return;
      setPhase("error");
      setErrorCode("timeout");
      setNotice(null);
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [phase]);

  // The loop's playhead.
  useEffect(() => {
    setFrameIndex(0);
  }, [frames]);

  useEffect(() => {
    if (!playing || frames.length < 2) return;
    const timer = window.setInterval(() => {
      setFrameIndex((index) => (index + 1) % frames.length);
    }, delay);
    return () => window.clearInterval(timer);
  }, [playing, delay, frames.length]);

  // The preview ladder redraws whenever the playhead, the crop or the frames move.
  const previewRefs = useRef<Array<HTMLCanvasElement | null>>([]);
  useEffect(() => {
    PREVIEW_SIZES.forEach((size, i) => {
      const canvas = previewRefs.current[i];
      const frame = frames[frameIndex] ?? frames[0];
      if (!canvas || !frame) return;
      if (canvas.width !== size) {
        canvas.width = size;
        canvas.height = size;
      }
      drawFramed(canvas, frame.image, geo);
    });
  }, [frames, frameIndex, geo]);

  // The sample figure: three frames of the sample loop, side by side.
  const stripRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = stripRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    [0, 1, 2].forEach((step) => {
      ctx.drawImage(sampleFaceCanvas(step), 16 + step * 160, 5, 140, 140);
    });
  }, []);

  const resetResults = useCallback(() => {
    setGifs([]);
    setZip(null);
    setZipFailed(false);
    if (phaseRef.current !== "idle") setPhase("idle");
  }, []);

  const decodeFiles = useCallback(
    async (files: File[]): Promise<{ loaded: EmoteFrame[]; failed: string | null }> => {
      const loaded: EmoteFrame[] = [];
      let failed: string | null = null;
      for (const file of files) {
        if (!ACCEPTED.includes(file.type)) {
          failed = failed ?? "unsupported";
          continue;
        }
        if (file.size > MAX_FILE_BYTES) {
          failed = failed ?? "too_large";
          continue;
        }
        const url = URL.createObjectURL(file);
        try {
          const image = await new Promise<HTMLImageElement>((resolve, reject) => {
            const decoded = new Image();
            decoded.onload = () => resolve(decoded);
            decoded.onerror = () => reject(new Error("decode"));
            decoded.src = url;
          });
          trackUrl(url);
          loaded.push({ id: `${frameSeq++}`, name: file.name, url, image });
        } catch {
          URL.revokeObjectURL(url);
          failed = failed ?? "decode";
        }
      }
      return { loaded, failed };
    },
    [trackUrl],
  );

  const failMessage = useCallback(
    (code: string | null) =>
      code === "unsupported"
        ? t.errUnsupported
        : code === "too_large"
          ? t.errTooLarge
          : code === "decode"
            ? t.errAnimatedDecode
            : code === "too_many"
              ? t.errTooManyFrames
              : null,
    [t],
  );

  const addFrames = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      const { loaded, failed } = await decodeFiles(files);
      if (frames.length + loaded.length > MAX_FRAMES) {
        setNotice(t.errTooManyFrames);
        setErrorCode("too_many");
        setPhase("idle");
        return;
      }
      if (loaded.length > 0) {
        setFrames((current) => [...current, ...loaded]);
        resetResults();
      }
      setNotice(failMessage(failed));
      setErrorCode(failed);
      setPhase("idle");
    },
    [decodeFiles, failMessage, frames.length, resetResults, t],
  );

  const exportFrames = useCallback(
    async (list: EmoteFrame[], useDelay: number, useGeo: Geometry, stem: string) => {
      if (list.length === 0) {
        setPhase("error");
        setErrorCode("no_frames");
        setNotice(null);
        return;
      }
      setPhase("working");
      setErrorCode(null);
      setNotice(null);
      setGifs([]);
      setZip(null);
      setZipFailed(false);
      try {
        const built: GifResult[] = [];
        for (const size of EXPORT_SIZES) {
          await yieldToUi();
          const blob = encodeGif(list, useGeo, useDelay, size);
          const url = URL.createObjectURL(blob);
          trackUrl(url);
          built.push({ size, name: `${stem}-${size}.gif`, url, bytes: blob.size, blob });
          setGifs([...built]);
        }
        try {
          const files: Record<string, Uint8Array> = {};
          for (const result of built) files[result.name] = new Uint8Array(await result.blob.arrayBuffer());
          const packed = zipSync(files, { level: 0 });
          const zipBlob = new Blob([packed], { type: "application/zip" });
          const zipUrl = URL.createObjectURL(zipBlob);
          trackUrl(zipUrl);
          setZip({ url: zipUrl, name: `${stem}-animated-emotes.zip` });
        } catch {
          setZipFailed(true);
        }
        setGifs(built);
        setPhase("success");
      } catch {
        setPhase("error");
        setErrorCode("encode");
        setNotice(null);
      }
    },
    [trackUrl],
  );

  const runSample = useCallback(async () => {
    setSampleBusy(true);
    try {
      const files = await sampleFiles();
      const { loaded } = await decodeFiles(files);
      if (loaded.length === 0) throw new Error("sample-empty");
      const centered: Geometry = { zoom: 1, x: 0, y: 0 };
      setFrames(loaded);
      setDelay(DEFAULT_DELAY);
      setGeo(centered);
      setFrameIndex(0);
      setNotice(null);
      setErrorCode(null);
      await exportFrames(loaded, DEFAULT_DELAY, centered, zipStem(loaded[0].name));
    } catch {
      setPhase("error");
      setErrorCode("sample");
      setNotice(t.errUnknown);
    } finally {
      setSampleBusy(false);
    }
  }, [decodeFiles, exportFrames, t]);

  const onPrimary = useCallback(() => {
    try {
      const run =
        frames.length > 0
          ? exportFrames(frames, delay, geo, zipStem(frames[0].name))
          : runSample();
      void run.catch(() => {
        setPhase("error");
        setErrorCode("unknown");
        setNotice(t.errUnknown);
      });
    } catch {
      setPhase("error");
      setErrorCode("unknown");
      setNotice(t.errUnknown);
    }
  }, [delay, exportFrames, frames, geo, runSample, t]);

  const applySetting = (change: () => void) => {
    if (phaseRef.current === "working") return;
    change();
    if (phaseRef.current === "success") {
      setPhase("idle");
      setGifs([]);
      setZip(null);
      setZipFailed(false);
    }
  };

  const moveFrame = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= frames.length) return;
    const next = [...frames];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setFrames(next);
    setFrameIndex((current) => Math.min(current, next.length - 1));
    resetResults();
  };

  const removeFrame = (index: number) => {
    const next = frames.filter((_, position) => position !== index);
    setFrames(next);
    setFrameIndex((current) => Math.min(current, Math.max(0, next.length - 1)));
    resetResults();
  };

  // Pan by pointer on the largest preview, and by keyboard on the same board.
  const dragRef = useRef<{ id: number; x: number; y: number; gx: number; gy: number } | null>(null);
  const onBoardPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is a progressive enhancement here.
    }
    dragRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY, gx: geo.x, gy: geo.y };
  };
  const onBoardPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    setGeo((current) => clampGeo({ ...current, x: drag.gx + dx, y: drag.gy + dy }, frames[0]?.image ?? null));
    if (phaseRef.current === "success") {
      setPhase("idle");
      setGifs([]);
      setZip(null);
      setZipFailed(false);
    }
  };
  const onBoardPointerEnd = () => {
    dragRef.current = null;
  };
  const onBoardKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    const stepSize = event.shiftKey ? 12 : 4;
    let dx = 0;
    let dy = 0;
    if (event.key === "ArrowLeft") dx = -stepSize;
    else if (event.key === "ArrowRight") dx = stepSize;
    else if (event.key === "ArrowUp") dy = -stepSize;
    else if (event.key === "ArrowDown") dy = stepSize;
    else return;
    event.preventDefault();
    applySetting(() => setGeo((current) => clampGeo({ ...current, x: current.x + dx, y: current.y + dy }, frames[0]?.image ?? null)));
  };

  const errorText =
    errorCode === "no_frames"
      ? t.errNoFrames
      : errorCode === "timeout"
        ? t.errTimeout
        : errorCode === "encode"
          ? t.errAnimatedEncode
          : (notice ?? t.errUnknown);

  const warnings: ReactNode[] = [];
  for (const result of gifs) {
    if (TWITCH_SIZES.includes(result.size) && result.bytes > TWITCH_CAP_BYTES) {
      warnings.push(
        <p className="em-warn" key={`twitch-${result.size}`}>
          {formatMessage(t.animatedOverTwitch, { size: result.size, kb: Math.max(1, Math.round(result.bytes / 1024)) })}
        </p>,
      );
    }
    if (result.size === 128 && result.bytes > DISCORD_CAP_BYTES) {
      warnings.push(
        <p className="em-warn" key="discord">
          {formatMessage(t.animatedOverDiscord, { kb: Math.max(1, Math.round(result.bytes / 1024)) })}
        </p>,
      );
    }
  }

  const tilesBlock = (list: GifResult[]) => (
    <div className="em-tiles">
      {list.map((result) => (
        <div className="em-tile" key={result.size}>
          <span className="em-tile-board em-checker" style={{ inlineSize: result.size + 16, blockSize: result.size + 16 }}>
            <img
              src={result.url}
              width={result.size}
              height={result.size}
              alt={formatMessage(t.animatedTileLabel, { size: result.size })}
            />
          </span>
          <span className="em-tile-label">{formatMessage(t.animatedTileLabel, { size: result.size })}</span>
        </div>
      ))}
    </div>
  );

  const downloadsBlock = (
    <div className="em-downloads">
      {gifs.map((result) => (
        <a
          key={result.size}
          className="ss-secondary"
          href={result.url}
          download={result.name}
          data-jtbd-action="emote-download"
          data-state="success"
        >
          {formatMessage(t.animatedDownloadOne, { size: result.size })}
        </a>
      ))}
      {zip && !zipFailed ? (
        <a
          className="ss-primary"
          href={zip.url}
          download={zip.name}
          data-jtbd-action="emote-download"
          data-state="success"
        >
          {t.animatedDownloadZip}
        </a>
      ) : null}
    </div>
  );

  const gif28 = gifs.find((result) => result.size === 28);

  const ladder = (
    <div role="group" aria-label={t.animatedPreviewLabel}>
      <div className="em-anim">
        {PREVIEW_SIZES.map((size, i) => (
          <div className="em-anim-cell" key={size}>
            <span
              className="em-tile-board em-checker em-draggable"
              style={{ inlineSize: size + 16, blockSize: size + 16 }}
              {...(i === 0
                ? {
                    tabIndex: 0,
                    "aria-label": t.dragHint,
                    onPointerDown: onBoardPointerDown,
                    onPointerMove: onBoardPointerMove,
                    onPointerUp: onBoardPointerEnd,
                    onPointerCancel: onBoardPointerEnd,
                    onKeyDown: onBoardKeyDown,
                  }
                : {})}
            >
              <canvas
                ref={(el) => {
                  previewRefs.current[i] = el;
                }}
                width={size}
                height={size}
              />
            </span>
            <span className="em-tile-label">{formatMessage(t.tileLabel, { size })}</span>
          </div>
        ))}
      </div>
      <div className="em-anim-controls">
        <button type="button" className="ss-secondary" aria-pressed={playing} onClick={() => setPlaying((value) => !value)}>
          {playing ? t.animatedPause : t.animatedPlay}
        </button>
      </div>
    </div>
  );

  const inputPart = (
    <>
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          void addFrames(Array.from(event.dataTransfer.files));
        }}
      >
        <Dropzone
          over={over}
          choose={t.animatedChooseFrames}
          file={
            <input
              className="em-file-input"
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
              onChange={(event) => {
                const files = Array.from(event.target.files ?? []);
                event.target.value = "";
                void addFrames(files);
              }}
            />
          }
        >
          <p className="em-stage-note">{t.animatedDropHint}</p>
        </Dropzone>
      </div>
      {frames.length > 0 ? (
        <>
          <ul className="em-frames" aria-label={t.animatedFramesLabel}>
            {frames.map((frame, index) => (
              <li className="em-frame" key={frame.id}>
                <span className="em-frame-thumb em-checker">
                  <img src={frame.url} alt={formatMessage(t.animatedFrameChip, { index: index + 1 })} />
                </span>
                <span className="em-frame-no">{formatMessage(t.animatedFrameChip, { index: index + 1 })}</span>
                <span className="em-frame-btns">
                  <button
                    type="button"
                    onClick={() => moveFrame(index, -1)}
                    disabled={index === 0}
                    aria-label={formatMessage(t.animatedMoveEarlier, { index: index + 1 })}
                    title={formatMessage(t.animatedMoveEarlier, { index: index + 1 })}
                  >
                    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
                      <path d="M9 2 4 7l5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={() => moveFrame(index, 1)}
                    disabled={index === frames.length - 1}
                    aria-label={formatMessage(t.animatedMoveLater, { index: index + 1 })}
                    title={formatMessage(t.animatedMoveLater, { index: index + 1 })}
                  >
                    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
                      <path d="m5 2 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFrame(index)}
                    aria-label={formatMessage(t.animatedRemoveFrame, { index: index + 1 })}
                    title={formatMessage(t.animatedRemoveFrame, { index: index + 1 })}
                  >
                    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
                      <path d="M3 3l8 8M11 3l-8 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                  </button>
                </span>
              </li>
            ))}
          </ul>
          <p className="em-stage-note">{t.animatedSourceNote}</p>
        </>
      ) : null}
      <Fields columns={2}>
        <Field label={t.animatedDelayLabel} htmlFor="animated-delay" value={formatMessage(t.animatedDelayValue, { ms: delay })}>
          <input
            id="animated-delay"
            type="range"
            min={60}
            max={600}
            step={10}
            value={delay}
            onChange={(event) => applySetting(() => setDelay(Number(event.target.value)))}
          />
        </Field>
        <Field label={t.zoomLabel} htmlFor="animated-zoom" value={`${Math.round(geo.zoom * 100)}%`}>
          <input
            id="animated-zoom"
            type="range"
            min={1}
            max={3}
            step={0.05}
            value={geo.zoom}
            onChange={(event) =>
              applySetting(() => setGeo((current) => clampGeo({ ...current, zoom: Number(event.target.value) }, frames[0]?.image ?? null)))
            }
          />
        </Field>
      </Fields>
      {notice ? <p className="em-error" role="status">{notice}</p> : null}
      {frames.length === 0 && phase !== "working" ? <p className="em-stage-note">{t.animatedSampleNote}</p> : null}
      <PrimaryAction
        data-jtbd-action="emote-export"
        data-state={phase}
        disabled={phase === "working"}
        onClick={onPrimary}
        hint={phase === "working" ? t.animatedWorkingLine : undefined}
      >
        {t.animatedMakeEmotes}
      </PrimaryAction>
      {phase === "working" ? (
        <div className="em-progress" role="progressbar" aria-label={t.animatedProgressLabel}>
          <span style={{ inlineSize: `${Math.round((gifs.length / EXPORT_SIZES.length) * 100)}%` }} />
        </div>
      ) : null}
    </>
  );

  const resultPart = (
    <div className="em-stage" data-tool-output="" data-state={phase}>
      {phase === "idle" && frames.length === 0 ? <p className="em-stage-note">{t.animatedStageEmpty}</p> : null}
      {phase === "idle" && frames.length > 0 ? (
        <>
          {ladder}
          {frames.length === 1 ? <p className="em-stage-note">{t.animatedOneFrameNote}</p> : null}
        </>
      ) : null}
      {phase === "working" && gifs.length > 0 ? tilesBlock(gifs) : null}
      {phase === "success" ? (
        <>
          <p className="em-done" data-state="success">
            {zip && !zipFailed ? t.animatedDownloadReady : t.errZip}
          </p>
          {tilesBlock(gifs)}
          {warnings}
          {downloadsBlock}
          <p className="em-table-note">{t.animatedChatLineLabel}</p>
          <div className="em-chat">
            <span className="em-chat-avatar" aria-hidden="true">
              m
            </span>
            <span className="em-chat-line">
              <span className="em-chat-handle">{t.chatHandle}:</span>
              {gif28 ? (
                <img
                  className="em-chat-emote"
                  src={gif28.url}
                  width={28}
                  height={28}
                  alt={formatMessage(t.animatedTileLabel, { size: 28 })}
                />
              ) : null}
              <span>{t.chatMessage}</span>
            </span>
          </div>
        </>
      ) : null}
      {phase === "error" ? (
        <p className="em-error" data-state="error">
          {errorText}
        </p>
      ) : null}
    </div>
  );

  const examples = (
    <figure className="em-sample" data-shipsite-sample>
      <canvas
        className="em-sample-src em-sample-wide em-checker"
        ref={stripRef}
        width={512}
        height={150}
        role="img"
        aria-label={t.animatedSampleAlt}
      />
      <div className="em-sample-body">
        <button type="button" className="ss-secondary" onClick={() => void runSample()} aria-busy={sampleBusy || undefined}>
          {t.animatedSampleFigureAction}
        </button>
        <figcaption>{t.animatedSampleCaption}</figcaption>
      </div>
    </figure>
  );

  return (
    <HeroTool id="tool" title={title} lead={lead} intro={intro} examples={examples}>
      <div
        data-capability="emote-export"
        data-operation="file-transform"
        data-state={phase}
        data-error={phase === "error" ? (errorCode ?? "error") : undefined}
      >
        <ToolFrame
          id="animated-emote-maker"
          label={t.animatedToolLabel}
          input={inputPart}
          result={resultPart}
          state={phase}
          error={phase === "error" ? (errorCode ?? "error") : undefined}
        />
      </div>
    </HeroTool>
  );
}
