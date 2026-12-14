export interface PlanPageImage {
  page: number;
  dataUrl: string;
}

export const MAX_IMPORT_PAGES = 6;
const TARGET_WIDTH = 1800;
const GRID_COLOR = "rgba(0, 84, 190, 0.34)";
const GRID_STRONG = "rgba(0, 84, 190, 0.5)";
const LABEL_COLOR = "rgba(0, 58, 140, 0.95)";

function canvasToJpeg(canvas: HTMLCanvasElement): string {
  return canvas.toDataURL("image/jpeg", 0.86);
}

function drawGrid(canvas: HTMLCanvasElement): void {
  const context = canvas.getContext("2d");
  if (!context) return;
  const width = canvas.width;
  const height = canvas.height;
  const scaleX = width / 1000;
  const unitsY = Math.max(10, Math.round(((height / width) * 1000) / 10) * 10);
  const scaleY = height / unitsY;
  const unit = Math.max(50, Math.round(Math.min(width, height) / 18 / 50) * 50);
  const fontSize = Math.max(11, Math.round(width / 130));

  context.save();
  context.lineWidth = 1;
  context.font = `600 ${fontSize}px Inter, Arial, sans-serif`;
  context.textBaseline = "top";

  for (let x = 0; x <= 1000; x += unit) {
    context.strokeStyle = x % (unit * 2) === 0 ? GRID_STRONG : GRID_COLOR;
    context.beginPath();
    context.moveTo(x * scaleX, 0);
    context.lineTo(x * scaleX, height);
    context.stroke();
  }
  for (let y = 0; y <= unitsY; y += unit) {
    context.strokeStyle = y % (unit * 2) === 0 ? GRID_STRONG : GRID_COLOR;
    context.beginPath();
    context.moveTo(0, y * scaleY);
    context.lineTo(width, y * scaleY);
    context.stroke();
  }

  const label = (text: string, x: number, y: number, align: "left" | "right" | "center") => {
    context.textAlign = align;
    context.lineWidth = 3;
    context.strokeStyle = "rgba(255,255,255,0.9)";
    context.strokeText(text, x, y);
    context.lineWidth = 1;
    context.fillStyle = LABEL_COLOR;
    context.fillText(text, x, y);
  };

  for (let x = 0; x <= 1000; x += unit * 2) {
    label(String(x), Math.min(width - 4, x * scaleX + 3), 3, "left");
    label(String(x), Math.min(width - 4, x * scaleX + 3), height - fontSize - 3, "left");
  }
  for (let y = unit * 2; y < unitsY; y += unit * 2) {
    label(String(y), 3, Math.min(height - fontSize, y * scaleY + 2), "left");
    label(String(y), width - 3, Math.min(height - fontSize, y * scaleY + 2), "right");
  }

  const caption = `Grid x 0-1000 · y 0-${unitsY}`;
  context.font = `700 ${Math.round(fontSize * 1.15)}px Inter, Arial, sans-serif`;
  context.textAlign = "left";
  context.lineWidth = 4;
  context.strokeStyle = "rgba(255,255,255,0.92)";
  context.strokeText(caption, 10, 8 + fontSize * 1.3);
  context.lineWidth = 1;
  context.fillStyle = LABEL_COLOR;
  context.fillText(caption, 10, 8 + fontSize * 1.3);
  context.restore();
}

function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext("2d");
  if (context) {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  return canvas;
}

let workerConfigured = false;

async function pdfjsModule() {
  const pdfjs = await import("pdfjs-dist");
  if (!workerConfigured) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url,
    ).toString();
    workerConfigured = true;
  }
  return pdfjs;
}

async function renderPdf(file: File, maxPages: number): Promise<PlanPageImage[]> {
  const pdfjs = await pdfjsModule();
  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjs.getDocument({ data });
  const document = await loadingTask.promise;
  try {
    const pageCount = Math.min(document.numPages, maxPages);
    const images: PlanPageImage[] = [];
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const base = page.getViewport({ scale: 1 });
      const scale = Math.min(3, TARGET_WIDTH / base.width);
      const viewport = page.getViewport({ scale });
      const canvas = makeCanvas(viewport.width, viewport.height);
      await page.render({ canvas, viewport }).promise;
      drawGrid(canvas);
      images.push({ page: pageNumber, dataUrl: canvasToJpeg(canvas) });
      page.cleanup();
    }
    return images;
  } finally {
    await loadingTask.destroy();
  }
}

async function renderImage(file: File): Promise<PlanPageImage[]> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const width = Math.min(TARGET_WIDTH, bitmap.width);
    const height = Math.round((bitmap.height / bitmap.width) * width);
    const canvas = makeCanvas(width, height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("The image could not be drawn.");
    context.drawImage(bitmap, 0, 0, width, height);
    drawGrid(canvas);
    return [{ page: 1, dataUrl: canvasToJpeg(canvas) }];
  } finally {
    bitmap.close();
  }
}

export async function planImagesFromFile(file: File, maxPages = MAX_IMPORT_PAGES): Promise<PlanPageImage[]> {
  if (maxPages < 1) return [];
  if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
    return renderPdf(file, maxPages);
  }
  return renderImage(file);
}
