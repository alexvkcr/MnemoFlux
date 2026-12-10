export type Language = 'es' | 'en' | 'de' | 'fr' | 'it';
/** Stable identity: editing or reordering a sense never renames its id. */
export interface Meaning {
  id: string;
  text: string;
  revision: number;
}
export interface MeaningReference {
  id: string;
  revision: number;
}
export interface MeaningRecall {
  tested: MeaningReference[];
  recalledIds: string[];
  wordRecalled?: boolean;
}
export interface VocabEntry {
  id: string;
  language: Language;
  word: string;
  variants?: string[];
  bridge: string;
  /** Compatibility projection for the current interface; meanings is authoritative. */
  meaning: string;
  meanings: Meaning[];
  association: string;
  image?: string;
  category?: string;
}
export type RecallGrade = 'immediate' | 'association' | 'hint' | 'partial' | 'miss';
export type Direction = 'meaning-to-word' | 'word-to-meaning' | 'association-to-word-meaning' | 'keys-to-word-meaning';
export type Activity = 'discover' | 'review';
export interface Attempt {
  id: string;
  wordId: string;
  language: Language;
  timestamp: number;
  sessionId: string;
  direction: Direction;
  grade: RecallGrade;
  written?: boolean;
  typedCorrect?: boolean;
  repeatInSession?: boolean;
  /** Absent in legacy attempts; do not infer historical sense coverage. */
  meaningRecall?: MeaningRecall;
  /** Full catalog identity at the time of review, not evidence of recall. */
  catalogMeanings?: MeaningReference[];
}
export interface Discovery {
  wordId: string;
  language: Language;
  timestamp: number;
}
export interface LocalState {
  version: 2;
  discoveries: Discovery[];
  attempts: Attempt[];
  favorites: string[];
}
export interface Filters {
  languages: Language[];
  favoritesOnly: boolean;
  amount: number | 'all';
  order: 'random' | 'alphabetical' | 'failed' | 'due' | 'failed-due';
  direction: Direction;
  written: boolean;
}
