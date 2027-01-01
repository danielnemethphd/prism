/** The cameras Prism can show (custom, see README.md beside this file). */
export const CAMERA_IDS = ['nanit', 'ring'] as const;
export type CameraId = (typeof CAMERA_IDS)[number];

export function isCameraId(value: unknown): value is CameraId {
  return CAMERA_IDS.includes(value as CameraId);
}

/** One camera on the account, as the picker lists it. */
export type CameraChoice = { id: string; name: string };

/** What a widget needs to know about its account. Never holds a credential. */
export type CameraStatus = {
  connected: boolean;
  /** The account turned the saved sign-in down; someone has to sign in again. */
  needsSignIn: boolean;
  choices: CameraChoice[];
  chosenId: string | null;
};

export type CamerasResponse = {
  /** False on a screen that is neither signed in nor trusted. */
  mayWatch: boolean;
  /** False when the video service (the `cameras` container) does not answer. */
  videoService: boolean;
  cameras: Record<CameraId, CameraStatus>;
};

export const NOT_CONNECTED: CameraStatus = { connected: false, needsSignIn: false, choices: [], chosenId: null };
