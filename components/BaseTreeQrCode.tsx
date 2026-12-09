import React, { useMemo } from "react";
import { Box } from "@chakra-ui/react";
import { create as createQrMatrix } from "qrcode";

/**
 * Setova-style dot-matrix QR code with bullseye finder rings, Error Correction
 * Level H, a cleared center disc (~7% of modules), and the BaseTree logo mark
 * floating cleanly in the center.
 */
const qrSvgCache = new Map<string, string>();

function dotQrSvgDataUrl(text: string): string | null {
  if (!text) return null;
  const cached = qrSvgCache.get(text);
  if (cached) return cached;
  try {
    const qr = createQrMatrix(text, { errorCorrectionLevel: "H" });
    const size = qr.modules.size;
    const data = qr.modules.data;
    const inFinder = (row: number, col: number) =>
      (row < 7 && col < 7) ||
      (row < 7 && col >= size - 7) ||
      (row >= size - 7 && col < 7);
    const center = (size - 1) / 2;
    const clearRadius = size * 0.18;

    const parts: string[] = [];
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        if (!data[row * size + col] || inFinder(row, col)) continue;
        if (Math.hypot(row - center, col - center) <= clearRadius) continue;
        parts.push(`<circle cx="${col + 0.5}" cy="${row + 0.5}" r="0.44"/>`);
      }
    }

    const finder = (cx: number, cy: number) =>
      `<circle cx="${cx}" cy="${cy}" r="2.6" fill="none" stroke="#0B1220" stroke-width="1.5"/>` +
      `<circle cx="${cx}" cy="${cy}" r="1.25"/>`;
    parts.push(finder(3.5, 3.5), finder(size - 3.5, 3.5), finder(3.5, size - 3.5));

    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 ${size + 2} ${size + 2}" fill="#0B1220">` +
      `${parts.join("")}</svg>`;
    const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    qrSvgCache.set(text, url);
    return url;
  } catch {
    return null;
  }
}

interface Props {
  value: string;
  size?: number;
  alt?: string;
}

export default function BaseTreeQrCode({
  value,
  size = 188,
  alt = "BaseTree payment QR code",
}: Props) {
  const qrDataUrl = useMemo(() => dotQrSvgDataUrl(value), [value]);
  const logoSize = Math.max(32, Math.round(size * 0.24));

  return (
    <Box
      position="relative"
      display="inline-flex"
      alignItems="center"
      justifyContent="center"
      w={`${size}px`}
      h={`${size}px`}
      p="10px"
      rounded="18px"
      bg="#FFFFFF"
      boxShadow="0 10px 30px rgba(0, 0, 0, 0.32)"
      overflow="hidden"
      flexShrink={0}
    >
      {qrDataUrl ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qrDataUrl}
            alt={alt}
            style={{
              width: "100%",
              height: "100%",
              display: "block",
            }}
          />
          <Box
            position="absolute"
            w={`${logoSize}px`}
            h={`${logoSize}px`}
            rounded="full"
            bg="#FFFFFF"
            p="3px"
            display="flex"
            alignItems="center"
            justifyContent="center"
            boxShadow="0 2px 8px rgba(0, 82, 255, 0.22)"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.svg"
              alt=""
              aria-hidden
              style={{
                width: "100%",
                height: "100%",
                borderRadius: "50%",
                display: "block",
              }}
            />
          </Box>
        </>
      ) : (
        <Box fontSize="12px" color="#64748B">
          QR unavailable
        </Box>
      )}
    </Box>
  );
}
