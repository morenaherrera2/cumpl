import { buildRanking } from '../lib/scoring'
import type { Game } from '../types'

const quote = (value: unknown) => `"${String(value ?? '').replaceAll('"', '""')}"`

function download(name: string, rows: unknown[][]) {
  const csv = createCsv(rows)
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const anchor = document.createElement('a')
  anchor.href = url; anchor.download = name; anchor.click()
  URL.revokeObjectURL(url)
}

export function createCsv(rows: unknown[][]) {
  return `\uFEFF${rows.map((row) => row.map(quote).join(';')).join('\r\n')}`
}

export function exportParticipants(game: Game) {
  download(`participantes-${game.code}.csv`, [
    ['Nombre', 'Ingreso', 'Estado'],
    ...game.participants.map((participant) => [participant.name, participant.joinedAt, participant.active ? 'Activo' : 'Eliminado']),
  ])
}

export function exportAnswers(game: Game) {
  download(`respuestas-${game.code}.csv`, [
    ['Participante', 'Pregunta', 'Respuesta', 'Correcta', 'Tiempo (ms)', 'Puntos', 'Fecha'],
    ...game.answers.map((answer) => {
      const participant = game.participants.find((item) => item.id === answer.participantId)
      const question = game.quizSnapshot.questions.find((item) => item.id === answer.questionId)
      const option = question?.options.find((item) => item.id === answer.optionId)
      return [participant?.name, question?.prompt, option?.text, answer.correct ? 'Sí' : 'No', answer.elapsedMs, answer.points, answer.answeredAt]
    }),
  ])
}

export function exportRanking(game: Game) {
  download(`ranking-${game.code}.csv`, [
    ['Posición', 'Participante', 'Puntos', 'Aciertos', 'Errores', 'Sin responder', 'Tiempo acumulado (ms)'],
    ...buildRanking(game).map((row, index) => [index + 1, row.participant.name, row.points, row.correct, row.incorrect, row.unanswered, row.elapsedMs]),
  ])
}
