"use client";

import { useMemo } from "react";
import { generateQrMatrix } from "@/utils/qrCode";

interface QrCodeSvgProps {
  value: string;
  size?: number;
  label?: string;
  className?: string;
}

/**
 * Renders a crisp offline SVG QR Code from an `otpauth://` URI or arbitrary string.
 * Uses a white quiet zone (`margin = 4` modules) so authenticator apps scan reliably in Light & Dark Mode.
 */
export default function QrCodeSvg({
  value,
  size = 164,
  label = "2FA QR Code",
  className = "",
}: QrCodeSvgProps) {
  const { viewBoxSize, pathData } = useMemo(() => {
    const matrix = generateQrMatrix(value);
    const quiet = 4;
    const dim = matrix.length + quiet * 2;
    const parts: string[] = [];

    for (let r = 0; r < matrix.length; r += 1) {
      for (let c = 0; c < matrix.length; c += 1) {
        if (matrix[r][c]) {
          parts.push(`M${c + quiet},${r + quiet}h1v1h-1z`);
        }
      }
    }

    return {
      viewBoxSize: dim,
      pathData: parts.join(""),
    };
  }, [value]);

  return (
    <div
      className={`inline-flex items-center justify-center rounded-2xl bg-white p-2.5 border border-slate-200 shadow-xs ${className}`}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
        role="img"
        aria-label={label}
        shapeRendering="crispEdges"
        className="block"
      >
        <rect width={viewBoxSize} height={viewBoxSize} fill="#ffffff" />
        <path d={pathData} fill="#14140f" />
      </svg>
    </div>
  );
}
