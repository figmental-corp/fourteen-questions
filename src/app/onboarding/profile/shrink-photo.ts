// Browser only: turns whatever was chosen into a JPEG small enough to send.
// The server re-encodes it again and never trusts this step.
import { MAX_PHOTO_BYTES } from "~/lib/photo";
import { fitWithin } from "./logic";

const MAX_SIDE = 1600;
const QUALITY = 0.85;
const LOWER_QUALITY = 0.6;

type Decoded = {
  image: CanvasImageSource;
  width: number;
  height: number;
  release: () => void;
};

/** Null if this browser can't read the file. */
export async function shrinkPhoto(file: File): Promise<File | null> {
  let decoded: Decoded | undefined;
  try {
    decoded = await decodeBitmap(file).catch(() => decodeElement(file));
    if (!decoded.width || !decoded.height) return null;

    const canvas = document.createElement("canvas");
    const size = fitWithin(decoded.width, decoded.height, MAX_SIDE);
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (!context) return null;
    // JPEG has no transparency; without this, clear areas turn black.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, size.width, size.height);
    context.imageSmoothingQuality = "high";
    context.drawImage(decoded.image, 0, 0, size.width, size.height);

    let jpeg = await toJpeg(canvas, QUALITY);
    if (jpeg && jpeg.size > MAX_PHOTO_BYTES) {
      jpeg = await toJpeg(canvas, LOWER_QUALITY);
    }
    // A fixed name, so the original file name never leaves the device.
    return jpeg && new File([jpeg], "photo.jpg", { type: "image/jpeg" });
  } catch {
    return null;
  } finally {
    decoded?.release();
  }
}

async function decodeBitmap(file: File): Promise<Decoded> {
  const image = await createImageBitmap(file, {
    imageOrientation: "from-image",
  });
  const { width, height } = image;
  return { image, width, height, release: () => image.close() };
}

/** Some browsers can show formats, such as HEIC, that they can't make a bitmap of. */
async function decodeElement(file: File): Promise<Decoded> {
  const url = URL.createObjectURL(file);
  const release = () => URL.revokeObjectURL(url);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    return { image, width, height, release };
  } catch (e) {
    release();
    throw e;
  }
}

function toJpeg(
  canvas: HTMLCanvasElement,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", quality),
  );
}
