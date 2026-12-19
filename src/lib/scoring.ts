import type { Game, Question, RankingRow, ScoringMode } from '../types'

export function calculatePoints(question: Question, scoring: ScoringMode, correct: boolean, elapsedMs: number) {
  if (!correct) return 0
  if (scoring === 'correct') return 1000
  if (scoring === 'custom') return question.points
  const durationMs = Math.max(question.seconds * 1000, 1)
  const speedRatio = Math.max(0, Math.min(1, 1 - elapsedMs / durationMs))
  return Math.round(question.points * (0.5 + speedRatio * 0.5))
}

export function buildRanking(game: Game): RankingRow[] {
  return game.participants
    .filter((participant) => participant.active)
    .map((participant) => {
      const answers = game.answers.filter((answer) => answer.participantId === participant.id)
      return {
        participant,
        points: answers.reduce((sum, answer) => sum + answer.points, 0),
        correct: answers.filter((answer) => answer.correct).length,
        incorrect: answers.filter((answer) => !answer.correct).length,
        unanswered: Math.max(0, game.quizSnapshot.questions.length - answers.length),
        elapsedMs: answers.reduce((sum, answer) => sum + answer.elapsedMs, 0),
      }
    })
    .sort((a, b) => b.points - a.points || b.correct - a.correct || a.elapsedMs - b.elapsedMs || a.participant.joinedAt.localeCompare(b.participant.joinedAt))
}

export function getQuestionDistribution(game: Game, questionId: string) {
  const question = game.quizSnapshot.questions.find((item) => item.id === questionId)
  if (!question) return []
  return question.options.map((option) => ({
    option,
    count: game.answers.filter((answer) => answer.questionId === questionId && answer.optionId === option.id).length,
  }))
}
