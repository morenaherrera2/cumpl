import type { AnswerOption, Question, Quiz } from '../types'

const now = '2026-12-18T15:00:00.000Z'

const options = (questionId: string, values: Array<[string, boolean]>): AnswerOption[] =>
  values.map(([text, isCorrect], index) => ({ id: `${questionId}-${index + 1}`, text, isCorrect }))

const question = (
  sourceNumber: number,
  prompt: string,
  values: Array<[string, boolean]>,
  extras: Partial<Question> = {},
): Question => {
  const id = `more-q${sourceNumber}`
  return {
    id,
    prompt,
    type: 'multiple',
    points: 1000 + Math.floor(sourceNumber / 5) * 100,
    options: options(id, values),
    ...extras,
    seconds: 15,
  }
}

export const demoQuiz: Quiz = {
  id: 'quiz-demo-22',
  name: '¿Cuánto conocés a More?',
  description: 'Una mezcla de cultura general y momentos de mi vida para celebrar mis 22.',
  createdAt: now,
  updatedAt: now,
  mode: 'automatic',
  scoring: 'speed',
  feedback: 'after_question',
  autoAdvanceSeconds: 2,
  theme: { primary: '#f72585', secondary: '#7b2cbf', background: '#18091f' },
  questions: [
    question(1, '¿Masa fina o masa seca?', [
      ['Masa fina', false], ['Masa seca', true],
    ], { seconds: 15 }),

    question(16, '¿Por qué surgió el término “tercer mundo”?', [
      ['Por el nivel de pobreza', false],
      ['Por la división política durante la Guerra Fría', true],
      ['Por ser países colonizados', false],
    ], { seconds: 25, resultImageUrl: '/assets/results/q16-tercer-mundo.png' }),

    question(2, '¿Cuántas veces se desmayó More?', [
      ['1 vez', false], ['2 veces', false], ['3 veces', true],
    ], { explanation: 'Una vez en misa y dos veces en el colectivo.' }),

    question(3, '¿Cuál es el puesto de More?', [
      ['Analista de IA', true],
      ['Analista de innovación', false],
      ['Líder de IA', false],
    ], { resultImageUrl: '/assets/results/q03-ia.jpg' }),

    question(5, '¿Cuál fue la relación más larga de More?', [
      ['Guada', true], ['Fede', false], ['Tini', false],
    ]),

    question(17, '¿De dónde proviene el nombre Argentina?', [
      ['De una tribu indígena', false],
      ['De la palabra latina que significa plata', true],
      ['Del apellido de un explorador', false],
    ], { seconds: 25, resultImageUrl: '/assets/results/q17-plata.png' }),

    question(4, '¿Cuántas veces vio More a Tini?', [
      ['1 vez', false], ['2 veces', true], ['3 veces', false],
    ], { resultImageUrl: '/assets/results/q04-tini.jpg' }),

    question(7, '¿Cuántos años tienen India y Wendy?', [
      ['7 y 2', false], ['8 y 3', true], ['7 y 3', false],
    ]),

    question(8, '¿Qué serie vio más More?', [
      ['Casi Ángeles', true], ['Las chicas del cable', false], ['Violetta', false],
    ], { resultImageUrl: '/assets/results/q08-cris-morena.png' }),

    question(18, '¿More trabaja para la Municipalidad?', [
      ['Sí', false], ['No', true],
    ], { type: 'boolean', seconds: 15, resultImageUrl: '/assets/results/q18-municipal.png' }),

    question(9, 'Si More sale a comer, ¿qué pide?', [
      ['Milanesa napolitana con puré', false],
      ['Sorrentinos con crema', false],
      ['Ravioles de verdura con bolognesa', false],
      ['Todas son correctas', true],
    ], { seconds: 22 }),

    question(19, '¿Qué significan las siglas SUBE?', [
      ['Servicio Urbano de Boletos Electrónicos', false],
      ['Sistema Único de Boleto Electrónico', true],
      ['Sistema Universal de Boletos Estatales', false],
    ], { seconds: 25 }),

    question(10, '¿Día o noche?', [
      ['Día', false], ['Noche', true],
    ], { seconds: 15, resultImageUrl: '/assets/results/q10-noche.png' }),

    question(11, '¿Qué hace More cuando quiere evitar que alguien le guste más?', [
      ['Lo imagina haciendo caca', true],
      ['Contacto cero', false],
      ['Jamás evitaría el amor', false],
    ], { seconds: 20, resultImageUrl: '/assets/results/q11-patricio.png' }),

    question(13, '¿Quién dio el primer paso con Fede?', [
      ['More', true], ['Fede', false],
    ], { seconds: 15 }),

    question(14, '¿Qué es lo primero que More le mira a cualquier persona?', [
      ['La sonrisa', true], ['Los ojos', false], ['Las manos', false],
    ]),

    question(15, '¿Qué es lo mejor que podés decirle a More?', [
      ['Linda', false], ['Graciosa', true], ['Inteligente', false],
    ], { explanation: 'El orden completo es: graciosa, inteligente y linda.', points: 1500 }),

    question(6, '¿Dónde quiere viajar More?', [
      ['Maldivas', false], ['Egipto', true], ['Chile a comprar', false],
    ]),

    question(12, '¿Qué frase identifica a More?', [
      ['Todo pasa por algo', false],
      ['El que no mama no llora', true],
      ['No escupas al cielo', false],
    ], { points: 1500 }),
  ],
}
