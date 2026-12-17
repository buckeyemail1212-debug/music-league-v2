// Geometry for the league folder, derived from the "Creative Music Story"
// reference and computed from the available width so it scales across
// iPhone sizes. Every proportion lives here so the shape can be tuned in the
// Design Lab without touching the components.
//
// Composition (back → front):
//   rear panel   small neutral rounded rect, visible as "ears" beside the
//                centre cover
//   artwork      up to three framed covers; sides rotated outward and lower
//   front panel  frosted; raised upper-left section that eases down an
//                S-curve slope to a lower upper-right section

export interface FolderLayoutInput {
  /** Total width available to the composition (e.g. screen width − gutters). */
  width: number;
  /** Front panel width as a fraction of `width`. */
  frontWidthRatio?: number;
  /** Centre cover side as a fraction of the front panel width. */
  coverRatio?: number;
  /** Outward rotation of the side covers, degrees. */
  sideRotation?: number;
  /** Side cover size relative to the centre cover. */
  sideScale?: number;
  /** How far the side covers sit below the centre cover (× cover size). */
  sideDropRatio?: number;
  /** Preferred side-cover offset from centre (× cover size), before clamping. */
  sideSpreadRatio?: number;
  /** Where the raised-left section ends (× front width). */
  slopeStartRatio?: number;
  /** Where the slope reaches the lower right section (× front width). */
  slopeEndRatio?: number;
  /** Height of the step between the two front sections (× cover size). */
  tabDropRatio?: number;
  /** Where the front panel's raised top sits, below the cover top (× cover size). */
  frontTopRatio?: number;
}

export interface FolderLayout {
  width: number;
  topMargin: number;
  coverSize: number;
  sideSize: number;
  sideOffset: number;
  sideDrop: number;
  sideRotation: number;
  radius: number;
  back: { left: number; top: number; width: number };
  front: {
    left: number;
    top: number;
    width: number;
    slopeStart: number;
    slopeEnd: number;
    tabDrop: number;
    minHeight: number;
  };
  /** Space below the front panel for its shadow. */
  bottomMargin: number;
}

export const FOLDER_DEFAULTS: Required<Omit<FolderLayoutInput, 'width'>> = {
  frontWidthRatio: 0.86,
  coverRatio: 0.64,
  sideRotation: 20,
  sideScale: 0.94,
  sideDropRatio: 0.2,
  sideSpreadRatio: 0.7,
  slopeStartRatio: 0.52,
  slopeEndRatio: 0.72,
  tabDropRatio: 0.27,
  frontTopRatio: 0.55,
};

const EDGE_MARGIN = 6;

/** Half the bounding-box width of a square of side `s` rotated by `deg`. */
export function rotatedHalfExtent(s: number, deg: number): number {
  const r = (Math.abs(deg) * Math.PI) / 180;
  return (s / 2) * (Math.cos(r) + Math.sin(r));
}

export function computeFolderLayout(input: FolderLayoutInput): FolderLayout {
  const o = { ...FOLDER_DEFAULTS, ...input };
  const W = input.width;
  const F = Math.round(W * o.frontWidthRatio);
  const C = Math.round(F * o.coverRatio);
  const sideSize = Math.round(C * o.sideScale);
  const topMargin = 12;

  // Spread the side covers as far as the reference does, but never past the
  // screen edge once rotated.
  const maxOffset = W / 2 - EDGE_MARGIN - rotatedHalfExtent(sideSize, o.sideRotation);
  const sideOffset = Math.max(0, Math.min(C * o.sideSpreadRatio, maxOffset));

  const radius = Math.round(Math.min(22, Math.max(14, F * 0.055)));
  const backWidth = Math.round(F * 0.9);
  const tabDrop = Math.round(C * o.tabDropRatio);

  return {
    width: W,
    topMargin,
    coverSize: C,
    sideSize,
    sideOffset,
    sideDrop: Math.round(C * o.sideDropRatio),
    sideRotation: o.sideRotation,
    radius,
    back: { left: (W - backWidth) / 2, top: topMargin + Math.round(C * 0.1), width: backWidth },
    front: {
      left: (W - F) / 2,
      top: topMargin + Math.round(C * o.frontTopRatio),
      width: F,
      slopeStart: Math.round(F * o.slopeStartRatio),
      slopeEnd: Math.round(F * o.slopeEndRatio),
      tabDrop,
      // Enough room below the step for theme, round and standing rows.
      minHeight: Math.round(tabDrop + C * 0.78),
    },
    bottomMargin: 16,
  };
}

const f = (n: number) => Math.round(n * 100) / 100;

/**
 * Front panel outline in its own coordinates (0,0 = top-left of the raised
 * section). `inset` shrinks the outline so strokes stay inside the view.
 */
export function folderFrontPath(
  layout: FolderLayout['front'],
  height: number,
  radius: number,
  inset = 0,
): string {
  const l = inset;
  const t = inset;
  const rgt = layout.width - inset;
  const btm = height - inset;
  const r = Math.max(0, radius - inset);
  const step = layout.tabDrop + inset;
  const s0 = layout.slopeStart;
  const s1 = layout.slopeEnd;
  // Control points at the midpoint give a smooth S-curve with horizontal
  // tangents at both ends, matching the soft slope in the reference.
  const mid = (s0 + s1) / 2;
  return [
    `M ${f(l)} ${f(t + r)}`,
    `A ${f(r)} ${f(r)} 0 0 1 ${f(l + r)} ${f(t)}`,
    `L ${f(s0)} ${f(t)}`,
    `C ${f(mid)} ${f(t)} ${f(mid)} ${f(step)} ${f(s1)} ${f(step)}`,
    `L ${f(rgt - r)} ${f(step)}`,
    `A ${f(r)} ${f(r)} 0 0 1 ${f(rgt)} ${f(step + r)}`,
    `L ${f(rgt)} ${f(btm - r)}`,
    `A ${f(r)} ${f(r)} 0 0 1 ${f(rgt - r)} ${f(btm)}`,
    `L ${f(l + r)} ${f(btm)}`,
    `A ${f(r)} ${f(r)} 0 0 1 ${f(l)} ${f(btm - r)}`,
    'Z',
  ].join(' ');
}
