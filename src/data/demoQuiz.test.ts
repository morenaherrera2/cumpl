import { describe, expect, it } from 'vitest'
import { demoQuiz } from './demoQuiz'

describe('birthday quiz content', () => {
  it('contains 19 playable questions with one correct answer each', () => {
    expect(demoQuiz.questions).toHaveLength(19)
    for (const question of demoQuiz.questions) {
      expect(question.options.filter((option) => option.isCorrect), question.id).toHaveLength(1)
    }
  })

  it('links the eight requested result images to their source question numbers', () => {
    const withImage = Object.fromEntries(
      demoQuiz.questions
        .filter((question) => question.resultImageUrl)
        .map((question) => [question.id, question.resultImageUrl]),
    )
    expect(withImage).toEqual({
      'more-q3': '/assets/results/q03-ia.jpg',
      'more-q4': '/assets/results/q04-tini.jpg',
      'more-q8': '/assets/results/q08-cris-morena.png',
      'more-q10': '/assets/results/q10-noche.png',
      'more-q11': '/assets/results/q11-patricio.png',
      'more-q16': '/assets/results/q16-tercer-mundo.png',
      'more-q17': '/assets/results/q17-plata.png',
      'more-q18': '/assets/results/q18-municipal.png',
    })
  })
})
