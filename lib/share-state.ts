import { RENT_BASIS_OPTIONS } from "@/lib/rent";
import type { RentBasis } from "@/lib/types";

/** Read only public fields from historical encoded links. Older private inputs
 * are deliberately not returned to the caller and are never re-encoded. */
export function readLegacyAreaSelection(encoded: string): { areaIds: string[]; rentBasis: RentBasis } | null {
  if (!encoded || encoded.length >= 4000) return null;
  try {
    const body = JSON.parse(fromBase64Url(encoded)) as { top?: unknown; r?: unknown };
    const rentBasis = RENT_BASIS_OPTIONS.find((basis) => basis === body.r);
    if (!rentBasis || !Array.isArray(body.top)) return null;
    const areaIds = body.top.filter((slot): slot is string => typeof slot === "string").slice(0, 6);
    return { areaIds, rentBasis };
  } catch {
    return null;
  }
}

export function shareAreaPath(areaIds: string[], rentBasis: RentBasis): string {
  const params = new URLSearchParams({ areas: [...new Set(areaIds)].slice(0, 6).join(","), rent: rentBasis });
  return `/results?${params}`;
}

// London has a dedicated recipient route; sharing from other cities still
// works through links to public area profiles, not a London-scored result.
export function publicAreaShare(
  origin: string,
  city: string,
  areaIds: string[],
  rentBasis: RentBasis,
  areaHref: (id: string) => string,
): { url?: string; text: string } {
  if (city === "london") {
    return { url: new URL(shareAreaPath(areaIds, rentBasis), origin).href, text: "Where in London area shortlist" };
  }
  return { text: areaIds.slice(0, 6).map((id) => new URL(areaHref(id), origin).href).join("\n") };
}

function fromBase64Url(value: string): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(value, "base64url").toString("utf8");
  }
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(
    Math.ceil(value.length / 4) * 4,
    "=",
  );
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
