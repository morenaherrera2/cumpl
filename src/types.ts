export type QuestionType = 'multiple' | 'boolean'
export type GameMode = 'manual' | 'automatic' | 'individual'
export type ScoringMode = 'correct' | 'speed' | 'custom'
export type FeedbackMode = 'immediate' | 'after_question'
export type GameStatus = 'lobby' | 'question' | 'revealed' | 'paused' | 'finished'

export interface AnswerOption {
  id: string
  text: string
  imageUrl?: string
  isCorrect: boolean
}

export interface Question {
  id: string
  prompt: string
  imageUrl?: string
  resultImageUrl?: string
  type: QuestionType
  seconds: number
  points: number
  explanation?: string
  options: AnswerOption[]
}

export interface QuizTheme {
  primary: string
  secondary: string
  background: string
  logoUrl?: string
}

export interface Quiz {
  id: string
  name: string
  description: string
  coverUrl?: string
  createdAt: string
  updatedAt: string
  mode: GameMode
  scoring: ScoringMode
  feedback: FeedbackMode
  autoAdvanceSeconds: number
  theme: QuizTheme
  questions: Question[]
}

export interface Participant {
  id: string
  sessionId: string
  name: string
  joinedAt: string
  active: boolean
}

export interface SubmittedAnswer {
  id: string
  participantId: string
  questionId: string
  optionId: string
  answeredAt: string
  elapsedMs: number
  correct: boolean
  points: number
}

export interface Game {
  id: string
  code: string
  quizId: string
  quizSnapshot: Quiz
  createdAt: string
  startedAt?: string
  finishedAt?: string
  status: GameStatus
  joinOpen: boolean
  currentQuestionIndex: number
  questionStartedAt?: string
  questionEndsAt?: string
  pausedRemainingMs?: number
  autoAdvanceAt?: string
  participants: Participant[]
  answers: SubmittedAnswer[]
}

export interface AppDatabase {
  version: number
  contentRevision?: number
  quizzes: Quiz[]
  games: Game[]
}

export interface RankingRow {
  participant: Participant
  points: number
  correct: number
  incorrect: number
  unanswered: number
  elapsedMs: number
}
