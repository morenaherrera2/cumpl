import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { engine, getParticipantQuestion } from './engine'
import { buildRanking } from '../lib/scoring'

describe('local game engine', () => {
  beforeEach(() => engine.resetDemo())
  afterEach(() => vi.useRealTimers())

  it('persists 100 unique participants and prevents duplicate answers', () => {
    const game = engine.createGame('quiz-demo-22')
    const participants = Array.from({ length: 100 }, (_, index) => engine.joinGame(game.code, `Jugador ${index + 1}`, `session-${index + 1}`))
    expect(engine.getSnapshot().games[0].participants).toHaveLength(100)
    engine.startGame(game.code)
    const firstQuestion = engine.getSnapshot().games[0].quizSnapshot.questions[0]
    const correctOption = firstQuestion.options.find((option) => option.isCorrect)!
    for (const participant of participants) engine.submitAnswer(game.code, participant.id, firstQuestion.id, correctOption.id)
    const updated = engine.getSnapshot().games.find((item) => item.code === game.code)!
    expect(updated.answers).toHaveLength(100)
    expect(buildRanking(updated)).toHaveLength(100)
    expect(() => engine.submitAnswer(game.code, participants[0].id, firstQuestion.id, correctOption.id)).toThrow('ya había sido registrada')
  })

  it('restores the same participant for the same session', () => {
    const game = engine.createGame('quiz-demo-22')
    const first = engine.joinGame(game.code, 'Reingreso', 'stable-session')
    const restored = engine.joinGame(game.code, 'Otro nombre', 'stable-session')
    expect(restored.id).toBe(first.id)
    expect(engine.getSnapshot().games[0].participants).toHaveLength(1)
  })

  it('reveals and advances an automatic game according to server-style timestamps', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-16T20:00:00Z'))
    const quiz = engine.getSnapshot().quizzes[0]
    quiz.mode = 'automatic'
    quiz.autoAdvanceSeconds = 3
    engine.saveQuiz(quiz)
    const game = engine.createGame(quiz.id)
    const participant = engine.joinGame(game.code, 'Automático', 'auto-session')
    engine.startGame(game.code)
    const firstQuestion = engine.getSnapshot().games[0].quizSnapshot.questions[0]
    engine.submitAnswer(game.code, participant.id, firstQuestion.id, firstQuestion.options.find((option) => option.isCorrect)!.id)
    engine.tick(game.code)
    expect(engine.getSnapshot().games[0].status).toBe('revealed')
    vi.advanceTimersByTime(3100)
    engine.tick(game.code)
    expect(engine.getSnapshot().games[0].currentQuestionIndex).toBe(1)
    expect(engine.getSnapshot().games[0].status).toBe('question')
  })

  it('keeps independent progress and finishes when everyone completes individual mode', () => {
    const quiz = engine.getSnapshot().quizzes[0]
    quiz.mode = 'individual'
    engine.saveQuiz(quiz)
    const created = engine.createGame(quiz.id)
    const ana = engine.joinGame(created.code, 'Ana', 'individual-ana')
    const beto = engine.joinGame(created.code, 'Beto', 'individual-beto')
    engine.startGame(created.code)
    const firstQuestion = engine.getSnapshot().games[0].quizSnapshot.questions[0]
    engine.submitAnswer(created.code, ana.id, firstQuestion.id, firstQuestion.options.find((option) => option.isCorrect)!.id)
    let game = engine.getSnapshot().games[0]
    expect(getParticipantQuestion(game, ana.id)?.id).toBe(game.quizSnapshot.questions[1].id)
    expect(getParticipantQuestion(game, beto.id)?.id).toBe(game.quizSnapshot.questions[0].id)
    for (const participant of [ana, beto]) {
      game = engine.getSnapshot().games[0]
      for (const question of game.quizSnapshot.questions) {
        if (game.answers.some((answer) => answer.participantId === participant.id && answer.questionId === question.id)) continue
        engine.submitAnswer(created.code, participant.id, question.id, question.options.find((option) => option.isCorrect)!.id)
        game = engine.getSnapshot().games[0]
      }
    }
    expect(engine.getSnapshot().games[0].status).toBe('finished')
  })
})
