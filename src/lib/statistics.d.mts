import type {Attempt,VocabEntry,RecallGrade} from '../types';
import type {MeaningProgress} from './engine.mjs';
export interface Counts {tested:number;correct:number;failed:number}
export interface AssistedCounts {total:number;complete:number;partial:number;miss:number;other:number;wordKnown:number;wordCorrect:number;withoutEvidence:number}
export interface ReviewStats {total:number;correct:number;partial:number;miss:number;retries:number;withoutEvidence:number;grades:Record<RecallGrade,number>;directions:{inverse:number;direct:number;legacy:number};association:AssistedCounts;keys:AssistedCounts}
export interface EntryMeaningStats {rows:(MeaningProgress&{association:Counts;keys:Counts})[];obsoleteTraditional:number;obsoleteAssisted:number;reviews:ReviewStats}
export interface CatalogMeaningStats {total:number;evaluated:number;evoked:number;recognized:number;lastFailed:number;recognition:Counts;recall:Counts;association:Counts;keys:Counts;obsoleteTraditional:number;obsoleteAssisted:number}
export interface AttemptEvidence {known:boolean;inverse:boolean;assisted:boolean;wordRecalled:boolean|null;rows:{id:string;revision:number;text:string|null;recalled:boolean|null}[]}
export function indexAttempts(attempts:Attempt[]):Map<string,Attempt[]>;
export function reviewStatistics(attempts:Attempt[]):ReviewStats;
export function entryMeaningStatistics(entry:VocabEntry,attempts:Attempt[]):EntryMeaningStats;
export function catalogMeaningStatistics(entries:VocabEntry[],attempts:Attempt[]):CatalogMeaningStats;
export function attemptEvidence(entry:VocabEntry|undefined,attempt:Attempt):AttemptEvidence;
