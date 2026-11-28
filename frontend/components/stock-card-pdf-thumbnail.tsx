"use client";

import { useEffect, useRef, useState } from "react";
import { FilePdfIcon } from "@phosphor-icons/react";
import type { PDFDocumentLoadingTask } from "pdfjs-dist";

/** `file`: a File picked in this session, or the (signed) URL of a stored PDF. */
export function StockCardPdfThumbnail({ file }: { file: File | string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let loading: PDFDocumentLoadingTask | undefined;

    async function renderThumbnail(target: HTMLCanvasElement) {
      try {
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        const data = typeof file === "string"
          ? await fetch(file).then((response) => {
            if (!response.ok) throw new Error("PDF unavailable");
            return response.arrayBuffer();
          })
          : await file.arrayBuffer();
        if (cancelled) return;

        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
          import.meta.url,
        ).href;
        loading = pdfjs.getDocument({ data });
        const document = await loading.promise;
        const page = await document.getPage(1);
        const original = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: 480 / Math.max(original.width, original.height) });
        target.width = Math.ceil(viewport.width);
        target.height = Math.ceil(viewport.height);
        await page.render({ canvas: target, viewport }).promise;
        if (!cancelled) setReady(true);
      } catch {
        // PDFs that cannot be previewed still have a document icon and can be opened.
      } finally {
        if (!cancelled) void loading?.destroy().catch(() => {});
      }
    }

    void renderThumbnail(canvas);
    return () => {
      cancelled = true;
      void loading?.destroy().catch(() => {});
    };
  }, [file]);

  return (
    <span aria-hidden="true" className="absolute inset-0 grid place-items-center">
      {!ready && <FilePdfIcon weight="duotone" className="size-10 text-muted-foreground" />}
      <canvas ref={canvasRef} hidden={!ready} className="max-h-full max-w-full object-contain" />
    </span>
  );
}
