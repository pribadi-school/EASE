"use client";

import { useEffect, useRef, useState } from "react";
import SignaturePad from "signature_pad";
import { clearSignatureAction, saveSignatureAction } from "@/app/(invigilator)/invigilator/report/[sessionId]/[roomId]/actions";

/** PNG of only the drawn strokes (plus a small margin), so the signature fills the PDF slot. */
function croppedPng(c: HTMLCanvasElement): string {
  const ctx = c.getContext("2d")!;
  const { width, height } = c;
  const px = ctx.getImageData(0, 0, width, height).data;
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (px[(y * width + x) * 4 + 3] > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return c.toDataURL("image/png");
  const pad = 8;
  const w = maxX - minX + 1 + pad * 2;
  const h = maxY - minY + 1 + pad * 2;
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  out.getContext("2d")!.drawImage(c, minX - pad, minY - pad, w, h, 0, 0, w, h);
  return out.toDataURL("image/png");
}

export function SignatureField(props: { reportId: number; fileId: number | null; locked: boolean; onChange: (has: boolean) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pad = useRef<SignaturePad | null>(null);
  const [fileId, setFileId] = useState(props.fileId);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">(props.fileId ? "saved" : "idle");
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // A signature saved earlier is shown as an image; one drawn now stays on the canvas,
  // so a pause between strokes doesn't freeze it half-way.
  const [showImage, setShowImage] = useState(props.fileId !== null);
  const drawing = !showImage && !props.locked;

  useEffect(() => {
    if (!drawing || !canvas.current) return;
    const c = canvas.current;
    const resize = () => {
      const ratio = Math.max(window.devicePixelRatio || 1, 1);
      const w = c.offsetWidth * ratio;
      const h = c.offsetHeight * ratio;
      if (c.width === w && c.height === h) return; // phones fire resize when the address bar hides
      const strokes = pad.current?.toData() ?? [];
      c.width = w;
      c.height = h;
      c.getContext("2d")!.scale(ratio, ratio);
      pad.current?.clear();
      if (strokes.length) pad.current?.fromData(strokes);
    };
    pad.current = new SignaturePad(c, { penColor: "#1a237e", minWidth: 0.8, maxWidth: 2.4, backgroundColor: "rgba(0,0,0,0)" });
    resize();
    const save = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(async () => {
        if (!pad.current || pad.current.isEmpty()) return;
        setState("saving");
        try {
          const res = await saveSignatureAction(props.reportId, croppedPng(canvas.current!));
          if (res.ok) {
            setFileId(res.fileId);
            setState("saved");
            setMessage(null);
            props.onChange(true);
          } else {
            setState("error");
            setMessage(res.message);
          }
        } catch {
          setState("error");
          setMessage("Not saved yet — check the connection, then draw again.");
        }
      }, 900);
    };
    pad.current.addEventListener("endStroke", save);
    window.addEventListener("resize", resize);
    return () => {
      pad.current?.removeEventListener("endStroke", save);
      pad.current?.off();
      window.removeEventListener("resize", resize);
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawing]);

  const clear = async () => {
    if (props.locked) return;
    if (timer.current) clearTimeout(timer.current);
    pad.current?.clear();
    if (fileId !== null) {
      await clearSignatureAction(props.reportId);
      setFileId(null);
      props.onChange(false);
    }
    setShowImage(false);
    setState("idle");
    setMessage(null);
  };

  return (
    <div id="signature">
      <div className="relative h-36 overflow-hidden rounded-xl border-[1.5px] border-dashed border-line bg-white">
        {showImage && fileId !== null ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/files/${fileId}`} alt="Your signature" className="h-full w-full object-contain" />
        ) : (
          <canvas ref={canvas} className="h-full w-full touch-none" aria-label="Draw your signature here" />
        )}
        {fileId === null && state === "idle" && !props.locked && <span className="pointer-events-none absolute bottom-2 left-3 text-xs text-muted">Sign here with your finger or mouse</span>}
      </div>
      <div className="mt-1.5 flex items-center justify-between text-xs">
        <span className={state === "error" ? "text-accent" : "text-muted"}>
          {message ?? (state === "saving" ? "Saving signature…" : state === "saved" ? "Signature saved" : "")}
        </span>
        {!props.locked && (
          <button type="button" onClick={clear} className="rounded-lg px-2 py-1 font-semibold text-muted hover:bg-canvas hover:text-ink">
            Clear
          </button>
        )}
      </div>
    </div>
  );
}
