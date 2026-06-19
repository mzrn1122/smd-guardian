import crypto from "node:crypto";

/**
 * Verify HMAC-SHA256 signature from a device.
 * Device sends header: X-Device-Signature: <hex_digest>
 * Computed over the raw JSON body using DEVICE_SHARED_SECRET.
 */
export function verifyDeviceSignature(
  rawBody: string,
  signature: string | null,
): boolean {
  if (!signature) return false;
  const secret = process.env.DEVICE_SHARED_SECRET;
  if (!secret) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected, "hex"),
      Buffer.from(signature, "hex"),
    );
  } catch {
    return false;
  }
}
