import type {Attempt,Discovery,MeaningReference,VocabEntry} from '../types';
export interface LearningSummary {state:'new'|'learning'|'consolidating'|'mastered';dueAt:number|null;needsFullReview:boolean;needsJointProof:boolean}
export interface MeaningProgress {id:string;revision:number;tested:number;successful:number;failed:number;recognitionTested:number;recognitionSuccessful:number;recallTested:number;recallSuccessful:number;lastTested:number|null;lastFailed:boolean}
export function isAssistedDirection(direction?: string): boolean;
export function isIncompleteGrade(grade?: string): boolean;
export function normalizedAnswer(value: string): string;
export function isWrittenCorrect(answer: string, entry: {word:string; variants?:string[]}): boolean;
export function learningSummary(entry:string|VocabEntry, discoveries:Discovery[], attempts:Attempt[], policy?:unknown):LearningSummary;
export function stateFor(entry:string|VocabEntry, discoveries:Discovery[], attempts:Attempt[], policy?:unknown): LearningSummary['state'];
export function nextDueAt(entry:string|VocabEntry, discoveries:Discovery[], attempts:Attempt[], policy?:unknown): number|null;
export function meaningProgress(entry:VocabEntry,attempts:Attempt[]):MeaningProgress[];
export function chooseMeaningForReview(entry:VocabEntry,attempts:Attempt[],random?:()=>number):string;
export function orderEntries<T extends {id:string;word:string;meanings?:MeaningReference[]}>(entries:T[],mode:string,attempts:Attempt[],discoveries:Discovery[],now?:number,policy?:unknown): T[];
export function shuffle<T>(list:T[], random?:()=>number):T[];
export function entryWordLabel(entry: {word:string; variants?:string[]}): string;
export function matchesEntrySearch(entry: {word:string; variants?:string[]; meaning:string; bridge:string}, query:string): boolean;
