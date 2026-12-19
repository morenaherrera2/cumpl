import { hasOnlineBackend } from '../lib/supabase'
import { engine as localEngine, getParticipantQuestion } from './engine'
import { onlineEngine } from './onlineEngine'

const localRuntime = {
  ...localEngine,
  isOnline: false,
  watchGame: (_code: string) => () => undefined,
  createGame: async (quizId: string) => localEngine.createGame(quizId),
  joinGame: async (code: string, name: string, sessionId: string) => localEngine.joinGame(code, name, sessionId),
  removeParticipant: async (code: string, participantId: string) => { localEngine.removeParticipant(code, participantId) },
  setJoinOpen: async (code: string, value: boolean) => { localEngine.setJoinOpen(code, value) },
  startGame: async (code: string) => { localEngine.startGame(code) },
  pauseGame: async (code: string) => { localEngine.pauseGame(code) },
  resumeGame: async (code: string) => { localEngine.resumeGame(code) },
  revealQuestion: async (code: string) => { localEngine.revealQuestion(code) },
  nextQuestion: async (code: string) => { localEngine.nextQuestion(code) },
  finishGame: async (code: string) => { localEngine.finishGame(code) },
  submitAnswer: async (code: string, participantId: string, questionId: string, optionId: string) => localEngine.submitAnswer(code, participantId, questionId, optionId),
  tick: async (code: string) => { localEngine.tick(code) },
}

export const engine = hasOnlineBackend ? onlineEngine : localRuntime
export { getParticipantQuestion }

