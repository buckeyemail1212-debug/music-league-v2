// SVG path geometry for the FolderGlass silhouette.
// All values are in points. The shape will be tuned against the visual
// reference in the Home-screen phase: keep every dimension here.

export interface FolderGeometry {
  width: number;
  height: number;
  /** Outer corner radius. */
  radius: number;
  /** Width of the raised tab (from the left edge to where the slope starts). */
  tabWidth: number;
  /** How far the tab rises above the folder body. */
  tabHeight: number;
  /** Horizontal run of the sloped edge between the tab and the body. */
  tabSlope: number;
  /** Y position where the front glass panel begins. */
  frontTop: number;
}

export interface FolderGeometryInput {
  width: number;
  height: number;
  radius?: number;
  tabWidth?: number;
  tabHeight?: number;
  tabSlope?: number;
  frontTop?: number;
}

export function resolveFolderGeometry(input: FolderGeometryInput): FolderGeometry {
  const { width, height } = input;
  const radius = Math.min(input.radius ?? 22, width / 4, height / 4);
  const tabHeight = input.tabHeight ?? 16;
  const tabSlope = input.tabSlope ?? 28;
  // Keep the tab between the corner radius and the body's right corner.
  const tabWidth = Math.max(radius, Math.min(input.tabWidth ?? width * 0.36, width - radius * 2 - tabSlope));
  const bodyHeight = height - tabHeight;
  const frontTop = Math.max(tabHeight + radius, Math.min(input.frontTop ?? tabHeight + bodyHeight * 0.34, height - radius * 2));
  return { width, height, radius, tabWidth, tabHeight, tabSlope, frontTop };
}

const f = (n: number) => Math.round(n * 100) / 100;

/**
 * Back panel: rounded rectangle body with a raised tab on the top-left that
 * eases into the body through a smooth S-curve slope.
 * `inset` shrinks the shape uniformly (used to keep strokes inside the view).
 */
export function folderBackPath(g: FolderGeometry, inset = 0): string {
  const l = inset;
  const t = inset;
  const rgt = g.width - inset;
  const btm = g.height - inset;
  const r = Math.max(0, g.radius - inset);
  const bodyTop = g.tabHeight + inset;
  const tabEnd = g.tabWidth;
  const slopeEnd = g.tabWidth + g.tabSlope;
  const mid = tabEnd + g.tabSlope / 2;
  return [
    `M ${f(l)} ${f(t + r)}`,
    `A ${f(r)} ${f(r)} 0 0 1 ${f(l + r)} ${f(t)}`,
    `L ${f(tabEnd)} ${f(t)}`,
    `C ${f(mid)} ${f(t)} ${f(mid)} ${f(bodyTop)} ${f(slopeEnd)} ${f(bodyTop)}`,
    `L ${f(rgt - r)} ${f(bodyTop)}`,
    `A ${f(r)} ${f(r)} 0 0 1 ${f(rgt)} ${f(bodyTop + r)}`,
    `L ${f(rgt)} ${f(btm - r)}`,
    `A ${f(r)} ${f(r)} 0 0 1 ${f(rgt - r)} ${f(btm)}`,
    `L ${f(l + r)} ${f(btm)}`,
    `A ${f(r)} ${f(r)} 0 0 1 ${f(l)} ${f(btm - r)}`,
    'Z',
  ].join(' ');
}

/**
 * Front panel, in its own local coordinates (origin at the panel's top-left,
 * height = height - frontTop). Currently a rounded rectangle; kept as a path
 * so the reference shape can be dropped in without touching the component.
 */
export function folderFrontPath(g: FolderGeometry, inset = 0): string {
  const w = g.width;
  const h = g.height - g.frontTop;
  const r = Math.max(0, g.radius - inset);
  const l = inset;
  const t = inset;
  const rgt = w - inset;
  const btm = h - inset;
  return [
    `M ${f(l)} ${f(t + r)}`,
    `A ${f(r)} ${f(r)} 0 0 1 ${f(l + r)} ${f(t)}`,
    `L ${f(rgt - r)} ${f(t)}`,
    `A ${f(r)} ${f(r)} 0 0 1 ${f(rgt)} ${f(t + r)}`,
    `L ${f(rgt)} ${f(btm - r)}`,
    `A ${f(r)} ${f(r)} 0 0 1 ${f(rgt - r)} ${f(btm)}`,
    `L ${f(l + r)} ${f(btm)}`,
    `A ${f(r)} ${f(r)} 0 0 1 ${f(l)} ${f(btm - r)}`,
    'Z',
  ].join(' ');
}
