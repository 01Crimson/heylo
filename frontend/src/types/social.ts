import type { ReactionKind } from './post';

export type MatchMode = 'random' | 'smart' | 'strict';

export interface Preferences {
  /** An empty list means "no preference". */
  genders: string[];
  minAge: number;
  maxAge: number;
  countries: string[];
  sameCountry: boolean;
  languages: string[];
  interests: string[];
  personalities: string[];
  purposes: string[];
  mode: MatchMode;
}

/** What matching compares. Hidden profile details stay empty here too. */
export interface Traits {
  age: number;
  gender: string;
  country: string;
  languages: string[];
  interests: string[];
  personalities: string[];
  purposes: string[];
}

export interface Candidate extends Traits {
  uid: string;
  prefs: Preferences;
  recent: string[];
  waitedMs: number;
}

export interface Friendship {
  id: string;
  other: string;
  from: string;
  state: 'pending' | 'accepted';
}

export interface Conversation {
  id: string;
  other: string;
  lastText: string;
  lastFrom: string;
  lastAt: number;
  read: Record<string, number>;
  delivered: Record<string, number>;
  typing: Record<string, number>;
  cleared: Record<string, number>;
  muted: Record<string, boolean>;
}

export interface Message {
  id: string;
  from: string;
  text: string;
  at: number;
  /** The shape of the attached picture (width / height), or 0. */
  photo: number;
  reactions: Record<string, ReactionKind>;
}

export interface Alert {
  id: string;
  from: string;
  kind: 'react' | 'comment' | 'live';
  post: string;
  place: 'feed' | 'wall' | '';
  at: number;
}

export const REPORT_CATEGORIES = [
  { value: 'harassment', label: 'Harassment' },
  { value: 'nudity', label: 'Nudity or sexual content' },
  { value: 'hate', label: 'Hate speech' },
  { value: 'spam', label: 'Spam' },
  { value: 'scam', label: 'Scam' },
  { value: 'underage', label: 'Seems under 18' },
  { value: 'impersonation', label: 'Pretending to be someone else' },
  { value: 'threats', label: 'Threats' },
  { value: 'other', label: 'Something else' },
];
