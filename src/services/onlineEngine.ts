import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { randomId } from '../lib/id'
import type { AppDatabase, Game, Participant, Quiz } from '../types'
import { engine as localEngine } from './engine'

type Listener = (database: AppDatabase) => void
type AnswerResult = { correct: boolean; points: number }

const client = supabase!
const listeners = new Set<Listener>()
const channels = new Map<string, { channel: RealtimeChannel; refs: number }>()
const ticking = new Set<string>()
let database: AppDatabase = { ...localEngine.getSnapshot(), games: [] }

localEngine.subscribe((local) => {
  database = { ...database, quizzes: local.quizzes, contentRevision: local.contentRevision, version: Math.max(database.version, local.version) }
  notify()
})

function clone<T>(value: T): T { return structuredClone(value) }

function notify() {
  database = { ...database, version: Math.max(database.version + 1, Date.now()) }
  listeners.forEach((listener) => listener(clone(database)))
}

function sessionToken() {
  let token = localStorage.getItem('viva-session-id')
  if (!token) {
    token = randomId()
    localStorage.setItem('viva-session-id', token)
  }
  return token
}

function friendlyError(error: { message?: string; code?: string } | null, fallback: string) {
  const message = `${error?.message ?? ''} ${error?.code ?? ''}`
  if (message.includes('GAME_NOT_FOUND')) return new Error('No encontramos una partida con ese código.')
  if (message.includes('JOIN_CLOSED')) return new Error('La partida ya no acepta participantes nuevos.')
  if (message.includes('INVALID_NAME')) return new Error('Ingresá un nombre de al menos 2 caracteres.')
  if (message.includes('NAME_IN_USE')) return new Error('Ese nombre ya está en uso en esta partida.')
  if (message.includes('QUESTION_CLOSED')) return new Error('La pregunta no está recibiendo respuestas.')
  if (message.includes('TIME_EXPIRED')) return new Error('El tiempo para responder ya terminó.')
  if (message.includes('ALREADY_ANSWERED')) return new Error('La respuesta ya había sido registrada.')
  if (message.includes('INVALID_SESSION')) return new Error('Tu sesión ya no está activa.')
  return new Error(error?.message || fallback)
}

function rowToGame(row: Record<string, unknown>, existing?: Game): Game {
  return {
    id: String(row.id),
    code: String(row.code),
    quizId: String(row.quiz_id ?? (row.quiz_snapshot as Quiz)?.id ?? ''),
    quizSnapshot: clone(row.quiz_snapshot as Quiz),
    createdAt: String(row.created_at),
    startedAt: row.started_at ? String(row.started_at) : undefined,
    finishedAt: row.finished_at ? String(row.finished_at) : undefined,
    status: row.status as Game['status'],
    joinOpen: Boolean(row.join_open),
    currentQuestionIndex: Number(row.current_question_index ?? 0),
    questionStartedAt: row.question_started_at ? String(row.question_started_at) : undefined,
    questionEndsAt: row.question_ends_at ? String(row.question_ends_at) : undefined,
    pausedRemainingMs: row.paused_remaining_ms == null ? undefined : Number(row.paused_remaining_ms),
    autoAdvanceAt: row.auto_advance_at ? String(row.auto_advance_at) : undefined,
    participants: existing?.participants ?? [],
    answers: existing?.answers ?? [],
  }
}

function storeGame(game: Game) {
  const games = database.games.filter((item) => item.code !== game.code)
  database = { ...database, games: [clone(game), ...games] }
  notify()
}

async function fetchGame(code: string) {
  const { data, error } = await client.rpc('get_game_state', { p_code: code.toUpperCase(), p_session_token: sessionToken() })
  if (error) throw friendlyError(error, 'No se pudo actualizar la partida.')
  storeGame(data as Game)
  return data as Game
}

function gameOrThrow(code: string) {
  const game = database.games.find((item) => item.code === code.toUpperCase())
  if (!game) throw new Error('No encontramos una partida con ese código.')
  return game
}

async function broadcastRefresh(code: string) {
  const entry = channels.get(code)
  if (entry) await entry.channel.send({ type: 'broadcast', event: 'refresh', payload: {} })
}

async function updateGame(code: string, values: Record<string, unknown>) {
  const current = gameOrThrow(code)
  const { data, error } = await client.from('games').update(values).eq('code', code).select().single()
  if (error) throw friendlyError(error, 'No se pudo actualizar la partida.')
  storeGame(rowToGame(data as Record<string, unknown>, current))
  await broadcastRefresh(code)
}

export const onlineEngine = {
  isOnline: true,

  getSnapshot: () => clone(database),

  subscribe(listener: Listener) {
    listeners.add(listener)
    listener(clone(database))
    return () => { listeners.delete(listener) }
  },

  watchGame(code: string) {
    const normalized = code.toUpperCase()
    let entry = channels.get(normalized)
    if (!entry) {
      const channel = client.channel(`game:${normalized}`)
        .on('broadcast', { event: 'refresh' }, () => { void fetchGame(normalized).catch(() => undefined) })
        .subscribe()
      entry = { channel, refs: 0 }
      channels.set(normalized, entry)
    }
    entry.refs += 1
    void fetchGame(normalized).catch(() => undefined)
    const fallback = window.setInterval(() => { void fetchGame(normalized).catch(() => undefined) }, 5000)
    return () => {
      window.clearInterval(fallback)
      const active = channels.get(normalized)
      if (!active) return
      active.refs -= 1
      if (active.refs <= 0) {
        void client.removeChannel(active.channel)
        channels.delete(normalized)
      }
    }
  },

  saveQuiz: localEngine.saveQuiz,
  createQuiz: localEngine.createQuiz,
  duplicateQuiz: localEngine.duplicateQuiz,
  deleteQuiz: localEngine.deleteQuiz,

  async createGame(quizId: string) {
    const quiz = database.quizzes.find((item) => item.id === quizId)
    if (!quiz) throw new Error('No se encontró el cuestionario.')
    if (!quiz.questions.length) throw new Error('Agregá al menos una pregunta antes de crear una partida.')
    if (quiz.questions.some((question) => !question.options.some((option) => option.isCorrect))) throw new Error('Todas las preguntas necesitan una respuesta correcta.')
    const { data: auth } = await client.auth.getUser()
    if (!auth.user) throw new Error('Iniciá sesión como administradora.')

    for (let attempt = 0; attempt < 8; attempt += 1) {
      const code = Math.floor(100000 + Math.random() * 900000).toString()
      const { data, error } = await client.from('games').insert({
        owner_id: auth.user.id,
        quiz_id: null,
        code,
        quiz_snapshot: clone(quiz),
        status: 'lobby',
        join_open: true,
        current_question_index: 0,
      }).select().single()
      if (!error && data) {
        const game = rowToGame(data as Record<string, unknown>)
        storeGame(game)
        return game
      }
      if (error?.code !== '23505') throw friendlyError(error, 'No se pudo crear la partida.')
    }
    throw new Error('No se pudo generar un código libre. Intentá otra vez.')
  },

  async joinGame(code: string, name: string, token: string) {
    const { data, error } = await client.rpc('join_game', { p_code: code.toUpperCase(), p_name: name, p_session_token: token })
    if (error) throw friendlyError(error, 'No pudimos ingresar a la partida.')
    const joined: Participant = {
      id: String(data.participant_id),
      sessionId: token,
      name: String(data.name),
      joinedAt: new Date().toISOString(),
      active: true,
    }
    await fetchGame(code)
    await broadcastRefresh(code.toUpperCase())
    return joined
  },

  async removeParticipant(code: string, participantId: string) {
    const { error } = await client.from('participants').update({ active: false }).eq('id', participantId)
    if (error) throw friendlyError(error, 'No se pudo quitar al participante.')
    await fetchGame(code)
    await broadcastRefresh(code)
  },

  async setJoinOpen(code: string, value: boolean) { await updateGame(code, { join_open: value }) },

  async startGame(code: string) {
    const game = gameOrThrow(code)
    if (!game.participants.some((participant) => participant.active)) throw new Error('Necesitás al menos un participante para iniciar.')
    const now = Date.now()
    const first = game.quizSnapshot.questions[0]
    await updateGame(code, {
      status: 'question', join_open: false, started_at: new Date(now).toISOString(), current_question_index: 0,
      question_started_at: new Date(now).toISOString(),
      question_ends_at: game.quizSnapshot.mode === 'individual' ? null : new Date(now + first.seconds * 1000).toISOString(),
    })
  },

  async pauseGame(code: string) {
    const game = gameOrThrow(code)
    if (game.status !== 'question') return
    await updateGame(code, {
      status: 'paused',
      paused_remaining_ms: game.questionEndsAt ? Math.max(0, new Date(game.questionEndsAt).getTime() - Date.now()) : null,
    })
  },

  async resumeGame(code: string) {
    const game = gameOrThrow(code)
    if (game.status !== 'paused') return
    await updateGame(code, {
      status: 'question',
      question_ends_at: game.pausedRemainingMs == null ? game.questionEndsAt : new Date(Date.now() + game.pausedRemainingMs).toISOString(),
      paused_remaining_ms: null,
    })
  },

  async revealQuestion(code: string) {
    const game = gameOrThrow(code)
    if (!['question', 'paused'].includes(game.status)) return
    await updateGame(code, {
      status: 'revealed',
      auto_advance_at: game.quizSnapshot.mode === 'automatic' ? new Date(Date.now() + game.quizSnapshot.autoAdvanceSeconds * 1000).toISOString() : null,
    })
  },

  async nextQuestion(code: string) {
    const game = gameOrThrow(code)
    if (game.currentQuestionIndex >= game.quizSnapshot.questions.length - 1) {
      await updateGame(code, { status: 'finished', finished_at: new Date().toISOString(), auto_advance_at: null, join_open: false })
      return
    }
    const now = Date.now()
    const index = game.currentQuestionIndex + 1
    const question = game.quizSnapshot.questions[index]
    await updateGame(code, {
      current_question_index: index, status: 'question', auto_advance_at: null,
      question_started_at: new Date(now).toISOString(), question_ends_at: new Date(now + question.seconds * 1000).toISOString(),
    })
  },

  async finishGame(code: string) {
    await updateGame(code, { status: 'finished', finished_at: new Date().toISOString(), join_open: false })
  },

  async submitAnswer(code: string, _participantId: string, questionId: string, optionId: string): Promise<AnswerResult> {
    const { data, error } = await client.rpc('submit_answer', {
      p_code: code.toUpperCase(), p_session_token: sessionToken(), p_question_id: questionId, p_option_id: optionId,
    })
    if (error) throw friendlyError(error, 'No se pudo registrar la respuesta.')
    await fetchGame(code)
    await broadcastRefresh(code.toUpperCase())
    return { correct: Boolean(data.correct), points: Number(data.points) }
  },

  async tick(code: string) {
    if (ticking.has(code)) return
    const game = database.games.find((item) => item.code === code)
    if (!game || game.quizSnapshot.mode === 'individual') return
    const currentQuestion = game.quizSnapshot.questions[game.currentQuestionIndex]
    const active = game.participants.filter((participant) => participant.active)
    const everyoneAnswered = active.length > 0 && active.every((participant) => game.answers.some((answer) => answer.questionId === currentQuestion?.id && answer.participantId === participant.id))
    ticking.add(code)
    try {
      if (game.status === 'question' && ((game.questionEndsAt && Date.now() >= new Date(game.questionEndsAt).getTime()) || everyoneAnswered)) {
        await this.revealQuestion(code)
      } else if (game.status === 'revealed' && game.quizSnapshot.mode === 'automatic' && game.autoAdvanceAt && Date.now() >= new Date(game.autoAdvanceAt).getTime()) {
        await this.nextQuestion(code)
      }
    } finally {
      ticking.delete(code)
    }
  },

  resetDemo: localEngine.resetDemo,
}

