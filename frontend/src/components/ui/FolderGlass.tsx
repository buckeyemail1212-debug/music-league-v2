import React, { useId, useMemo, useState } from 'react';
import {
  Image as RNImage,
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
import { shadows } from '../../theme/shadows';
import { useReduceTransparency } from '../../hooks/useReduceTransparency';
import LayeredArtwork, { type ArtworkSource } from './LayeredArtwork';
import {
  computeFolderLayout,
  folderFrontPath,
  type FolderLayout,
  type FolderLayoutInput,
} from './folderGeometry';

const GRAIN = require('../../../assets/textures/glass-grain.png');

export type FolderRenderMode = 'blur' | 'translucent' | 'opaque';

export interface FolderGlassProps {
  /** Fixed composition width. If omitted, fills the parent's width. */
  width?: number;
  /** Artwork between the rear and front panels (0–3, hero first). */
  artwork?: readonly (ArtworkSource | null | undefined)[];
  /** Animate artwork entrance and count changes. Default true. */
  animateArtwork?: boolean;
  /** Proportion overrides (see FOLDER_DEFAULTS). */
  geometry?: Omit<FolderLayoutInput, 'width'>;
  /** Front-panel content; receives the computed layout for text constraints. */
  children?: React.ReactNode | ((layout: FolderLayout) => React.ReactNode);
  /** iOS blur strength for the front glass. Default 55. */
  intensity?: number;
  /** Film-grain texture on the front glass, as in the reference. Default true. */
  grain?: boolean;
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
 * covers and a small neutral rear panel.
 *
 * The folder is drawn with SVG + a masked BlurView rather than native Liquid
 * Glass: native glass only supports rounded rectangles and stops working when
 * masked into a custom silhouette.
 */
export default function FolderGlass({
  width: widthProp,
  artwork = [],
  animateArtwork = true,
  geometry,
  children,
  intensity = 55,
  grain = true,
  mode: requestedMode = 'auto',
  style,
}: FolderGlassProps) {
  const reduceTransparency = useReduceTransparency();
  const mode = resolveFolderMode(requestedMode, reduceTransparency);
  const [measuredW, setMeasuredW] = useState(0);
  const [contentH, setContentH] = useState(0);
  const ids = useSvgIds();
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
    mode === 'opaque' ? glass.fill.opaque : mode === 'translucent' ? glass.fill.android : 'rgba(255,255,255,0.5)';
  const content = typeof children === 'function' ? children(L) : children;

  return (
    <View
      style={[widthProp != null ? { width: W } : { alignSelf: 'stretch' }, { height: totalH }, style]}
      onLayout={onOuterLayout}
    >
      {/* 1. Rear panel — neutral, mostly hidden; shows as "ears" beside the hero cover. */}
      <View
        pointerEvents="none"
        style={[
          styles.abs,
          {
            left: L.back.left,
            top: L.back.top,
            width: L.back.width,
            height: fr.top + frontH * 0.6 - L.back.top,
            borderRadius: L.radius,
            boxShadow: [...shadows.sm],
          },
        ]}
      >
        <LinearGradient
          colors={mode === 'opaque' ? ['#ECECEF', '#E2E2E6'] : ['rgba(226,226,231,0.92)', 'rgba(214,214,220,0.86)']}
          style={[StyleSheet.absoluteFill, { borderRadius: L.radius }]}
        />
        <View style={[StyleSheet.absoluteFill, styles.rearEdge, { borderRadius: L.radius }]} />
      </View>

      {/* 2. Artwork between the panels. */}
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
        style={styles.artwork}
      />

      {/* 3. Front panel. */}
      <View style={[styles.abs, { left: fr.left, top: fr.top, width: fr.width, height: frontH }]}>
        {/* Soft shadow under the lower body of the panel. */}
        <View
          pointerEvents="none"
          style={[
            styles.abs,
            { left: 0, right: 0, top: fr.tabDrop, bottom: 0, borderRadius: L.radius, boxShadow: [...shadows.md] },
          ]}
        />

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
              <BlurView intensity={intensity} tint="light" style={StyleSheet.absoluteFill} />
              <View style={[StyleSheet.absoluteFill, { backgroundColor: fill }]} />
              <LinearGradient colors={['rgba(255,255,255,0.55)', 'rgba(255,255,255,0)']} style={styles.sheen} />
              {grain && <RNImage source={GRAIN} resizeMode="repeat" style={[StyleSheet.absoluteFill, styles.grain]} />}
            </MaskedView>
          ) : (
            <>
              <Svg width={fr.width} height={frontH} style={StyleSheet.absoluteFill}>
                <Path d={frontD} fill={fill} />
              </Svg>
              {grain && mode === 'translucent' && (
                <MaskedView
                  style={StyleSheet.absoluteFill}
                  maskElement={
                    <Svg width={fr.width} height={frontH}>
                      <Path d={frontD} fill="#000" />
                    </Svg>
                  }
                >
                  <RNImage source={GRAIN} resizeMode="repeat" style={[StyleSheet.absoluteFill, styles.grain]} />
                </MaskedView>
              )}
            </>
          )}

          {/* Edge highlights: neutral hairline for separation on white, plus a
              bright inner edge that fades down the sides. */}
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
        </View>

        {/* 4. Content. Measured so the panel grows with long names/themes. */}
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
  rearEdge: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.8)',
  },
  sheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '40%',
  },
  grain: {
    opacity: 0.05,
  },
  content: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
});
