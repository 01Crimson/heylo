export type Gender = 'male' | 'female' | 'non-binary';

/** Only what other members may see. Hidden fields are left empty, not just not shown. */
export interface Profile {
  displayName: string;
  username: string;
  age: number;
  gender: Gender | '';
  country: string;
  languages: string[];
  bio: string;
  interests: string[];
  personalities: string[];
  purposes: string[];
  style: '' | 'listener' | 'balanced' | 'talker';
  photo: string;
}

export interface Visibility {
  country: boolean;
  interests: boolean;
  gender: boolean;
}

export interface Privacy {
  /** Friends can see when I'm online. */
  online: boolean;
  requests: boolean;
  calls: boolean;
  receipts: boolean;
  /** People can find me by name or username. */
  search: boolean;
}

export interface PrivateData {
  birthDate: Date;
  sessionsValidFrom: Date;
  /** The full details, including any that are hidden from the profile. */
  country: string;
  gender: Gender;
  interests: string[];
  visibility: Visibility;
  privacy: Privacy;
}

export interface Ban {
  until: Date;
  permanent: boolean;
  reason: string;
}
