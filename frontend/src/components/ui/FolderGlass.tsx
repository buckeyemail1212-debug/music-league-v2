import React, { useId, useMemo, useState } from 'react';
import {
  Platform,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';
import MaskedView from '@react-native-masked-view/masked-view';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { glass } from '../../theme/glass';
import { useReduceTransparency } from '../../hooks/useReduceTransparency';
import LayeredArtwork, { type ArtworkSource } from './LayeredArtwork';
import MemberPortraits, { type PortraitMember } from './MemberPortraits';
import {
  computeFolderLayout,
  folderFrontPath,
  type FolderLayout,
  type FolderLayoutInput,
} from './folderGeometry';

// Front glass white tint over the blur. Lower = more of the artwork shows.
const FRONT_TINT = 'rgba(255,255,255,0.34)';

/**
 * Front-panel layers that can be switched off individually in the Design Lab
 * to check for seams on a device. All on by default; production never sets it.
 */
export interface FolderDebugLayers {
  blur: boolean;
  tint: boolean;
  sheen: boolean;
  edge: boolean;
}

export type FolderRenderMode = 'blur' | 'translucent' | 'opaque';

export interface FolderGlassProps {
  /** Fixed composition width. If omitted, fills the parent's width. */
  width?: number;
  /** Artwork behind the front panel (0–3, most recent first). */
  artwork?: readonly (ArtworkSource | null | undefined)[];
  /** Animate artwork entrance and count changes. Default true. */
  animateArtwork?: boolean;
  /**
   * With no eligible artwork:
   *  'members' (default) — members' tall oval portraits (needs `members`)
   *  'empty'             — nothing behind the glass
   *  'branded'           — one branded Riff cover
   */
  emptyVariant?: 'members' | 'empty' | 'branded';
  /** League members, for the pre-start portrait artwork. */
  members?: readonly PortraitMember[];
  /** Proportion overrides (see FOLDER_DEFAULTS). */
  geometry?: Omit<FolderLayoutInput, 'width'>;
  /** Front-panel content; receives the computed layout for text constraints. */
  children?: React.ReactNode | ((layout: FolderLayout) => React.ReactNode);
  /** iOS blur strength for the front glass. Default 40. */
  intensity?: number;
  /** Design Lab diagnostics only: switch individual front-panel layers off. */
  debugLayers?: Partial<FolderDebugLayers>;
  /** Force a rendering mode (Design Lab). Defaults to automatic. */
  mode?: 'auto' | FolderRenderMode;
  style?: StyleProp<ViewStyle>;
}

export function resolveFolderMode(
  requested: FolderGlassProps['mode'],
  reduceTransparency: boolean,
): FolderRenderMode {
  if (requested && requested !== 'auto') return requested;
  if (reduceTransparency) return 'opaque';
  return Platform.OS === 'ios' ? 'blur' : 'translucent';
}

/**
 * League folder: a frosted, custom-shaped front panel over framed album
 * framed album covers. (No rear panel — removed after device review.)
 *
 * The folder is drawn with SVG + a masked BlurView rather than native Liquid
 * Glass: native glass only supports rounded rectangles and stops working when
 * masked into a custom silhouette.
 */
export default function FolderGlass({
  width: widthProp,
  artwork = [],
  animateArtwork = true,
  emptyVariant = 'members',
  members,
  geometry,
  children,
  intensity = 40,
  debugLayers,
  mode: requestedMode = 'auto',
  style,
}: FolderGlassProps) {
  const reduceTransparency = useReduceTransparency();
  const mode = resolveFolderMode(requestedMode, reduceTransparency);
  const [measuredW, setMeasuredW] = useState(0);
  const [contentH, setContentH] = useState(0);
  const ids = useSvgIds();
  const show: FolderDebugLayers = { blur: true, tint: true, sheen: true, edge: true, ...debugLayers };
  const W = widthProp ?? measuredW;

  const L = useMemo(() => (W > 0 ? computeFolderLayout({ width: W, ...geometry }) : null), [W, geometry]);

  const onOuterLayout = (e: LayoutChangeEvent) => {
    if (widthProp != null) return;
    const w = Math.round(e.nativeEvent.layout.width);
    if (w && w !== measuredW) setMeasuredW(w);
  };
  const onContentLayout = (e: LayoutChangeEvent) => {
    const h = Math.ceil(e.nativeEvent.layout.height);
    if (h && h !== contentH) setContentH(h);
  };

  if (!L) {
    return <View style={[{ alignSelf: 'stretch' }, style]} onLayout={onOuterLayout} />;
  }

  const fr = L.front;
  const frontH = Math.max(fr.minHeight, contentH);
  const totalH = fr.top + frontH + L.bottomMargin;
  const frontD = folderFrontPath(fr, frontH, L.radius);
  const fill =
    mode === 'opaque' ? glass.fill.opaque : mode === 'translucent' ? glass.fill.android : FRONT_TINT;
  const content = typeof children === 'function' ? children(L) : children;
  const hasArtwork = artwork.some((a) => a != null && a !== '');
  const showPortraits = !hasArtwork && emptyVariant === 'members' && !!members && members.length > 0;

  return (
    <View
      style={[widthProp != null ? { width: W } : { alignSelf: 'stretch' }, { height: totalH }, style]}
      onLayout={onOuterLayout}
    >
      {/* 1. Artwork behind the front panel: member portraits until eligible
          album art exists, then the album cover composition. */}
      {showPortraits && (
        <MemberPortraits
          members={members!}
          width={W}
          height={totalH}
          top={L.topMargin}
          baseSize={L.coverSize}
          animated={animateArtwork}
          style={styles.artwork}
        />
      )}
      <LayeredArtwork
        sources={artwork}
        coverSize={L.coverSize}
        sideSize={L.sideSize}
        sideOffset={L.sideOffset}
        sideDrop={L.sideDrop}
        rotation={L.sideRotation}
        width={W}
        height={totalH}
        top={L.topMargin}
        animated={animateArtwork}
        emptyBehavior={emptyVariant === 'branded' ? 'branded' : 'hidden'}
        style={styles.artwork}
      />

      {/* 2. Front panel: one masked layer stack, every layer full-panel —
          no textures, no partial-size overlays, no external shadow. */}
      <View style={[styles.abs, { left: fr.left, top: fr.top, width: fr.width, height: frontH }]}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {mode === 'blur' ? (
            <MaskedView
              style={StyleSheet.absoluteFill}
              maskElement={
                <Svg width={fr.width} height={frontH}>
                  <Path d={frontD} fill="#000" />
                </Svg>
              }
            >
              {show.blur && <BlurView intensity={intensity} tint="light" style={StyleSheet.absoluteFill} />}
              {show.tint && <View style={[StyleSheet.absoluteFill, { backgroundColor: fill }]} />}
              {show.sheen && (
                <LinearGradient
                  colors={['rgba(255,255,255,0.55)', 'rgba(255,255,255,0)']}
                  style={StyleSheet.absoluteFill}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0, y: 0.4 }}
                />
              )}
            </MaskedView>
          ) : (
            show.tint && (
              <Svg width={fr.width} height={frontH} style={StyleSheet.absoluteFill}>
                <Path d={frontD} fill={fill} />
              </Svg>
            )
          )}

          {/* Edge highlights: neutral hairline for separation on white, plus a
              bright inner edge that fades down the sides. */}
          {show.edge && (
          <Svg width={fr.width} height={frontH} style={StyleSheet.absoluteFill}>
            <Defs>
              <SvgGradient id={ids.edge} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.95} />
                <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.35} />
              </SvgGradient>
            </Defs>
            <Path d={folderFrontPath(fr, frontH, L.radius, 0.5)} fill="none" stroke="rgba(0,0,0,0.07)" strokeWidth={1} />
            <Path
              d={folderFrontPath(fr, frontH, L.radius, 1.5)}
              fill="none"
              stroke={`url(#${ids.edge})`}
              strokeWidth={1.2}
            />
          </Svg>
          )}
        </View>

        {/* 3. Content. Measured so the panel grows with long names/themes. */}
        <View style={styles.content} onLayout={onContentLayout}>
          {content}
        </View>
      </View>
    </View>
  );
}

// SVG gradient ids must be unique per instance; useId contains characters
// that aren't safe inside url(#…).
function useSvgIds() {
  const raw = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return { edge: `folderEdge${raw}` };
}

const styles = StyleSheet.create({
  abs: {
    position: 'absolute',
  },
  artwork: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  content: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
});
