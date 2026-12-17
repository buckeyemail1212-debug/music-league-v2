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
import { glass, type GlassTint } from '../../theme/glass';
import { shadows } from '../../theme/shadows';
import { layout } from '../../theme/spacing';
import { useReduceTransparency } from '../../hooks/useReduceTransparency';
import {
  folderBackPath,
  folderFrontPath,
  resolveFolderGeometry,
  type FolderGeometryInput,
} from './folderGeometry';

export interface FolderGlassProps extends Partial<Omit<FolderGeometryInput, 'width' | 'height'>> {
  /** Fixed width. If omitted, the folder fills its parent's width. */
  width?: number;
  /** Fixed height. Defaults to width / aspectRatio. */
  height?: number;
  /** Width-to-height ratio used when height is omitted. Default 1.55. */
  aspectRatio?: number;
  /**
   * Layer between the back panel and the frosted front (e.g. LayeredArtwork).
   * Whatever sits under the front panel shows through the glass, blurred.
   */
  backdrop?: React.ReactNode;
  /** Positioning for the backdrop layer. Defaults to top-centered in the body. */
  backdropStyle?: StyleProp<ViewStyle>;
  /** Front-panel content. */
  children?: React.ReactNode;
  /** Padding/layout for front-panel content. */
  contentStyle?: StyleProp<ViewStyle>;
  /** Empty state: neutral back panel, no backdrop. */
  empty?: boolean;
  /** Back-panel gradient [top, bottom]. Defaults to a faint Riff-purple tint. */
  backColors?: readonly [string, string];
  /** Front glass tint. Default 'light'. */
  tint?: GlassTint;
  /** Blur intensity for the iOS front glass. */
  intensity?: number;
  style?: StyleProp<ViewStyle>;
}

const BACK_POPULATED = ['rgba(124,58,237,0.18)', 'rgba(124,58,237,0.07)'] as const;
const BACK_EMPTY = ['rgba(0,0,0,0.06)', 'rgba(0,0,0,0.03)'] as const;
const EDGE_STROKE = 1.2;

/**
 * Folder-shaped glass card (for league cards).
 *
 * Layers, back to front:
 *  1. soft shadow under the body
 *  2. translucent back panel (SVG silhouette with a sloped tab)
 *  3. backdrop slot (artwork) peeking above the front panel
 *  4. frosted front panel, masked to an SVG path, with edge highlights
 *  5. content
 *
 * Native Liquid Glass is not used here: it only supports rounded-rect
 * shapes, and masking it into a custom silhouette breaks the effect. The
 * front is a BlurView (iOS), translucent fill (Android), or opaque fill
 * (Reduce Transparency).
 */
export default function FolderGlass({
  width: widthProp,
  height: heightProp,
  aspectRatio = 1.55,
  backdrop,
  backdropStyle,
  children,
  contentStyle,
  empty = false,
  backColors,
  tint = 'light',
  intensity = glass.blurIntensity.regular,
  style,
  ...geometryInput
}: FolderGlassProps) {
  const reduceTransparency = useReduceTransparency();
  const [measured, setMeasured] = useState(0);
  const width = widthProp ?? measured;
  const height = heightProp ?? (width ? width / aspectRatio : 0);
  const ids = useSvgIds();

  const { radius, tabWidth, tabHeight, tabSlope, frontTop } = geometryInput;
  const geo = useMemo(
    () =>
      width > 0 && height > 0
        ? resolveFolderGeometry({ width, height, radius, tabWidth, tabHeight, tabSlope, frontTop })
        : null,
    [width, height, radius, tabWidth, tabHeight, tabSlope, frontTop],
  );

  const onLayout = (e: LayoutChangeEvent) => {
    if (widthProp != null) return;
    const w = Math.round(e.nativeEvent.layout.width);
    if (w && w !== measured) setMeasured(w);
  };

  const containerStyle: ViewStyle = widthProp != null ? { width: widthProp, height } : { alignSelf: 'stretch', height };

  if (!geo) return <View style={[containerStyle, style]} onLayout={onLayout} />;

  const back = backColors ?? (empty ? BACK_EMPTY : BACK_POPULATED);
  const frontH = geo.height - geo.frontTop;
  const frontD = folderFrontPath(geo);
  const mode = reduceTransparency ? 'opaque' : Platform.OS === 'ios' ? 'blur' : 'translucent';
  const frontFill =
    mode === 'opaque'
      ? glass.fill.opaque
      : mode === 'translucent'
        ? glass.fill.android
        : empty
          ? glass.fill.regular
          : glass.fill[tint];

  return (
    <View style={[containerStyle, style]} onLayout={onLayout}>
      {/* 1. Shadow under the body (the tab is too small to need one). */}
      <View
        pointerEvents="none"
        style={[
          styles.abs,
          { top: geo.tabHeight, borderRadius: geo.radius, boxShadow: [...shadows.md] },
        ]}
      />

      {/* 2. Back panel. */}
      <Svg width={geo.width} height={geo.height} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <SvgGradient id={ids.back} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={reduceTransparency ? '#EFE7FD' : back[0]} />
            <Stop offset="1" stopColor={reduceTransparency ? '#F6F2FE' : back[1]} />
          </SvgGradient>
        </Defs>
        <Path
          d={folderBackPath(geo, 0.5)}
          fill={`url(#${ids.back})`}
          stroke={glass.border.hairline}
          strokeWidth={1}
        />
      </Svg>

      {/* 3. Backdrop (artwork). */}
      {!empty && backdrop != null && (
        <View
          pointerEvents="box-none"
          style={[styles.abs, styles.backdrop, { top: geo.tabHeight + 10 }, backdropStyle]}
        >
          {backdrop}
        </View>
      )}

      {/* 4. Front glass panel. */}
      <View style={[styles.abs, { top: geo.frontTop, borderRadius: geo.radius, boxShadow: [...shadows.sm] }]}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {mode === 'blur' ? (
            <MaskedView
              style={StyleSheet.absoluteFill}
              maskElement={
                <Svg width={geo.width} height={frontH}>
                  <Path d={frontD} fill="#000" />
                </Svg>
              }
            >
              <BlurView intensity={intensity} tint={glass.blurTint} style={StyleSheet.absoluteFill} />
              <View style={[StyleSheet.absoluteFill, { backgroundColor: frontFill }]} />
              <LinearGradient
                colors={[glass.highlight.top, glass.highlight.bottom]}
                style={styles.sheen}
              />
            </MaskedView>
          ) : (
            <Svg width={geo.width} height={frontH} style={StyleSheet.absoluteFill}>
              <Path d={frontD} fill={frontFill} />
            </Svg>
          )}

          {/* Edge highlight: bright along the top, fading down the sides. */}
          <Svg width={geo.width} height={frontH} style={StyleSheet.absoluteFill}>
            <Defs>
              <SvgGradient id={ids.edge} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.95} />
                <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.25} />
              </SvgGradient>
            </Defs>
            <Path d={folderFrontPath(geo, 0.5)} fill="none" stroke={glass.border.hairline} strokeWidth={1} />
            <Path
              d={folderFrontPath(geo, EDGE_STROKE)}
              fill="none"
              stroke={`url(#${ids.edge})`}
              strokeWidth={EDGE_STROKE}
            />
          </Svg>
        </View>

        {/* 5. Content. */}
        <View style={[styles.content, contentStyle]}>{children}</View>
      </View>
    </View>
  );
}

// SVG gradient ids must be unique per instance; React's useId contains
// colons, which aren't safe inside url(#…).
function useSvgIds() {
  const raw = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return { back: `folderBack${raw}`, edge: `folderEdge${raw}` };
}

const styles = StyleSheet.create({
  abs: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  backdrop: {
    alignItems: 'center',
  },
  sheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '45%',
  },
  content: {
    flex: 1,
    padding: layout.cardPadding,
  },
});
