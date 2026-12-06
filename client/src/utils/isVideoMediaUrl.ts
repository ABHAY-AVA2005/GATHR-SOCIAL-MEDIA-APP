// Detects whether a Cloudinary media URL points to a video asset by path or file extension.
// Shared across feed posts and profile grids so video players render consistently everywhere.
export default function isVideoMediaUrl(url: unknown): boolean {
  return typeof url === "string" && /\/video\/upload\/|\.(mp4|webm|mov|m4v)(\?|$)/i.test(url);
}
