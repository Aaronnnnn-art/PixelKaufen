const PRICE_PER_PIXEL_CENTS = 101;
const GRID_SIZE = 1000;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

const canvas = document.querySelector("#pixel-canvas");
const context = canvas.getContext("2d");
const countOutput = document.querySelector("#pixel-count");
const sizeOutput = document.querySelector("#selection-size");
const priceOutput = document.querySelector("#total-price");
const coordinateOutput = document.querySelector("#canvas-coordinate");
const imageInput = document.querySelector("#image-upload");
const fileInfo = document.querySelector("#upload-file");
const fileNameOutput = document.querySelector("#upload-file-name");
const uploadError = document.querySelector("#upload-error");
const removeImageButton = document.querySelector("#remove-image");
const reviewButton = document.querySelector("#review-selection");
const reviewDialog = document.querySelector("#review-dialog");
const reviewPixelCount = document.querySelector("#review-pixel-count");
const reviewSelectionSize = document.querySelector("#review-selection-size");
const reviewTotalPrice = document.querySelector("#review-total-price");
const reviewImageRow = document.querySelector("#review-image-row");
const reviewImageName = document.querySelector("#review-image-name");

let selection = null;
let selectionStart = null;
let isSelecting = false;
let uploadedImage = null;
let uploadedImageUrl = null;
let pendingImageUrl = null;

function drawCanvas() {
  context.clearRect(0, 0, GRID_SIZE, GRID_SIZE);
  context.fillStyle = "#10120f";
  context.fillRect(0, 0, GRID_SIZE, GRID_SIZE);

  const glow = context.createRadialGradient(495, 435, 80, 500, 500, 680);
  glow.addColorStop(0, "rgba(172, 142, 70, .075)");
  glow.addColorStop(1, "rgba(14, 16, 15, 0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, GRID_SIZE, GRID_SIZE);

  context.strokeStyle = "rgba(211, 190, 132, .055)";
  context.lineWidth = 1;
  for (let coordinate = 20; coordinate < GRID_SIZE; coordinate += 20) {
    context.beginPath();
    context.moveTo(coordinate + .5, 0);
    context.lineTo(coordinate + .5, GRID_SIZE);
    context.moveTo(0, coordinate + .5);
    context.lineTo(GRID_SIZE, coordinate + .5);
    context.stroke();
  }

  context.strokeStyle = "rgba(226, 205, 149, .085)";
  context.strokeRect(.5, .5, GRID_SIZE - 1, GRID_SIZE - 1);

  if (selection && uploadedImage) {
    context.save();
    context.beginPath();
    context.rect(selection.x, selection.y, selection.width, selection.height);
    context.clip();
    context.globalAlpha = .83;
    const scale = Math.min(selection.width / uploadedImage.width, selection.height / uploadedImage.height);
    const imageWidth = uploadedImage.width * scale;
    const imageHeight = uploadedImage.height * scale;
    context.drawImage(
      uploadedImage,
      selection.x + (selection.width - imageWidth) / 2,
      selection.y + (selection.height - imageHeight) / 2,
      imageWidth,
      imageHeight,
    );
    context.fillStyle = "rgba(14, 15, 13, .22)";
    context.fillRect(selection.x, selection.y, selection.width, selection.height);
    context.restore();
  }

  if (selection) {
    context.fillStyle = "rgba(215, 183, 107, .22)";
    context.fillRect(selection.x, selection.y, selection.width, selection.height);
    context.strokeStyle = "#f0d48b";
    context.lineWidth = 2;
    context.strokeRect(selection.x + 1, selection.y + 1, selection.width - 2, selection.height - 2);
    drawSelectionHandles();
  }
}

function drawSelectionHandles() {
  const points = [
    [selection.x, selection.y],
    [selection.x + selection.width, selection.y],
    [selection.x, selection.y + selection.height],
    [selection.x + selection.width, selection.y + selection.height],
  ];
  context.fillStyle = "#f0d48b";
  for (const [x, y] of points) {
    context.fillRect(x - 3, y - 3, 6, 6);
  }
}

function updateSelection(start, end) {
  const left = Math.min(start.x, end.x);
  const top = Math.min(start.y, end.y);
  selection = {
    x: left,
    y: top,
    width: Math.abs(end.x - start.x) + 1,
    height: Math.abs(end.y - start.y) + 1,
  };
  updateSummary();
  drawCanvas();
}

function updateSummary() {
  const pixelCount = selection ? selection.width * selection.height : 0;
  const totalCents = pixelCount * PRICE_PER_PIXEL_CENTS;
  countOutput.textContent = pixelCount.toLocaleString("de-DE");
  sizeOutput.textContent = selection
    ? `${selection.width.toLocaleString("de-DE")} × ${selection.height.toLocaleString("de-DE")} px`
    : "— × — px";
  priceOutput.textContent = (totalCents / 100).toLocaleString("de-DE", {
    style: "currency",
    currency: "EUR",
  });
}

function canvasPoint(event) {
  const bounds = canvas.getBoundingClientRect();
  const x = Math.floor(((event.clientX - bounds.left) / bounds.width) * GRID_SIZE);
  const y = Math.floor(((event.clientY - bounds.top) / bounds.height) * GRID_SIZE);
  return {
    x: Math.max(0, Math.min(GRID_SIZE - 1, x)),
    y: Math.max(0, Math.min(GRID_SIZE - 1, y)),
  };
}

canvas.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 && event.pointerType === "mouse") return;
  event.preventDefault();
  canvas.setPointerCapture(event.pointerId);
  isSelecting = true;
  selectionStart = canvasPoint(event);
  updateSelection(selectionStart, selectionStart);
});

canvas.addEventListener("pointermove", (event) => {
  if (isSelecting && selectionStart) {
    updateSelection(selectionStart, canvasPoint(event));
  }
  if (event.pointerType === "mouse") {
    const point = canvasPoint(event);
    coordinateOutput.textContent = `X ${String(point.x + 1).padStart(3, "0")}  Y ${String(point.y + 1).padStart(3, "0")}`;
  }
});

canvas.addEventListener("pointerup", () => {
  isSelecting = false;
  selectionStart = null;
});

canvas.addEventListener("pointercancel", () => {
  isSelecting = false;
  selectionStart = null;
});

function clearUploadError() {
  uploadError.textContent = "";
  uploadError.hidden = true;
}

function removeUploadedImage() {
  if (uploadedImageUrl) URL.revokeObjectURL(uploadedImageUrl);
  if (pendingImageUrl) URL.revokeObjectURL(pendingImageUrl);
  uploadedImage = null;
  uploadedImageUrl = null;
  pendingImageUrl = null;
  imageInput.value = "";
  fileInfo.hidden = true;
  fileNameOutput.textContent = "";
  clearUploadError();
  drawCanvas();
}

imageInput.addEventListener("change", () => {
  clearUploadError();
  const file = imageInput.files?.[0];
  if (!file) return;

  if (pendingImageUrl) URL.revokeObjectURL(pendingImageUrl);
  pendingImageUrl = null;
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    imageInput.value = "";
    uploadError.textContent = "Bitte wähle eine PNG-, JPG- oder WebP-Bilddatei aus.";
    uploadError.hidden = false;
    return;
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    imageInput.value = "";
    uploadError.textContent = "Die Datei ist größer als 5 MB. Bitte wähle ein kleineres Bild.";
    uploadError.hidden = false;
    return;
  }

  const nextUrl = URL.createObjectURL(file);
  pendingImageUrl = nextUrl;
  const image = new Image();
  image.onload = () => {
    if (pendingImageUrl !== nextUrl) {
      URL.revokeObjectURL(nextUrl);
      return;
    }
    if (uploadedImageUrl) URL.revokeObjectURL(uploadedImageUrl);
    uploadedImage = image;
    uploadedImageUrl = nextUrl;
    pendingImageUrl = null;
    fileNameOutput.textContent = file.name;
    fileInfo.hidden = false;
    drawCanvas();
  };
  image.onerror = () => {
    URL.revokeObjectURL(nextUrl);
    if (pendingImageUrl !== nextUrl) return;
    pendingImageUrl = null;
    imageInput.value = "";
    uploadError.textContent = "Das Bild konnte nicht geladen werden. Bitte versuche eine andere Datei.";
    uploadError.hidden = false;
  };
  image.src = nextUrl;
});

removeImageButton.addEventListener("click", removeUploadedImage);

reviewButton.addEventListener("click", () => {
  const pixelCount = selection ? selection.width * selection.height : 0;
  const totalCents = pixelCount * PRICE_PER_PIXEL_CENTS;
  reviewPixelCount.textContent = pixelCount.toLocaleString("de-DE");
  reviewSelectionSize.textContent = selection
    ? `${selection.width.toLocaleString("de-DE")} × ${selection.height.toLocaleString("de-DE")} px`
    : "— × — px";
  reviewTotalPrice.textContent = (totalCents / 100).toLocaleString("de-DE", {
    style: "currency",
    currency: "EUR",
  });
  reviewImageRow.hidden = !uploadedImage;
  reviewImageName.textContent = uploadedImage ? fileNameOutput.textContent : "";
  reviewDialog.showModal();
});

document.querySelector("#close-review").addEventListener("click", () => reviewDialog.close());
document.querySelector("#close-review-action").addEventListener("click", () => reviewDialog.close());

drawCanvas();
updateSummary();
