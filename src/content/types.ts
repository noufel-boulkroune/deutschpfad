/**
 * Course content model.
 *
 * Content is plain JSON (one file per lesson) so it can later come from a CMS
 * or an API without touching UI code. Lesson ids are progress keys in users'
 * saved data: never rename them.
 */

/** Text shown in the learner's interface language. */
export interface Localized {
  en: string;
  ar: string;
  /** Added at load time from content/fr.json (keyed by the English text). */
  fr?: string;
}

/**
 * Exercise text: German text is a plain string (shown as-is in every language);
 * English text carries its Arabic translation.
 */
export type Text = string | Localized;

/**
 * Memory cue for a concrete word (shown on the MEET card, options and the match game).
 * Only for concrete words: abstract words have none (no forced emojis).
 */
export type Visual =
  | { kind: "color"; value: string } // "#rrggbb" swatch
  | { kind: "emoji"; value: string }
  | { kind: "digits"; value: string }
  /** A word picture; value = file under public/pictures/ (content/pictures.ts). */
  | { kind: "image"; value: string };

/** A German word or phrase with its meaning. */
export interface Entry {
  de: string;
  en: string;
  ar: string;
  fr?: string;
  visual?: Visual;
}

export interface GrammarTable {
  /** First row is the header. */
  rows: string[][];
  /** Columns whose cells are German and can be played as audio. */
  germanColumns: number[];
}

export interface GrammarSection {
  heading: Localized;
  body: Localized;
  table?: GrammarTable;
}

interface ExerciseBase {
  /** Why the answer is right. Shown after every answer. */
  explain?: Localized;
  /** Translation of the prompt. */
  translation?: Localized;
}

export interface ChoiceExercise extends ExerciseBase {
  type: "choice";
  prompt: Text;
  options: Text[];
  answer: number;
}

export interface ListenExercise extends ExerciseBase {
  type: "listen";
  /** German text that is played. */
  audio: string;
  options: Text[];
  answer: number;
}

export interface FillExercise extends ExerciseBase {
  type: "fill";
  /** Use ___ for the gap. */
  prompt: Text;
  /** Accepted answers; the first one is shown as the solution. */
  accept: string[];
}

export interface OrderExercise extends ExerciseBase {
  type: "order";
  /** Words in the correct order. Punctuation tokens are added automatically. */
  words: string[];
}

export interface MatchExercise extends ExerciseBase {
  type: "match";
  pairs: Entry[];
}

export interface SpeakExercise extends ExerciseBase {
  type: "speak";
  /** German sentence the learner must say. */
  text: string;
}

/* New exercise types (U3.2). Generated from lesson content at runtime, or from `extra/*.json`. */

/** Hear a sentence, type it (umlaut keys, gentle grading: domain/dictation.ts). */
export interface DictationExercise extends ExerciseBase { type: "dictation"; text: string }
/** Two words that differ by one sound: hear one, pick which (domain/minimalPairs). */
export interface PairsExercise extends ExerciseBase { type: "pairs"; options: string[]; answer: number }
/** Sort nouns into der / die / das (gender colours). Each noun is given with its article. */
export interface SortExercise extends ExerciseBase { type: "sort"; nouns: string[] }
/** Find the one wrong word: `words` is the wrong sentence in tokens, `wrong` its index, `fix` the right word. */
export interface MistakeExercise extends ExerciseBase { type: "mistake"; words: string[]; wrong: number; fix: string; correct: string }
/** Fill in a verb's conjugation table (rows with `given` are shown). */
export interface ConjugateExercise extends ExerciseBase { type: "conjugate"; verb: string; rows: { person: string; form: string; given?: boolean }[] }
/** A picture (visual cue) → pick the German word. */
export interface PictureExercise extends ExerciseBase { type: "picture"; visual: Visual; options: string[]; answer: number }
/** A short dialogue to listen to, then comprehension questions (all must be right). */
export interface DialogueExercise extends ExerciseBase {
  type: "dialogue";
  lines: { speaker: "A" | "B"; de: string; en: string; ar: string; fr?: string }[];
  questions: { prompt: Localized; options: Localized[]; answer: number }[];
}
/** Write a few sentences; AI correction in the private copy / own key, else self-check against the model answer. */
export interface WriteExercise extends ExerciseBase { type: "write"; task: Localized; model: string; checklist: Localized[] }

export type Exercise =
  | ChoiceExercise
  | ListenExercise
  | FillExercise
  | OrderExercise
  | MatchExercise
  | SpeakExercise
  | DictationExercise
  | PairsExercise
  | SortExercise
  | MistakeExercise
  | ConjugateExercise
  | PictureExercise
  | DialogueExercise
  | WriteExercise;

/** Extra practice per lesson (`extra/*.json`): dialogues and writing tasks, attached as `Lesson.extra` at load. */
export interface ExtraFile { items: { lessonId: string; exercise: Exercise }[] }

export type ExerciseType = Exercise["type"];

export interface Lesson {
  id: string;
  title: string;
  subtitle: Localized;
  goal: Localized;
  /** Reference to the course book (section and page only). */
  bookRef?: string;
  words: Entry[];
  phrases: Entry[];
  grammar: GrammarSection[];
  exercises: Exercise[];
  /** Extra practice (dialogue, writing) from `extra/*.json`, attached at load; never part of `exercises` (path parts stay the same). */
  extra?: Exercise[];
}

/**
 * An extra practice pack (W vs V, ihr/er/du, introduce yourself). Same shape as a lesson, plus
 * the lesson it follows on the guided path. Packs are not part of the word bank.
 */
export interface Pack extends Lesson {
  /** Offered on the guided path once this lesson is done (still open any time from Practice). */
  after: string;
  /** New German without recorded audio yet (`npm run audio`, then remove the flag). */
  audioPending?: boolean;
}

/** A Stunde (class session) in the teacher's order. */
export interface Unit {
  id: string;
  /** Stunde number, or null for revision units. */
  number: number | null;
  name: Localized;
  lessons: { id: string; label: string }[];
  /** Optional section (e.g. "Big ideas"): shown in Learn, never on the Continue path. Owner decision 2026-12-28. */
  optional?: boolean;
}

export interface LevelInfo {
  id: string;
  name: Localized;
  ready: boolean;
}

export interface Level {
  id: string;
  name: Localized;
  units: Unit[];
}

/** Extra vocabulary for a level, by topic (src/content/levels/<level>/vocabulary.json). */
export interface VocabTopic {
  id: string;
  name: Localized;
  words: Entry[];
}

export interface Vocabulary {
  topics: VocabTopic[];
}

/** Listening & reading per Stunde (U5): `levels/<level>/listening/*.json`. */
export interface Question { prompt: Localized; options: Localized[]; answer: number }
export interface ListeningUnit {
  unitId: string;
  dialogue: {
    title: Localized;
    /** A = a woman (female German voice), B = a man (male German voice). */
    names: { A: string; B: string };
    lines: { speaker: "A" | "B"; de: string; en: string; ar: string; fr?: string }[];
    /** Line indices to write down (dictation). */
    dictation: number[];
    questions: Question[];
  };
  story: {
    title: string;
    titleTr: Localized;
    sentences: { de: string; en: string; ar: string; fr?: string }[];
    /** Every word form of the story (lower-case) → meaning in context. */
    glossary: Record<string, Localized>;
    questions: Question[];
  };
}
export interface ListeningFile { units: ListeningUnit[] }
