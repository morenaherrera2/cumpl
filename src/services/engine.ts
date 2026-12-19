import { demoQuiz } from '../data/demoQuiz'
import { calculatePoints } from '../lib/scoring'
import { randomId } from '../lib/id'
import type { AppDatabase, Game, Participant, Quiz } from '../types'

const STORAGE_KEY = 'viva-trivia-db-v1'
const CHANNEL_KEY = 'viva-trivia-sync-v1'
const CONTENT_REVISION = 4
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_KEY) : null

type Listener = (database: AppDatabase) => void
const listeners = new Set<Listener>()

const newId = (prefix: string) => `${prefix}-${randomId()}`
const clone = <T,>(value: T): T => structuredClone(value)

function initialDatabase(): AppDatabase {
  return { version: 1, contentRevision: CONTENT_REVISION, quizzes: [clone(demoQuiz)], games: [] }
}

function readDatabase(): AppDatabase {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) return initialDatabase()
    const database = JSON.parse(stored) as AppDatabase
    const previousRevision = database.contentRevision ?? 1
    if (previousRevision < CONTENT_REVISION) {
      const existingIndex = database.quizzes.findIndex((quiz) => quiz.id === demoQuiz.id)
      const existing = existingIndex >= 0 ? database.quizzes[existingIndex] : undefined
      const refreshed = {
        ...clone(demoQuiz),
        ...(existing ? {
          name: existing.name,
          description: existing.description,
          coverUrl: existing.coverUrl,
          mode: existing.mode,
          scoring: existing.scoring,
          feedback: existing.feedback,
          autoAdvanceSeconds: existing.autoAdvanceSeconds,
          theme: clone(existing.theme),
        } : {}),
        questions: previousRevision < 3 ? clone(demoQuiz.questions) : clone(existing?.questions ?? demoQuiz.questions),
      }
      if (existingIndex >= 0) database.quizzes[existingIndex] = refreshed
      else database.quizzes.unshift(refreshed)
      database.quizzes = database.quizzes.map((quiz) => ({
        ...quiz,
        mode: 'automatic',
        autoAdvanceSeconds: 2,
        questions: quiz.questions.map((question) => ({ ...question, seconds: 15 })),
      }))
      database.contentRevision = CONTENT_REVISION
      localStorage.setItem(STORAGE_KEY, JSON.stringify(database))
    }
    return database
  } catch {
    return initialDatabase()
  }
}

function publish(database: AppDatabase, broadcast = true) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(database))
  listeners.forEach((listener) => listener(clone(database)))
  // El estado viaja en el mensaje para funcionar también en contextos de navegador
  // que aíslan localStorage, y no solo como una notificación para volver a leerlo.
  if (broadcast) channel?.postMessage({ type: 'database-updated', database: clone(database) })
}

function mutate(mutator: (database: AppDatabase) => void) {
  const database = readDatabase()
  mutator(database)
  database.version = Math.max(database.version + 1, Date.now() * 1000 + Math.floor(Math.random() * 1000))
  publish(database)
  return clone(database)
}

channel?.addEventListener('message', (event) => {
  const incoming = event.data?.database as AppDatabase | undefined
  if (!incoming) return
  const current = readDatabase()
  const merged = clone(incoming.version >= current.version ? incoming : current)
  const other = incoming.version >= current.version ? current : incoming
  // Participantes y respuestas son eventos acumulativos: nunca deben perderse
  // aunque dos pestañas escriban durante el mismo intervalo del temporizador.
  for (const game of merged.games) {
    const counterpart = other.games.find((item) => item.id === game.id)
    if (!counterpart) continue
    game.participants = [...game.participants, ...counterpart.participants.filter((item) => !game.participants.some((existing) => existing.id === item.id))]
    game.answers = [...game.answers, ...counterpart.answers.filter((item) => !game.answers.some((existing) => existing.id === item.id))]
  }
  publish(merged, false)
})
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) publish(readDatabase(), false)
  })
}

function getGameOrThrow(database: AppDatabase, code: string) {
  const game = database.games.find((item) => item.code === code.toUpperCase())
  if (!game) throw new Error('No encontramos una partida con ese código.')
  return game
}

function uniqueCode(database: AppDatabase) {
  let code = ''
  do code = Math.floor(100000 + Math.random() * 900000).toString()
  while (database.games.some((game) => game.code === code && game.status !== 'finished'))
  return code
}

function questionForParticipant(game: Game, participantId: string) {
  if (game.quizSnapshot.mode !== 'individual') return game.quizSnapshot.questions[game.currentQuestionIndex]
  const answeredIds = new Set(game.answers.filter((answer) => answer.participantId === participantId).map((answer) => answer.questionId))
  return game.quizSnapshot.questions.find((question) => !answeredIds.has(question.id))
}

export const engine = {
  getSnapshot: () => clone(readDatabase()),

  subscribe(listener: Listener) {
    listeners.add(listener)
    listener(clone(readDatabase()))
    return () => { listeners.delete(listener) }
  },

  saveQuiz(quiz: Quiz) {
    mutate((database) => {
      const saved = { ...clone(quiz), updatedAt: new Date().toISOString() }
      const index = database.quizzes.findIndex((item) => item.id === quiz.id)
      if (index >= 0) database.quizzes[index] = saved
      else database.quizzes.unshift(saved)
    })
  },

  createQuiz() {
    const now = new Date().toISOString()
    const quiz: Quiz = {
      id: newId('quiz'), name: 'Nuevo cuestionario', description: '', createdAt: now, updatedAt: now,
      mode: 'automatic', scoring: 'speed', feedback: 'after_question', autoAdvanceSeconds: 2,
      theme: { primary: '#f72585', secondary: '#7b2cbf', background: '#18091f' }, questions: [],
    }
    mutate((database) => database.quizzes.unshift(quiz))
    return clone(quiz)
  },

  duplicateQuiz(quizId: string) {
    let duplicate: Quiz | undefined
    mutate((database) => {
      const source = database.quizzes.find((quiz) => quiz.id === quizId)
      if (!source) return
      const now = new Date().toISOString()
      duplicate = { ...clone(source), id: newId('quiz'), name: `${source.name} (copia)`, createdAt: now, updatedAt: now }
      duplicate.questions = duplicate.questions.map((question) => ({ ...question, id: newId('question'), options: question.options.map((option) => ({ ...option, id: newId('option') })) }))
      database.quizzes.unshift(duplicate)
    })
    return duplicate
  },

  deleteQuiz(quizId: string) {
    mutate((database) => { database.quizzes = database.quizzes.filter((quiz) => quiz.id !== quizId) })
  },

  createGame(quizId: string) {
    let created: Game | undefined
    mutate((database) => {
      const quiz = database.quizzes.find((item) => item.id === quizId)
      if (!quiz) throw new Error('No se encontró el cuestionario.')
      if (!quiz.questions.length) throw new Error('Agregá al menos una pregunta antes de crear una partida.')
      if (quiz.questions.some((question) => !question.options.some((option) => option.isCorrect))) throw new Error('Todas las preguntas necesitan una respuesta correcta.')
      created = {
        id: newId('game'), code: uniqueCode(database), quizId, quizSnapshot: clone(quiz), createdAt: new Date().toISOString(),
        status: 'lobby', joinOpen: true, currentQuestionIndex: 0, participants: [], answers: [],
      }
      database.games.unshift(created)
    })
    return clone(created!)
  },

  joinGame(code: string, name: string, sessionId: string) {
    let joined: Participant | undefined
    mutate((database) => {
      const game = getGameOrThrow(database, code)
      const existing = game.participants.find((participant) => participant.sessionId === sessionId)
      if (existing) { existing.active = true; joined = existing; return }
      if (!game.joinOpen || game.status !== 'lobby') throw new Error('La partida ya no acepta participantes nuevos.')
      const cleanName = name.trim().slice(0, 30)
      if (cleanName.length < 2) throw new Error('Ingresá un nombre de al menos 2 caracteres.')
      if (game.participants.some((participant) => participant.active && participant.name.toLocaleLowerCase() === cleanName.toLocaleLowerCase())) {
        throw new Error('Ese nombre ya está en uso en esta partida.')
      }
      joined = { id: newId('participant'), sessionId, name: cleanName, joinedAt: new Date().toISOString(), active: true }
      game.participants.push(joined)
    })
    return clone(joined!)
  },

  removeParticipant(code: string, participantId: string) {
    mutate((database) => {
      const participant = getGameOrThrow(database, code).participants.find((item) => item.id === participantId)
      if (participant) participant.active = false
    })
  },

  setJoinOpen(code: string, value: boolean) {
    mutate((database) => { getGameOrThrow(database, code).joinOpen = value })
  },

  startGame(code: string) {
    mutate((database) => {
      const game = getGameOrThrow(database, code)
      if (!game.participants.some((participant) => participant.active)) throw new Error('Necesitás al menos un participante para iniciar.')
      const now = Date.now()
      game.status = 'question'; game.joinOpen = false; game.startedAt = new Date(now).toISOString(); game.currentQuestionIndex = 0
      game.questionStartedAt = new Date(now).toISOString()
      const first = game.quizSnapshot.questions[0]
      game.questionEndsAt = game.quizSnapshot.mode === 'individual' ? undefined : new Date(now + first.seconds * 1000).toISOString()
    })
  },

  pauseGame(code: string) {
    mutate((database) => {
      const game = getGameOrThrow(database, code)
      if (game.status !== 'question') return
      game.pausedRemainingMs = game.questionEndsAt ? Math.max(0, new Date(game.questionEndsAt).getTime() - Date.now()) : undefined
      game.status = 'paused'
    })
  },

  resumeGame(code: string) {
    mutate((database) => {
      const game = getGameOrThrow(database, code)
      if (game.status !== 'paused') return
      const now = Date.now(); game.status = 'question'
      if (game.pausedRemainingMs !== undefined) game.questionEndsAt = new Date(now + game.pausedRemainingMs).toISOString()
      game.pausedRemainingMs = undefined
    })
  },

  revealQuestion(code: string) {
    mutate((database) => {
      const game = getGameOrThrow(database, code)
      if (game.status !== 'question' && game.status !== 'paused') return
      game.status = 'revealed'
      game.autoAdvanceAt = game.quizSnapshot.mode === 'automatic' ? new Date(Date.now() + game.quizSnapshot.autoAdvanceSeconds * 1000).toISOString() : undefined
    })
  },

  nextQuestion(code: string) {
    mutate((database) => {
      const game = getGameOrThrow(database, code)
      if (game.currentQuestionIndex >= game.quizSnapshot.questions.length - 1) {
        game.status = 'finished'; game.finishedAt = new Date().toISOString(); game.autoAdvanceAt = undefined; return
      }
      const now = Date.now(); game.currentQuestionIndex += 1; game.status = 'question'; game.autoAdvanceAt = undefined
      game.questionStartedAt = new Date(now).toISOString()
      const question = game.quizSnapshot.questions[game.currentQuestionIndex]
      game.questionEndsAt = new Date(now + question.seconds * 1000).toISOString()
    })
  },

  finishGame(code: string) {
    mutate((database) => {
      const game = getGameOrThrow(database, code)
      game.status = 'finished'; game.finishedAt = new Date().toISOString(); game.joinOpen = false
    })
  },

  submitAnswer(code: string, participantId: string, questionId: string, optionId: string) {
    let result: { correct: boolean; points: number } | undefined
    mutate((database) => {
      const game = getGameOrThrow(database, code)
      if (game.status !== 'question') throw new Error('La pregunta no está recibiendo respuestas.')
      const participant = game.participants.find((item) => item.id === participantId && item.active)
      if (!participant) throw new Error('Tu sesión ya no está activa.')
      const expected = questionForParticipant(game, participantId)
      if (!expected || expected.id !== questionId) throw new Error('Esa pregunta no está activa para vos.')
      if (game.answers.some((answer) => answer.participantId === participantId && answer.questionId === questionId)) throw new Error('La respuesta ya había sido registrada.')
      if (game.quizSnapshot.mode !== 'individual' && game.questionEndsAt && Date.now() > new Date(game.questionEndsAt).getTime() + 500) throw new Error('El tiempo para responder ya terminó.')
      const option = expected.options.find((item) => item.id === optionId)
      if (!option) throw new Error('La opción seleccionada no existe.')
      const elapsedMs = Math.max(0, Date.now() - new Date(game.questionStartedAt ?? game.startedAt ?? game.createdAt).getTime())
      const points = calculatePoints(expected, game.quizSnapshot.scoring, option.isCorrect, elapsedMs)
      game.answers.push({ id: newId('answer'), participantId, questionId, optionId, answeredAt: new Date().toISOString(), elapsedMs, correct: option.isCorrect, points })
      result = { correct: option.isCorrect, points }
      if (game.quizSnapshot.mode === 'individual') {
        const active = game.participants.filter((item) => item.active)
        const everyoneFinished = active.every((item) => game.quizSnapshot.questions.every((question) => game.answers.some((answer) => answer.participantId === item.id && answer.questionId === question.id)))
        if (everyoneFinished) { game.status = 'finished'; game.finishedAt = new Date().toISOString() }
      }
    })
    return result!
  },

  tick(code: string) {
    const database = readDatabase()
    const game = database.games.find((item) => item.code === code)
    if (!game || game.quizSnapshot.mode === 'individual') return
    const currentQuestion = game.quizSnapshot.questions[game.currentQuestionIndex]
    const active = game.participants.filter((participant) => participant.active)
    const everyoneAnswered = active.length > 0 && active.every((participant) => game.answers.some((answer) => answer.questionId === currentQuestion?.id && answer.participantId === participant.id))
    if (game.status === 'question' && ((game.questionEndsAt && Date.now() >= new Date(game.questionEndsAt).getTime()) || everyoneAnswered)) {
      this.revealQuestion(code)
    } else if (game.status === 'revealed' && game.quizSnapshot.mode === 'automatic' && game.autoAdvanceAt && Date.now() >= new Date(game.autoAdvanceAt).getTime()) {
      this.nextQuestion(code)
    }
  },

  resetDemo() { publish(initialDatabase()) },
}

export function getParticipantQuestion(game: Game, participantId: string) {
  return questionForParticipant(game, participantId)
}
