export type Subject = 'physics' | 'chemistry' | 'biology';
export type SubBranch = 'physics' | 'physical' | 'organic' | 'inorganic' | 'botany' | 'zoology';
export type PrepLevel = 'beginner' | 'intermediate' | 'advanced' | 'revision';
export type SubjectStatus = 'not_started' | 'early' | 'halfway' | 'mostly_done' | 'revision';
export type Weekday = 'sunday' | 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type Weightage = 'low' | 'medium' | 'high';
export type TaskType =
  | 'lecture'
  | 'theory'
  | 'ncert'
  | 'formula'
  | 'diagram'
  | 'dpp'
  | 'pyq'
  | 'mcq'
  | 'revision'
  | 'test'
  | 'analysis'
  | 'backlog';
export type TaskPriority = 'high' | 'medium' | 'low';
export type TaskStatus = 'pending' | 'completed' | 'backlog';
export type MockTestType = 'full' | 'part' | 'chapter';

export interface ChapterChecklist {
  lectureDone?: boolean;
  theoryDone?: boolean;
  conceptDone?: boolean;
  formulasDone?: boolean;
  ncertDone?: boolean;
  diagramsDone?: boolean;
  tablesDone?: boolean;
  terminologyDone?: boolean;
  dppDone?: boolean;
  pyqDone?: boolean;
  revisionDone?: boolean;
  testDone?: boolean;
}

export interface UserProfile {
  userId: string;
  name: string;
  email?: string;
  examYear: number;
  examDate: string; // YYYY-MM-DD
  dailyStudyHours: number;
  dailyStudyTime: string;
  prepLevel: PrepLevel;
  physicsStatus: SubjectStatus;
  chemistryStatus: SubjectStatus;
  biologyStatus: SubjectStatus;
  targetScore: number;
  weeklyTestDay: Weekday;
  revisionIntervals: number[]; // e.g. [0, 1, 7, 14, 30]
  phaseShares: number[]; // e.g. [45, 25, 20, 10]
  onboardingCompleted: boolean;
  theme: 'light' | 'dark';
  remindersEnabled: boolean;
  reminderTime?: string;
  lastMotivation?: string;
  lastMotivationDate?: string;
}

export interface Chapter {
  id: string;
  userId: string;
  subject: Subject;
  subBranch: SubBranch;
  name: string;
  sourceType: 'pdf' | 'manual' | 'neet_reference';
  sourceFileName?: string;
  sourceVersion: number;
  topics: string[];
  lectureCount: number;
  lectureDurationMin: number;
  lecturesCompleted: number;
  recommendedDate?: string;
  targetDate?: string;
  difficulty: Difficulty;
  weightage: Weightage;
  missingFields: string[];
  notes: string;
  dppTarget: number;
  dppDone: number;
  pyqTarget: number;
  pyqDone: number;
  mcqTarget: number;
  mcqDone: number;
  checklist: ChapterChecklist;
  isComplete: boolean;
  completedAt?: string;
  nextRevisionDate?: string;
  revisionStage: number;
}

export interface DailyTask {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  subject: Subject | 'general';
  subBranch: SubBranch | 'general';
  chapterId?: string;
  chapterName: string;
  title: string;
  description: string;
  taskType: TaskType;
  estimatedMinutes: number;
  priority: TaskPriority;
  status: TaskStatus;
  revisionIntervalDay?: number;
  completedAt?: string;
  originalDate?: string;
  order: number;
}

export interface MockTest {
  id: string;
  userId: string;
  name: string;
  date: string;
  testType: MockTestType;
  physicsCorrect: number;
  physicsIncorrect: number;
  physicsUnattempted: number;
  chemistryCorrect: number;
  chemistryIncorrect: number;
  chemistryUnattempted: number;
  biologyCorrect: number;
  biologyIncorrect: number;
  biologyUnattempted: number;
  physicsMarks: number;
  chemistryMarks: number;
  biologyMarks: number;
  totalMarks: number;
  totalQuestions: number;
  accuracy: number;
  weakChapters: string[];
  notes: string;
}

export interface PdfUploadRecord {
  id: string;
  userId: string;
  subject: Subject;
  fileName: string;
  version: number;
  uploadedAt: string;
  chaptersExtracted: number;
  summary: string;
  missingInfoNotes: string[];
}

export interface ExtractedChapterDraft {
  name: string;
  subBranch: SubBranch;
  topics: string[];
  lectureCount: number | null;
  lectureDurationMin: number | null;
  recommendedDate: string | null;
  dppTarget: number | null;
  pyqTarget: number | null;
  revisionCheckpoint: string | null;
  completionRequirements: string | null;
  difficulty: Difficulty;
  missingFields: string[];
}

export interface PdfExtractionResult {
  subjectDetected: Subject;
  summary: string;
  chapters: ExtractedChapterDraft[];
  missingInfoNotes: string[];
  coverageNotes: string[];
}

export type AppView =
  | 'dashboard'
  | 'syllabus'
  | 'tasks'
  | 'calendar'
  | 'tests'
  | 'analytics'
  | 'profile';
