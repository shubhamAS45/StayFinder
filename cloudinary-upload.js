"use strict";

// StayFinder image uploads via Cloudinary unsigned upload preset.
// Never put Cloudinary API Secret in browser code.
const CLOUDINARY_CLOUD_NAME = "hltoycj1";
const CLOUDINARY_UPLOAD_PRESET = "stayfinder_upload";
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function uploadStayFinderImages(files, folderLabel = "listing") {
  const selected = Array.from(files || []);
  if (!selected.length) throw new Error("Please choose at least one photo.");

  for (const file of selected) {
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      throw new Error("Only JPG, JPEG, PNG and WEBP images are allowed.");
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      throw new Error(`Each image must be 5 MB or smaller: ${file.name}`);
    }
  }

  const urls = [];
  for (const file of selected) {
    const body = new FormData();
    body.append("file", file);
    body.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
    body.append("folder", `stayfinder/${folderLabel}`);

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
      { method: "POST", body }
    );

    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.secure_url) {
      console.error("Cloudinary upload error:", result);
      throw new Error(result.error?.message || `Cloudinary upload failed (${response.status}).`);
    }
    urls.push(result.secure_url);
  }
  return urls;
}
