export type ZoomableImageProps = {
  uri: string;
  label: string;
  width: number;
  height: number;
  reduceMotion: boolean;
  onZoomChange: (zoomed: boolean) => void;
  onDismiss: () => void;
};

export const MAX_ZOOM = 4;
export const DOUBLE_TAP_ZOOM = 2.5;
export const DISMISS_DISTANCE = 120;
