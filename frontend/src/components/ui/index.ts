// Shared visual-modernization primitives. Not yet used by any app screen.
export { default as GlassSurface, useGlassMode, resolveGlassMode } from './GlassSurface';
export type { GlassSurfaceProps, GlassMode } from './GlassSurface';
export { default as FolderGlass, resolveFolderMode } from './FolderGlass';
export type { FolderGlassProps, FolderRenderMode } from './FolderGlass';
export { default as LeagueFolder, LeagueProgressPill } from './LeagueFolder';
export type { LeagueFolderProps, LeagueProgressPillProps } from './LeagueFolder';
export { default as LayeredArtwork } from './LayeredArtwork';
export type { LayeredArtworkProps, ArtworkSource } from './LayeredArtwork';
export { default as AvatarStack } from './AvatarStack';
export type { AvatarStackProps, AvatarStackUser } from './AvatarStack';
export { default as PressableScale } from './PressableScale';
export type { PressableScaleProps } from './PressableScale';
export { isNativeGlassSupported, getGlassDiagnostics } from './nativeGlass';
export * from './folderGeometry';
