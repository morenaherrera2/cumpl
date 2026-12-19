import { describe, expect, it } from 'vitest'
import { buildRanking, calculatePoints } from './scoring'
import type { Game, Question } from '../types'

const question: Question = {
  id: 'q1', prompt: 'Pregunta', type: 'multiple', seconds: 20, points: 1000,
  options: [{ id: 'o1', text: 'Si', isCorrect: true }, { id: 'o2', text: 'No', isCorrect: false }],
}

describe('scoring', () => {
  it('never awards points for an incorrect answer', () => {
    expect(calculatePoints(question, 'speed', false, 100)).toBe(0)
  })

  it('awards more speed points for a faster answer', () => {
    expect(calculatePoints(question, 'speed', true, 1000)).toBeGreaterThan(calculatePoints(question, 'speed', true, 15000))
  })

  it('uses deterministic ranking tie breakers', () => {
    const game = {
      quizSnapshot: { questions: [question] },
      participants: [
        { id: 'p1', sessionId: 's1', name: 'Ana', joinedAt: '2026-01-01T00:00:00Z', active: true },
        { id: 'p2', sessionId: 's2', name: 'Beto', joinedAt: '2026-01-01T00:00:01Z', active: true },
      ],
      answers: [
        { id: 'a1', participantId: 'p1', questionId: 'q1', optionId: 'o1', answeredAt: '', elapsedMs: 4000, correct: true, points: 800 },
        { id: 'a2', participantId: 'p2', questionId: 'q1', optionId: 'o1', answeredAt: '', elapsedMs: 5000, correct: true, points: 800 },
      ],
    } as Game
    expect(buildRanking(game)[0].participant.name).toBe('Ana')
  })
})
