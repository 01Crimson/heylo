export const REACTIONS = [
  { kind: 'love', emoji: '❤️', label: 'Love' },
  { kind: 'laugh', emoji: '😂', label: 'Laugh' },
  { kind: 'angry', emoji: '😡', label: 'Angry' },
  { kind: 'sad', emoji: '😢', label: 'Sad' },
] as const;

export type ReactionKind = (typeof REACTIONS)[number]['kind'];
export type Audience = 'everyone' | 'friends';

export interface MediaItem {
  kind: 'photo' | 'mp4' | 'webm';
  /** Width divided by height. */
  ratio: number;
  /** In how many pieces a video is stored. 0 for photos. */
  parts: number;
}

export interface Post {
  id: string;
  author: string;
  audience: Audience;
  text: string;
  media: MediaItem[];
  at: number;
  reactions: Record<ReactionKind, number>;
  flags: number;
}

/** A photo or video that is ready to be posted. */
export interface PreparedMedia {
  item: MediaItem;
  /** The photo itself, or the first picture of a video. */
  still: string;
  /** A small square version for the profile grid. */
  thumb: string;
  video: Uint8Array | null;
}

export const MAX_ITEMS = 6;
export const MAX_VIDEOS = 2;
export const MAX_VIDEO_SECONDS = 20;
/** The size of one stored piece, and the most a video may weigh. */
export const PART_BYTES = 900_000;
export const MAX_VIDEO_BYTES = 2_600_000;
