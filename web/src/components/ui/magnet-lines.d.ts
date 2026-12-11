import type { CSSProperties, JSX } from "react";

// Types for the vendored React Bits component in magnet-lines.jsx.
export interface MagnetLinesProps {
  spacing?: number;
  rows?: number;
  columns?: number;
  containerSize?: number | string;
  lineColor?: string;
  accentColor?: string;
  lineWidth?: number | string;
  lineHeight?: number | string;
  baseAngle?: number;
  mode?: "orbit" | "attract" | "spiral" | "dipole";
  shape?: "line" | "arrow" | "needle";
  rainbow?: boolean;
  radius?: number;
  fade?: number;
  edgeFade?: number;
  stretch?: number;
  reach?: number;
  scatter?: number;
  inertia?: number;
  bounce?: number;
  ripple?: number;
  clickPulse?: boolean;
  intro?: boolean;
  idle?: boolean;
  tiltX?: number;
  tiltY?: number;
  maxDevicePixelRatio?: number;
  className?: string;
  style?: CSSProperties;
}

declare function MagnetLines(props: MagnetLinesProps): JSX.Element;
export default MagnetLines;
