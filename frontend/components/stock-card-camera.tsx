"use client";

import { useEffect, useRef, useState } from "react";
import { CameraIcon, CheckIcon, FilePlusIcon, FileTextIcon, XIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { DialogTitle } from "@/components/ui/dialog";
import { primary } from "@/components/listing-ui";

function stopCamera(stream: MediaStream | undefined) {
  stream?.getTracks().forEach((track) => track.stop());
}

export function StockCardCamera({ onCapture, onNextDocument, onDone }: {
  onCapture: (image: Blob) => void;
  onNextDocument: () => void;
  onDone: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const captureInProgress = useRef(false);
  const [ready, setReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [pagesByDocument, setPagesByDocument] = useState<number[]>([]);
  const [documentIndex, setDocumentIndex] = useState(0);
  const pageCount = pagesByDocument[documentIndex] ?? 0;
  const [cameraError, setCameraError] = useState("");
  const [captureError, setCaptureError] = useState("");

  useEffect(() => {
    let closed = false;
    let stream: MediaStream | undefined;
    const preview = video.current;
    if (!preview || !navigator.mediaDevices?.getUserMedia) return;

    async function startCamera(element: HTMLVideoElement) {
      try {
        const camera = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } },
        });
        if (closed) {
          stopCamera(camera);
          return;
        }
        stream = camera;
        element.srcObject = camera;
        await element.play();
      } catch {
        if (!closed) {
          stopCamera(stream);
          setReady(false);
          setCameraError("Couldn’t open the camera. Check camera permissions or upload an image instead.");
        }
      }
    }

    void startCamera(preview);
    return () => {
      closed = true;
      stopCamera(stream);
      preview.srcObject = null;
    };
  }, []);

  async function capture() {
    const frame = video.current;
    if (!frame?.videoWidth || !frame.videoHeight || frame.readyState < 2 || captureInProgress.current) return;

    captureInProgress.current = true;
    setCapturing(true);
    setCaptureError("");

    try {
      const canvas = document.createElement("canvas");
      // Match the centered crop used by the fullscreen preview.
      const aspect = frame.clientWidth / frame.clientHeight;
      const width = Math.min(frame.videoWidth, frame.videoHeight * aspect);
      const height = Math.min(frame.videoHeight, frame.videoWidth / aspect);
      const scale = Math.min(1, 2600 / Math.max(width, height));
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas unavailable");
      context.drawImage(
        frame, (frame.videoWidth - width) / 2, (frame.videoHeight - height) / 2, width, height,
        0, 0, canvas.width, canvas.height,
      );
      const image = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.94));
      if (!image) throw new Error("Photo unavailable");
      if (video.current !== frame) return;
      onCapture(image);
      setPagesByDocument((documents) => {
        const next = [...documents];
        next[documentIndex] = (next[documentIndex] ?? 0) + 1;
        return next;
      });
    } catch {
      setCaptureError("Couldn’t take the photo. Try again.");
    } finally {
      captureInProgress.current = false;
      setCapturing(false);
    }
  }

  return (
    <>
      <DialogTitle className="sr-only">Scan stock cards</DialogTitle>
      <video
        ref={video}
        autoPlay
        playsInline
        muted
        aria-label="Camera preview"
        onCanPlay={() => setReady(true)}
        onEmptied={() => setReady(false)}
        className="absolute inset-0 h-full w-full object-cover"
      />
      {pagesByDocument.length === 0 && (
        <Button
          type="button"
          size="lg"
          variant="outline"
          className="absolute top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] bg-card text-foreground"
          disabled={capturing}
          onClick={onDone}
        >
          <XIcon weight="duotone" aria-hidden="true" /> Cancel
        </Button>
      )}
      <div className="absolute inset-x-0 bottom-0 grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-end gap-x-3 gap-y-2 pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] text-white">
        {cameraError && <p role="alert" className="col-span-2 justify-self-center rounded-md bg-black/75 px-3 py-2">{cameraError}</p>}
        {captureError && <p role="alert" className="col-span-2 justify-self-center rounded-md bg-black/75 px-3 py-2">{captureError}</p>}
        <p role="status" className="sr-only">Document {documentIndex + 1}, {pageCount} {pageCount === 1 ? "page" : "pages"} captured.</p>
        {pagesByDocument.length > 0 && (
          <div className="card-surface col-start-1 row-start-2 w-fit min-w-0 max-w-full justify-self-start px-3 py-2 text-(--brand-ink)">
            <ol aria-label="Captured documents" className="flex gap-2 overflow-x-auto">
              {pagesByDocument.map((pages, index) => (
                <li key={index} aria-current={index === documentIndex ? "true" : undefined} className="grid min-w-8 shrink-0 justify-items-center rounded-md px-1 py-0.5 aria-current:bg-(--brand-tint)">
                  <FileTextIcon weight="duotone" aria-hidden="true" className="size-6" />
                  <span className="text-xs tabular-nums">
                    <span className="sr-only">Document {index + 1}, </span>{pages}<span className="sr-only"> {pages === 1 ? "page" : "pages"}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )}
        <div className="col-start-2 row-start-2 flex max-w-[65vw] flex-wrap items-center justify-end gap-2 justify-self-end sm:max-w-none">
          <Button type="button" size="lg" className={primary} disabled={!ready || capturing} onClick={capture}>
            <CameraIcon weight="duotone" aria-hidden="true" /> Take page photo
          </Button>
          <Button
            type="button"
            size="lg"
            variant="outline"
            className="bg-card text-foreground"
            disabled={capturing || pageCount === 0}
            onClick={() => {
              if (captureInProgress.current) return;
              onNextDocument();
              setDocumentIndex(pagesByDocument.length);
            }}
          >
            <FilePlusIcon weight="duotone" aria-hidden="true" /> Next document
          </Button>
          <Button type="button" size="lg" variant="outline" className="bg-card text-foreground" disabled={capturing || pagesByDocument.length === 0} onClick={onDone}>
            <CheckIcon weight="duotone" aria-hidden="true" /> Done
          </Button>
        </div>
      </div>
    </>
  );
}
