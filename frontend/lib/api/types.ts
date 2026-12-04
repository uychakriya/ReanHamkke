/**
 * Types mirroring docs/api-contract.md (v1). Keep in sync with the contract —
 * change the contract first, then backend and frontend.
 */

// ---------- Common ----------
export type ApiError = {
  status: number;
  error: string;
  message: string;
  path: string;
  timestamp: string;
  fieldErrors?: { field: string; message: string }[];
};

export type Page<T> = {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

export type Role = "USER" | "ADMIN";
export type ContentStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";
export type Skill =
  | "GRAMMAR"
  | "VOCABULARY"
  | "READING"
  | "LISTENING"
  | "SPEAKING"
  | "WRITING"
  | "PRONUNCIATION";
export type LessonState = "LOCKED" | "AVAILABLE" | "IN_PROGRESS" | "COMPLETED";
export type QuestionType =
  | "MULTIPLE_CHOICE"
  | "MULTIPLE_SELECT"
  | "FILL_IN_BLANK"
  | "MATCHING"
  | "SENTENCE_ORDERING"
  | "LISTENING"
  | "READING"
  | "WRITING";

// ---------- Auth ----------
export type UserDto = {
  id: number;
  email: string;
  displayName: string;
  roles: Role[];
  active: boolean;
  currentLanguageCode: string | null;
  currentLevelCode: string | null;
  dailyGoalMinutes: number;
  notificationsEnabled: boolean;
  emailNotificationsEnabled: boolean;
  /** Profile photo, or null to show initials. */
  avatarUrl: string | null;
  createdAt: string;
};

export type AuthResponse = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: UserDto;
};

export type RegisterRequest = { email: string; password: string; displayName: string };
export type LoginRequest = { email: string; password: string };

// ---------- Users & languages ----------
export type UpdateProfileRequest = {
  displayName: string;
  dailyGoalMinutes: number;
  notificationsEnabled: boolean;
  /** Omitted = unchanged. */
  emailNotificationsEnabled?: boolean;
};
export type ChangePasswordRequest = { currentPassword: string; newPassword: string };

export type LanguageLevelDto = { code: string; name: string; orderIndex: number };
export type LanguageDto = {
  id: number;
  code: string;
  name: string;
  nativeName: string;
  levels: LanguageLevelDto[];
};

export type UserLanguageDto = {
  languageCode: string;
  languageName: string;
  levelCode: string;
  levelName: string;
  current: boolean;
};

// ---------- Learning content ----------
export type CourseState = "LOCKED" | "AVAILABLE" | "IN_PROGRESS" | "COMPLETED";

export type LessonSummaryDto = {
  id: number;
  title: string;
  subtitle: string | null;
  orderIndex: number;
  skill: Skill;
  estimatedMinutes: number;
  state: LessonState;
};

export type CourseSummaryDto = {
  id: number;
  code: string;
  title: string;
  description: string;
  orderIndex: number;
  estimatedMinutes: number;
  lessonCount: number;
  completedLessons: number;
  progressPercent: number;
  state: CourseState;
  lessons: LessonSummaryDto[];
};

export type LearningPathDto = {
  id: number;
  title: string;
  description: string;
  levelCode: string;
  levelName: string;
  languageCode: string;
  objectives: string[];
  courseCount: number;
  lessonCount: number;
  completedLessons: number;
  progressPercent: number;
  courses: CourseSummaryDto[];
};

export type CourseQuizSummary = {
  id: number;
  title: string;
  passMark: number;
  timeLimitSeconds: number | null;
  questionCount: number;
};

export type CourseDetailDto = CourseSummaryDto & {
  pathId: number;
  pathTitle: string;
  quiz: CourseQuizSummary | null;
};

export type LessonSectionType =
  | "GRAMMAR_PATTERN"
  | "TEXT"
  | "EXAMPLES"
  | "COMMON_MISTAKES"
  | "LINKS"
  | "READING"
  | "AUDIO"
  | "IMAGE"
  | "TIP";

export type GrammarPatternData = { pattern: string; rules: { label: string; example: string }[] };
export type TextData = { usageRules?: { label: string; text: string }[] };
export type ExampleItem = { korean: string; romanization: string; translation: string; note?: string };
export type ExamplesData = { examples: ExampleItem[] };
export type MistakeItem = { incorrect: string; correct: string; explanation: string };
export type CommonMistakesData = { mistakes: MistakeItem[] };
export type LinkItem = { label: string; lessonId?: number; note?: string };
export type LinksData = { links: LinkItem[] };
export type ReadingData = { passage: string; translation: string };
export type EmptyData = Record<string, never>;

export type SectionDataByType = {
  GRAMMAR_PATTERN: GrammarPatternData;
  TEXT: TextData;
  EXAMPLES: ExamplesData;
  COMMON_MISTAKES: CommonMistakesData;
  LINKS: LinksData;
  READING: ReadingData;
  AUDIO: EmptyData;
  IMAGE: EmptyData;
  TIP: EmptyData;
};
export type SectionData = SectionDataByType[LessonSectionType];

type SectionBase = {
  id: number;
  title: string;
  orderIndex: number;
  body: string | null;
  mediaUrl: string | null;
};
/** Discriminated union so `data` narrows by `type`. */
export type LessonSectionDto = {
  [K in LessonSectionType]: SectionBase & { type: K; data: SectionDataByType[K] };
}[LessonSectionType];

export type VocabularyDto = {
  id: number;
  term: string;
  romanization: string;
  meaning: string;
  partOfSpeech: string | null;
  exampleSentence: string | null;
  exampleTranslation: string | null;
  audioUrl: string | null;
  imageUrl: string | null;
  topic: string | null;
  saved: boolean;
};

export type LessonDetailDto = {
  id: number;
  title: string;
  subtitle: string | null;
  skill: Skill;
  state: LessonState;
  courseId: number;
  courseCode: string;
  courseTitle: string;
  pathTitle: string;
  levelName: string;
  languageName: string;
  orderIndex: number;
  lessonCountInCourse: number;
  estimatedMinutes: number;
  prerequisites: { id: number; title: string }[];
  sections: LessonSectionDto[];
  vocabulary: VocabularyDto[];
  grammarTopics: { id: number; title: string; pattern: string; summary: string }[];
  exerciseCount: number;
  passMark: number;
  courseQuizId: number | null;
  prevLessonId: number | null;
  nextLessonId: number | null;
};

export type CompleteLessonResponse = {
  lessonId: number;
  completed: true;
  courseProgressPercent: number;
  unlockedLessonIds: number[];
  nextLessonId: number | null;
};

// ---------- Exercises & quizzes ----------
export type QuestionOption = { id: number; text: string; side?: "LEFT" | "RIGHT" };

export type QuestionDto = {
  id: number;
  orderIndex: number;
  type: QuestionType;
  prompt: string;
  instructions: string | null;
  options: QuestionOption[];
  passage: string | null;
  mediaUrl: string | null;
  topic: string;
};

export type AnswerPayload = {
  selectedOptionIds?: number[];
  text?: string;
  orderedOptionIds?: number[];
  pairs?: { leftId: number; rightId: number }[];
};

export type AnswerWithQuestion = { questionId: number } & AnswerPayload;

export type SubmitAssessmentRequest = { answers: AnswerWithQuestion[]; durationSeconds: number };

export type QuestionResultDto = {
  questionId: number;
  correct: boolean;
  yourAnswer: string;
  correctAnswer: string;
  explanation: string;
  topic: string;
};

export type QuizDto = {
  id: number;
  title: string;
  courseId: number;
  courseTitle: string;
  passMark: number;
  timeLimitSeconds: number | null;
  questions: QuestionDto[];
};

export type AssessmentResultDto = {
  attemptId: number;
  assessmentId: number;
  kind: "QUIZ" | "LESSON_PRACTICE";
  title: string;
  score: number;
  correctCount: number;
  totalCount: number;
  passed: boolean;
  passMark: number;
  results: QuestionResultDto[];
  weakTopics: { topic: string; missed: number }[];
  recommendation: { lessonId: number; lessonTitle: string; reason: string } | null;
  submittedAt: string;
};

export type QuizAttemptSummaryDto = {
  attemptId: number;
  quizId: number | null;
  lessonId: number | null;
  title: string;
  score: number;
  passed: boolean;
  passMark: number;
  submittedAt: string;
};

// ---------- Progress ----------
export type DashboardDto = {
  displayName: string;
  streakDays: number;
  xp: number;
  language: { code: string; name: string; nativeName: string } | null;
  level: { code: string; name: string } | null;
  continueLearning: {
    lessonId: number;
    lessonTitle: string;
    courseId: number;
    courseCode: string;
    courseTitle: string;
    lessonIndex: number;
    lessonCount: number;
    estimatedMinutes: number;
    courseProgressPercent: number;
  } | null;
  dailyGoal: { goalMinutes: number; minutesToday: number };
  skillProgress: { skill: Skill; label: string; percent: number }[];
  weeklyLearningTime: { date: string; dayLabel: string; minutes: number; today: boolean }[];
  weeklyTotalMinutes: number;
  wordsLearned: number;
  vocabularyDue: number;
  recentQuizResults: QuizAttemptSummaryDto[];
  recommendedNext: {
    type: "REVISE" | "NEXT_LESSON";
    title: string;
    reason: string;
    weakTopic: string | null;
    lessonId: number | null;
    quizId: number | null;
  } | null;
};

export type ProgressDto = {
  completedLessons: number;
  totalLessons: number;
  completedCourses: number;
  totalCourses: number;
  averageQuizScore: number | null;
  totalMinutes: number;
  wordsLearned: number;
  courses: { courseId: number; code: string; title: string; percent: number }[];
  skillAccuracy: { skill: Skill; label: string; percent: number }[];
  weakTopics: { topic: string; missed: number }[];
};

// ---------- Vocabulary ----------
export type ReviewRating = "AGAIN" | "HARD" | "GOOD" | "EASY";

export type SavedWordDto = {
  word: VocabularyDto;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  nextReviewAt: string;
  lastReviewedAt: string | null;
  lastRating: string | null;
};

export type ReviewQueueDto = {
  due: SavedWordDto[];
  dueCount: number;
  reviewedToday: number;
  totalSaved: number;
  upcoming: { date: string; count: number }[];
};

// ---------- AI Tutor ----------
export type TutorIntent =
  | "ASK"
  | "EXPLAIN"
  | "SIMPLIFY"
  | "TRANSLATE"
  | "EXAMPLES"
  | "COMPARE"
  | "CORRECT_WRITING"
  | "EXPLAIN_WRONG_ANSWER";

export type TutorRequest = {
  conversationId?: number;
  lessonId?: number;
  selectedText?: string;
  question: string;
  intent?: TutorIntent;
  questionId?: number;
  learnerAnswer?: string;
};

export type AiSource = { type: "SECTION" | "VOCABULARY" | "GRAMMAR"; id: number; title: string };

export type AiMessageDto = {
  id: number;
  role: "USER" | "ASSISTANT";
  content: string;
  lessonBased: string | null;
  aiGenerated: string | null;
  practiceQuestion: string | null;
  sources: AiSource[];
  provider: string | null;
  devAdapter: boolean;
  createdAt: string;
};

export type TutorResponse = {
  conversationId: number;
  userMessage: AiMessageDto;
  reply: AiMessageDto;
};

export type AiConversationSummary = {
  id: number;
  title: string;
  lessonId: number | null;
  lessonTitle: string | null;
  updatedAt: string;
  messageCount: number;
};

export type AiConversationDetail = {
  id: number;
  title: string;
  lessonId: number | null;
  messages: AiMessageDto[];
};

export type AiStatusDto = { provider: string; model: string; devAdapter: boolean; enabled: boolean };

// ---------- Admin ----------
export type AdminLanguageDto = {
  id: number;
  code: string;
  name: string;
  nativeName: string;
  active: boolean;
};
export type AdminLanguageUpsert = Omit<AdminLanguageDto, "id">;

export type AdminLevelDto = {
  id: number;
  languageId: number;
  code: string;
  name: string;
  orderIndex: number;
};
export type AdminLevelUpsert = Omit<AdminLevelDto, "id">;

export type AdminLearningPathUpsert = {
  languageId: number;
  levelId: number;
  title: string;
  description: string;
  objectives: string[];
  orderIndex: number;
  status: ContentStatus;
};
export type AdminLearningPathDto = AdminLearningPathUpsert & { id: number };

export type AdminCourseUpsert = {
  pathId: number;
  code: string;
  title: string;
  description: string;
  orderIndex: number;
  estimatedMinutes: number;
  status: ContentStatus;
};
export type AdminCourseDto = AdminCourseUpsert & { id: number };

export type AdminLessonSummaryDto = {
  id: number;
  title: string;
  courseId: number;
  courseCode: string;
  courseTitle: string;
  orderIndex: number;
  skill: Skill;
  status: ContentStatus;
  updatedAt: string;
  sectionCount: number;
  exerciseCount: number;
};

export type AdminSectionUpsert = {
  id?: number;
  type: LessonSectionType;
  title: string;
  body: string | null;
  data: object;
  mediaId: number | null;
};

export type AdminLessonUpsert = {
  courseId: number;
  title: string;
  subtitle: string | null;
  summary: string | null;
  skill: Skill;
  orderIndex?: number;
  estimatedMinutes: number;
  prerequisiteLessonIds: number[];
  sections: AdminSectionUpsert[];
  vocabularyIds: number[];
  grammarTopicIds: number[];
  mediaIds: number[];
};

export type MediaType = "IMAGE" | "AUDIO" | "DOCUMENT";

export type MediaDto = {
  id: number;
  type: MediaType;
  filename: string;
  contentType: string;
  sizeBytes: number;
  url: string;
  altText: string | null;
  createdAt: string;
};

export type ReadinessItem = { key: string; label: string; ok: boolean; required: boolean };

export type AdminLessonDto = Omit<AdminLessonUpsert, "sections"> & {
  id: number;
  status: ContentStatus;
  courseCode: string;
  courseTitle: string;
  pathTitle: string;
  levelName: string;
  createdAt: string;
  updatedAt: string;
  sections: (AdminSectionUpsert & { id: number; orderIndex: number; mediaUrl: string | null })[];
  media: MediaDto[];
  exerciseCount: number;
  readiness: ReadinessItem[];
};

export type AdminQuestionOption = {
  id?: number;
  text: string;
  correct: boolean;
  side?: "LEFT" | "RIGHT";
  matchKey?: string;
  orderPosition?: number;
};

export type AdminQuestionDto = Omit<QuestionDto, "options" | "id"> & {
  id?: number;
  options: AdminQuestionOption[];
  acceptedAnswers: string[];
  explanation: string;
  status: ContentStatus;
};

export type AdminQuizUpsert = {
  courseId: number;
  title: string;
  passMark: number;
  timeLimitSeconds: number | null;
  shuffleQuestions: boolean;
  status: ContentStatus;
  questions: AdminQuestionDto[];
};
export type AdminQuizDto = AdminQuizUpsert & { id: number };

export type AdminVocabularyUpsert = Omit<VocabularyDto, "id" | "saved"> & {
  languageId: number;
  lessonIds: number[];
};
export type AdminVocabularyDto = AdminVocabularyUpsert & { id: number };

export type AdminUserDto = UserDto & { lastActiveAt: string | null; completedLessons: number };

export type AdminAiSettings = {
  provider: string;
  model: string;
  enabled: boolean;
  features: { explain: boolean; translate: boolean; correctWriting: boolean; examples: boolean };
  rateLimitPerMinute: number;
};

export type AdminAiUsage = {
  requests7d: number;
  requestsToday: number;
  byDay: { date: string; count: number }[];
  topLessons: { lessonId: number; title: string; count: number }[];
};

export type AdminDashboardDto = {
  totalLearners: number;
  activeLearners7d: number;
  lessonsPublished: number;
  lessonsDraft: number;
  averageQuizScore: number | null;
  completions7d: number;
  aiRequests7d: number;
  activityByDay: { date: string; dayLabel: string; activeLearners: number; lessonsCompleted: number }[];
  coursePerformance: {
    courseId: number;
    code: string;
    title: string;
    completionRate: number;
    averageQuizScore: number | null;
  }[];
  weakTopics: { topic: string; missRate: number; attempts: number }[];
  recentContent: {
    type: "LESSON" | "COURSE" | "PATH" | "QUIZ";
    id: number;
    title: string;
    status: ContentStatus;
    updatedAt: string;
  }[];
};

// ---------- Email notifications ----------
export type EmailStatus = { configured: boolean; from: string | null; schedule: string; zone: string };
export type ReminderRunResult = { checked: number; sent: number; skipped: number; failed: number };

// ---- books (recommended reading library) ----
export type BookDto = {
  id: number;
  title: string;
  subtitle: string | null;
  author: string | null;
  publisher: string | null;
  levelCode: string | null;
  levelName: string | null;
  description: string | null;
  coverUrl: string | null;
  fileUrl: string | null;
  fileContentType: string | null;
  fileSizeBytes: number | null;
  externalUrl: string | null;
  orderIndex: number;
};

export type BookUpsert = {
  languageId: number;
  levelId: number | null;
  title: string;
  subtitle: string | null;
  author: string | null;
  publisher: string | null;
  description: string | null;
  coverMediaId: number | null;
  fileMediaId: number | null;
  externalUrl: string | null;
  rightsConfirmed: boolean;
  orderIndex?: number;
};

export type AdminBookDto = BookDto & {
  languageId: number;
  levelId: number | null;
  coverMediaId: number | null;
  fileMediaId: number | null;
  rightsConfirmed: boolean;
  status: ContentStatus;
  createdAt: string;
  updatedAt: string;
};
