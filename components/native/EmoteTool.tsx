"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { zipSync } from "fflate";
import { HeroTool, ToolFrame, Dropzone, PrimaryAction, Field } from "@/components/Layout";
import { formatBytes } from "@/lib/capability-runtime";
import { GIFEncoder, quantize, applyPalette } from "gifenc";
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
/** 7TV accepts 64–256px square emotes; this preset exports both ends of
    the range into one ZIP (chat-size preview at 64px). */
const SIZES_7TV = [256, 64] as const;
type Preset = "twitch" | "7tv" | "discord";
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

type DecodedFrame = { image: CanvasImageSource; width: number; height: number; delayMs: number };

/** Decode an animated GIF or APNG into its frames where the browser offers
    WebCodecs' ImageDecoder; without it the export degrades to the still PNG. */
async function decodeFrames(file: File, maxFrames = 24): Promise<DecodedFrame[]> {
  type Decoder = {
    tracks: { selected: { frameCount?: number } };
    completed: Promise<unknown>;
    decode(options: { frameIndex: number }): Promise<{ frames: VideoFrame[] }>;
  };
  const DecoderCtor = (globalThis as unknown as { ImageDecoder?: new (init: { data: ArrayBuffer; type: string }) => Decoder }).ImageDecoder;
  if (!DecoderCtor) throw new Error("no_decoder");
  const data = await file.arrayBuffer();
  const decoder = new DecoderCtor({ data, type: file.type || "image/gif" });
  const count = Math.min(decoder.tracks.selected.frameCount ?? 0, maxFrames);
  if (count <= 1) throw new Error("still");
  const frames: DecodedFrame[] = [];
  for (let frameIndex = 0; frameIndex < count; frameIndex += 1) {
    const result = await decoder.decode({ frameIndex });
    const frame = result.frames[0];
    const bitmap = await createImageBitmap(frame);
    frames.push({
      image: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      delayMs: Math.min(1000, Math.max(20, Math.round((frame.duration ?? 100000) / 1000))),
    });
    frame.close();
  }
  await decoder.completed.catch(() => {});
  return frames;
}

function isAnimatedFile(file: File): boolean {
  return /gif|apng/.test(file.type) || /\.(gif|apng)$/i.test(file.name);
}

/** Encode decoded frames into one looping 128px GIF beside the static PNG —
    the same pipeline the animated emote maker ships: rgba4444 quantization
    with one-bit alpha, full disposal between frames, endless repeat. */
function encodeDiscordGif(frames: DecodedFrame[], size: number, zoom: number, offset: { x: number; y: number }): Blob {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  const gif = GIFEncoder();
  frames.forEach((frame, frameNumber) => {
    const geo = frameInto(frame.width, frame.height, size, zoom, offset);
    context.clearRect(0, 0, size, size);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(frame.image, geo.dx, geo.dy, geo.width, geo.height);
    const { data } = context.getImageData(0, 0, size, size);
    const palette = quantize(data, 256, { format: "rgba4444", oneBitAlpha: true });
    const indexArray = applyPalette(data, palette, "rgba4444");
    const transparentIndex = palette.findIndex((color) => (color[3] ?? 255) === 0);
    gif.writeFrame(indexArray, size, size, {
      palette,
      delay: frame.delayMs,
      transparent: transparentIndex >= 0,
      transparentIndex: transparentIndex >= 0 ? transparentIndex : undefined,
      dispose: 2,
      ...(frameNumber === 0 ? { repeat: 0 } : {}),
    });
  });
  gif.finish();
  return new Blob([new Uint8Array(gif.bytes())], { type: "image/gif" });
}

export default function EmoteTool({ ui, sampleSrc, title, intro, defaultPreset }: {
  ui: UiStrings;
  sampleSrc: string;
  title: string;
  intro: string;
  /** The preset the tool opens on; a quiet in-card switch can change it
      without clearing the loaded picture or the framing edits. */
  defaultPreset?: Preset;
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
  const [discord, setDiscord] = useState<{ url: string; bytes: number; zoom: number; offset: { x: number; y: number }; pack?: { url: string; name: string; gifBytes: number } } | null>(null);
  const [discordBusy, setDiscordBusy] = useState(false);
  const [preset, setPreset] = useState<Preset>(defaultPreset ?? "twitch");

  const inputRef = useRef<HTMLInputElement>(null);
  const sourceRef = useRef<HTMLImageElement | null>(null);
  const fileRef = useRef<File | null>(null);
  const workingRef = useRef(false);
  const phaseRef = useRef(phase);
  const resultRef = useRef<HTMLDivElement>(null);
  const createdUrls = useRef<string[]>([]);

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
    const looksLikeImage = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/apng"].includes(file.type)
      || /\.(png|jpe?g|webp|gif|apng)$/i.test(file.name);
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
    fileRef.current = file;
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

  /** The real pipeline: draw the active preset's sizes, then pack the ZIP. */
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
    if (workingRef.current) return;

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
      const sizes = preset === "7tv" ? SIZES_7TV : SIZES;
      for (const size of sizes) {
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
        setProgress(10 + Math.round(((made.length) / sizes.length) * 50));
      }
      let packed: { url: string; name: string } | null = null;
      try {
        const stem = fileName.replace(/\.[^.]+$/, "").replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "emote";
        const files: Record<string, Uint8Array> = {};
        for (const tile of made) files[`${stem}-${tile.size}.png`] = new Uint8Array(await tile.blob.arrayBuffer());
        const zipped = zipSync(files, { level: 0 });
        packed = { url: trackUrl(URL.createObjectURL(new Blob([zipped], { type: "application/zip" }))), name: preset === "7tv" ? `${stem}-7tv-emotes.zip` : `${stem}-emotes.zip` };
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
  }, [fileName, offset, preset, trackUrl, ui, zoom]);

  /** Switch the export preset without touching the loaded picture or the
      framing edits; only the stale result (the other preset's sizes) clears.
      A switch is ignored while a run is in flight. */
  const switchPreset = useCallback((next: Preset) => {
    if (next === preset || workingRef.current) return;
    setPreset(next);
    clearResult();
    setErrorText(null);
    setErrorCode(null);
    setPhase("idle");
  }, [clearResult, preset]);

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
    fileRef.current = null;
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

  /** The sample: the same pipeline on the bundled picture, run on the spot. */
  const runSample = useCallback(async () => {
    if (sampleBusy || workingRef.current) return;
    setSampleBusy(true);
    try {
      const response = await fetch(sampleSrc);
      const blob = await response.blob();
      const file = new File([blob], "emote-sample.png", { type: "image/png" });
      const image = await loadFile(file);
      await runNow(image);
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
  }, [loadFile, runNow, sampleBusy, sampleSrc]);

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
    if (!image || workingRef.current) {
      if (!image) inputRef.current?.click();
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

  /** The Discord emoji page's export: the 128px PNG through the same drafts
      compressor, plus the looping GIF when the source itself is animated —
      both packed into one download. A still source, or a browser without
      the animated decoder, simply exports the static PNG. */
  const runDiscordExport = useCallback(async () => {
    const image = sourceRef.current;
    if (workingRef.current && phaseRef.current !== "working") workingRef.current = false;
    if (!image || workingRef.current) {
      if (!image) inputRef.current?.click();
      return;
    }
    workingRef.current = true;
    setDiscordBusy(true);
    setPhase("working");
    setErrorText(null);
    setErrorCode(null);
    try {
      let png: { url: string; blob: Blob } | null = null;
      for (const draft of DISCORD_DRAFTS) {
        const blob = await drawSquare(image, DISCORD_SIZE, zoom, offset, draft);
        if (blob.size <= DISCORD_MAX) {
          png = { url: trackUrl(URL.createObjectURL(blob)), blob };
          break;
        }
      }
      if (!png) {
        setErrorCode("discord_size");
        setErrorText(ui.discordFail);
        setPhase("error");
        return;
      }
      let pack: { url: string; name: string; gifBytes: number } | undefined;
      const file = fileRef.current;
      if (file && isAnimatedFile(file)) {
        try {
          const frames = await decodeFrames(file);
          const gif = encodeDiscordGif(frames, DISCORD_SIZE, zoom, offset);
          if (gif.size <= DISCORD_MAX) {
            const stem = fileName.replace(/\.[^.]+$/, "").replace(/[^\w-]+/g, "-") || "emote";
            const archive = zipSync({
              [`${stem}-discord-128.png`]: new Uint8Array(await png.blob.arrayBuffer()),
              [`${stem}-discord-128.gif`]: new Uint8Array(await gif.arrayBuffer()),
            });
            pack = {
              url: trackUrl(URL.createObjectURL(new Blob([archive], { type: "application/zip" }))),
              name: `${stem}-discord-emoji.zip`,
              gifBytes: gif.size,
            };
          }
        } catch {
          // No animated decoder, or a frame that would not encode: the
          // static PNG already succeeded, so the run completes with it.
        }
      }
      setDiscord({ url: png.url, bytes: png.blob.size, zoom, offset, pack });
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
  }, [drawSquare, fileName, offset, trackUrl, ui, zoom]);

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
      <div className="em-preset" role="group" aria-label={ui.presetLabel}>
        <span className="em-preset-label">{ui.presetLabel}</span>
        <button type="button" className={`em-preset-btn${preset === "twitch" ? " is-active" : ""}`} aria-pressed={preset === "twitch"} onClick={() => switchPreset("twitch")}>{ui.presetTwitch}</button>
        <button type="button" className={`em-preset-btn${preset === "7tv" ? " is-active" : ""}`} aria-pressed={preset === "7tv"} onClick={() => switchPreset("7tv")}>{ui.preset7tv}</button>
        <button type="button" className={`em-preset-btn${preset === "discord" ? " is-active" : ""}`} aria-pressed={preset === "discord"} onClick={() => switchPreset("discord")}>{ui.presetDiscord}</button>
      </div>
      <PrimaryAction
        data-jtbd-action="emote-export"
        data-state={phase}
        aria-busy={phase === "working" || undefined}
        onClick={() => { void (ready ? (preset === "discord" ? runDiscordExport() : runNow()) : runSample()).catch(() => {
          // The action handler never swallows a rejection: a run that throws
          // without setting its own terminal state still lands on "error".
          if (phaseRef.current !== "error") {
            setErrorCode("unknown");
            setErrorText(ui.errUnknown);
            setPhase("error");
          }
        }); }}
      >
        {phase === "working" ? ui.workingLine : preset === "discord" ? ui.makeDiscord : ui.makeEmotes}
      </PrimaryAction>
      {ready && preset === "twitch" ? (
        <button
          type="button"
          className="ss-secondary em-discord-btn"
          data-jtbd-action="discord-export"
          data-state={discordBusy ? "working" : discord ? "success" : "idle"}
          aria-busy={discordBusy || undefined}
          onClick={() => { void runDiscord().catch(() => {}); }}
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
              <img className="em-chat-emote" style={preset === "7tv" ? { inlineSize: 64, blockSize: 64 } : undefined} src={tiles.find((tile) => tile.size === (preset === "7tv" ? 64 : 28))?.url} alt={formatMessage(ui.tileLabel, { size: preset === "7tv" ? 64 : 28 })} />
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
            <a className="ss-primary" href={zip.url} download={zip.name} data-jtbd-action="emote-download" data-state="success">{preset === "7tv" ? ui.downloadZip7tv : ui.downloadZip}</a>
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
          {discord?.pack ? (
            <>
              <a className="ss-primary" href={discord.pack.url} download={discord.pack.name}
                data-jtbd-action="discord-download" data-state="success">
                {ui.discordPackDownload}
              </a>
              <p className="ss-hint">{formatMessage(ui.discordAnimatedNote, { kb: Math.max(1, Math.round(discord.pack.gifBytes / 1024)) })}</p>
            </>
          ) : null}
        </div>
      ) : null}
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
            <button type="button" className="ss-secondary" onClick={runSample} aria-busy={sampleBusy || undefined}>
              {ui.sampleFigureAction}
            </button>
            <figcaption>{ui.sampleCaption}</figcaption>
          </div>
        </figure>
      }
    >
      <div data-capability="emote-export" data-operation="file-transform" data-state={phase} data-error={phase === "error" ? (errorCode ?? "error") : undefined}>
        <ToolFrame id="emote-maker" label={preset === "7tv" ? ui.toolLabel7tv : ui.toolLabel} input={inputPart} result={resultPart} state={phase} error={errorCode ?? undefined} />
      </div>
    </HeroTool>
  );
}
