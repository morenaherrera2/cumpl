import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import QRCode from 'qrcode'
import confetti from 'canvas-confetti'
import { BarChart3, Check, ChevronDown, ChevronUp, CirclePause, CirclePlay, Copy, Download, ExternalLink, Eye, Gamepad2, LogOut, MonitorUp, Pencil, Plus, QrCode, Radio, RotateCcw, Save, Settings, Trash2, Trophy, Users, Wifi } from 'lucide-react'
import { engine, getParticipantQuestion } from './services/runtimeEngine'
import { exportAnswers, exportParticipants, exportRanking } from './services/export'
import { buildRanking, getQuestionDistribution } from './lib/scoring'
import { hasOnlineBackend, supabase } from './lib/supabase'
import { randomId } from './lib/id'
import type { AppDatabase, Game, Question, Quiz } from './types'

function useDatabase() {
  const [database, setDatabase] = useState<AppDatabase>(() => engine.getSnapshot())
  useEffect(() => {
    const unsubscribe = engine.subscribe(setDatabase)
    return () => { unsubscribe() }
  }, [])
  return database
}

function useClock(interval = 250) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), interval); return () => window.clearInterval(id) }, [interval])
  return now
}

function Shell({ children, compact = false }: { children: React.ReactNode; compact?: boolean }) {
  return <div className={compact ? 'app-shell compact' : 'app-shell'}>{children}</div>
}

function Brand() {
  return <Link className="brand" to="/"><span className="brand-mark"><Gamepad2 /></span><span>Viva Trivia</span></Link>
}

function Header({ admin = false }: { admin?: boolean }) {
  const adminName = admin ? localStorage.getItem('viva-admin-name') : null
  return <header className="topbar"><Brand /><nav>{admin ? <><span className="admin-name">{adminName}</span><Link className="header-link" to="/">Inicio</Link></> : <Link to="/admin"><Settings size={18} /> Administrar</Link>}</nav></header>
}

function AdminGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false)
  const [checking, setChecking] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [name, setName] = useState(() => localStorage.getItem('viva-admin-name') ?? '')
  const [error, setError] = useState('')

  useEffect(() => {
    const auth = supabase?.auth
    if (!auth) { setReady((localStorage.getItem('viva-admin-name')?.trim().length ?? 0) >= 2); setChecking(false); return }
    let active = true
    const restore = async () => {
      try {
        const { data, error: sessionError } = await auth.getSession()
        if (sessionError) throw sessionError
        if (data.session) {
          const savedName = localStorage.getItem('viva-admin-name') || data.session.user.user_metadata?.display_name
          if (typeof savedName === 'string' && savedName.trim().length >= 2) {
            localStorage.setItem('viva-admin-name', savedName.trim())
            if (active) { setName(savedName.trim()); setReady(true) }
          }
        }
      } catch {
        if (active) setError('No pudimos recuperar tu sesión. Intentá de nuevo.')
      } finally {
        if (active) setChecking(false)
      }
    }
    void restore()
    return () => { active = false }
  }, [])

  async function enter(event: React.FormEvent) {
    event.preventDefault()
    const cleanName = name.trim()
    if (cleanName.length < 2 || cleanName.length > 30) return
    setSubmitting(true)
    setError('')
    try {
      if (hasOnlineBackend && supabase) {
        const { data, error: sessionError } = await supabase.auth.getSession()
        if (sessionError) throw sessionError
        const result = data.session
          ? await supabase.auth.updateUser({ data: { display_name: cleanName } })
          : await supabase.auth.signInAnonymously({ options: { data: { display_name: cleanName } } })
        if (result.error) throw result.error
      }
      localStorage.setItem('viva-admin-name', cleanName)
      setReady(true)
    } catch (caught) {
      const code = typeof caught === 'object' && caught !== null && 'code' in caught ? String(caught.code) : ''
      setError(code === 'anonymous_provider_disabled'
        ? 'La sesión sin contraseña todavía no está habilitada en Supabase.'
        : 'No pudimos iniciar tu sesión. Intentá de nuevo.')
    } finally {
      setSubmitting(false)
    }
  }

  if (checking) return <Shell><Header /><main className="center-page"><div className="auth-card"><h1>Conectando…</h1></div></main></Shell>
  if (!ready) return <Shell><Header /><main className="center-page"><form className="auth-card" onSubmit={enter}><span className="auth-icon"><Settings /></span><h1>Tu sesión de administrador</h1><p>Elegí el nombre con el que vas a organizar la trivia.</p>{error && <div className="alert error">{error}</div>}<Field label="Tu nombre"><input maxLength={30} value={name} onChange={(event) => setName(event.target.value)} placeholder="¿Cómo te llamamos?" autoFocus /></Field><button className="button primary full" disabled={submitting || name.trim().length < 2}>{submitting ? 'Ingresando…' : 'Entrar al panel'}</button><small>Tu sesión queda guardada en este navegador.</small></form></main></Shell>
  return <>{children}</>
}

function HomePage() {
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  return <Shell>
    <Header />
    <main className="hero">
      <section className="hero-copy">
        <span className="eyebrow"><Radio size={16} /> Trivia en vivo</span>
        <h1>Jugá, sorprendé y celebrá <span>cada respuesta.</span></h1>
        <p>Una experiencia multijugador pensada para cumpleaños, reuniones y equipos. Entrá con el código y empezá a jugar.</p>
        <form className="join-card" onSubmit={(event) => { event.preventDefault(); if (code.length === 6) navigate(`/join/${code}`) }}>
          <label htmlFor="game-code">Código de partida</label>
          <div className="join-row"><input id="game-code" inputMode="numeric" maxLength={6} placeholder="000000" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))} /><button className="button primary" disabled={code.length !== 6}>Entrar</button></div>
          <small>No necesitás descargar nada ni crear una cuenta.</small>
        </form>
      </section>
      <section className="hero-visual" aria-label="Vista previa de una trivia">
        <div className="orb orb-one" /><div className="orb orb-two" />
        <div className="preview-card">
          <div className="preview-top"><span>Pregunta 3 de 8</span><strong>12</strong></div>
          <h2>¿Qué canción no puede faltar en una fiesta?</h2>
          <div className="preview-grid"><span>Una que sepamos todos</span><span>La favorita del cumpleañero</span><span>Un clásico inesperado</span><span>¡Todas las anteriores!</span></div>
          <div className="preview-footer"><Users size={20} /> 22 respuestas</div>
        </div>
      </section>
    </main>
  </Shell>
}

function AdminPage() {
  const database = useDatabase()
  const navigate = useNavigate()
  const [selectedId, setSelectedId] = useState<string | undefined>(database.quizzes[0]?.id)
  const [notice, setNotice] = useState('')
  const selected = database.quizzes.find((quiz) => quiz.id === selectedId)

  async function createGame(quizId: string) {
    try { const game = await engine.createGame(quizId); navigate(`/admin/game/${game.code}`) }
    catch (error) { setNotice(error instanceof Error ? error.message : 'No se pudo crear la partida.') }
  }

  return <Shell compact>
    <Header admin />
    <main className="admin-layout">
      <aside className="sidebar">
        <div><span className="eyebrow">Panel de control</span><h1>Cuestionarios</h1></div>
        <button className="button primary full" onClick={() => { const quiz = engine.createQuiz(); setSelectedId(quiz.id) }}><Plus size={18} /> Nuevo cuestionario</button>
        <div className="quiz-list">
          {database.quizzes.map((quiz) => <button key={quiz.id} className={`quiz-list-item ${quiz.id === selectedId ? 'active' : ''}`} onClick={() => setSelectedId(quiz.id)}>
            <span className="quiz-thumb" style={{ background: `linear-gradient(145deg, ${quiz.theme.primary}, ${quiz.theme.secondary})` }}>{quiz.name.slice(0, 1).toUpperCase()}</span>
            <span><strong>{quiz.name}</strong><small>{quiz.questions.length} preguntas</small></span>
          </button>)}
        </div>
        <div className="sidebar-note"><Wifi size={18} /><span><strong>{engine.isOnline ? 'Modo online activo' : 'Modo local activo'}</strong><small>{engine.isOnline ? 'Sincroniza celulares en tiempo real.' : 'Sincroniza pestañas de este navegador.'}</small></span></div>
      </aside>
      <section className="admin-main">
        {notice && <div className="alert error">{notice}<button onClick={() => setNotice('')}>×</button></div>}
        {selected ? <QuizEditor key={selected.id} quiz={selected} onLaunch={() => createGame(selected.id)} onDuplicate={() => { const item = engine.duplicateQuiz(selected.id); if (item) setSelectedId(item.id) }} onDelete={() => { if (confirm('¿Eliminar este cuestionario? Las partidas anteriores conservarán su copia.')) { engine.deleteQuiz(selected.id); setSelectedId(database.quizzes.find((item) => item.id !== selected.id)?.id) } }} /> : <EmptyState />}
      </section>
    </main>
  </Shell>
}

function EmptyState() {
  return <div className="empty"><Gamepad2 size={48} /><h2>Creá tu primer cuestionario</h2><p>Podés configurar preguntas, estilo, modalidad y puntaje.</p></div>
}

function QuizEditor({ quiz, onLaunch, onDuplicate, onDelete }: { quiz: Quiz; onLaunch: () => void; onDuplicate: () => void; onDelete: () => void }) {
  const [draft, setDraft] = useState<Quiz>(() => structuredClone(quiz))
  const [saved, setSaved] = useState(true)
  const [tab, setTab] = useState<'questions' | 'settings' | 'theme'>('questions')

  useEffect(() => {
    if (saved) return
    const id = window.setTimeout(() => { engine.saveQuiz(draft); setSaved(true) }, 500)
    return () => window.clearTimeout(id)
  }, [draft, saved])

  const update = (change: Partial<Quiz>) => { setDraft((current) => ({ ...current, ...change })); setSaved(false) }
  const updateQuestion = (index: number, question: Question) => { const questions = [...draft.questions]; questions[index] = question; update({ questions }) }
  const addQuestion = () => update({ questions: [...draft.questions, newQuestion()] })
  const removeQuestion = (index: number) => update({ questions: draft.questions.filter((_, itemIndex) => itemIndex !== index) })
  const moveQuestion = (index: number, direction: -1 | 1) => { const target = index + direction; if (target < 0 || target >= draft.questions.length) return; const questions = [...draft.questions]; [questions[index], questions[target]] = [questions[target], questions[index]]; update({ questions }) }

  return <>
    <div className="editor-head">
      <div><div className="save-state"><span className={saved ? 'dot saved' : 'dot'} />{saved ? 'Cambios guardados' : 'Guardando…'}</div><input className="title-input" value={draft.name} onChange={(event) => update({ name: event.target.value })} aria-label="Nombre del cuestionario" /></div>
      <div className="actions"><button className="button ghost" onClick={onDuplicate}><Copy size={17} /> Duplicar</button><button className="button danger-icon" onClick={onDelete} title="Eliminar"><Trash2 size={18} /></button><button className="button primary" onClick={onLaunch}><CirclePlay size={18} /> Crear partida</button></div>
    </div>
    <div className="tabs"><button className={tab === 'questions' ? 'active' : ''} onClick={() => setTab('questions')}>Preguntas <span>{draft.questions.length}</span></button><button className={tab === 'settings' ? 'active' : ''} onClick={() => setTab('settings')}>Configuración</button><button className={tab === 'theme' ? 'active' : ''} onClick={() => setTab('theme')}>Apariencia</button></div>
    {tab === 'questions' && <div className="question-stack">
      {draft.questions.map((question, index) => <QuestionEditor key={question.id} question={question} index={index} total={draft.questions.length} onChange={(value) => updateQuestion(index, value)} onDelete={() => removeQuestion(index)} onMove={(direction) => moveQuestion(index, direction)} />)}
      <button className="add-question" onClick={addQuestion}><Plus /> Agregar pregunta</button>
    </div>}
    {tab === 'settings' && <div className="settings-card form-grid">
      <Field label="Descripción"><textarea value={draft.description} onChange={(event) => update({ description: event.target.value })} placeholder="Contá de qué se trata esta trivia" /></Field>
      <Field label="Modalidad"><select value={draft.mode} onChange={(event) => update({ mode: event.target.value as Quiz['mode'] })}><option value="manual">Sincronizado manual</option><option value="automatic">Sincronizado automático</option><option value="individual">Ritmo individual</option></select></Field>
      <Field label="Sistema de puntuación"><select value={draft.scoring} onChange={(event) => update({ scoring: event.target.value as Quiz['scoring'] })}><option value="correct">Solo aciertos</option><option value="speed">Aciertos + velocidad</option><option value="custom">Puntaje personalizado</option></select></Field>
      <Field label="Devolución"><select value={draft.feedback} onChange={(event) => update({ feedback: event.target.value as Quiz['feedback'] })}><option value="after_question">Al cerrar la pregunta</option><option value="immediate">Inmediatamente</option></select></Field>
      {draft.mode === 'automatic' && <Field label="Segundos entre preguntas"><input type="number" min={2} max={30} value={draft.autoAdvanceSeconds} onChange={(event) => update({ autoAdvanceSeconds: Number(event.target.value) })} /></Field>}
    </div>}
    {tab === 'theme' && <div className="settings-card form-grid theme-editor">
      <Field label="Imagen de portada (URL)"><input value={draft.coverUrl ?? ''} onChange={(event) => update({ coverUrl: event.target.value })} placeholder="https://…" /></Field>
      <Field label="Logo (URL)"><input value={draft.theme.logoUrl ?? ''} onChange={(event) => update({ theme: { ...draft.theme, logoUrl: event.target.value } })} placeholder="https://…" /></Field>
      {(['primary', 'secondary', 'background'] as const).map((color) => <Field key={color} label={{ primary: 'Color principal', secondary: 'Color secundario', background: 'Color de fondo' }[color]}><div className="color-field"><input type="color" value={draft.theme[color]} onChange={(event) => update({ theme: { ...draft.theme, [color]: event.target.value } })} /><input value={draft.theme[color]} onChange={(event) => update({ theme: { ...draft.theme, [color]: event.target.value } })} /></div></Field>)}
    </div>}
  </>
}

function newQuestion(): Question {
  const id = randomId()
  return { id: `question-${id}`, prompt: 'Nueva pregunta', type: 'multiple', seconds: 15, points: 1000, options: [0, 1, 2, 3].map((index) => ({ id: `option-${randomId()}`, text: `Opción ${index + 1}`, isCorrect: index === 0 })) }
}

function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="field"><span>{label}</span>{children}</label> }

function QuestionEditor({ question, index, total, onChange, onDelete, onMove }: { question: Question; index: number; total: number; onChange: (question: Question) => void; onDelete: () => void; onMove: (direction: -1 | 1) => void }) {
  const [open, setOpen] = useState(index === 0)
  function updateOption(optionIndex: number, change: Partial<Question['options'][number]>) { const options = question.options.map((option, current) => ({ ...option, ...(current === optionIndex ? change : {}), ...(change.isCorrect && current !== optionIndex ? { isCorrect: false } : {}) })); onChange({ ...question, options }) }
  function changeType(type: Question['type']) { const options = type === 'boolean' ? [{ id: `option-${randomId()}`, text: 'Verdadero', isCorrect: true }, { id: `option-${randomId()}`, text: 'Falso', isCorrect: false }] : question.options.length >= 3 ? question.options : [...question.options, ...Array.from({ length: 4 - question.options.length }, (_, item) => ({ id: `option-${randomId()}`, text: `Opción ${question.options.length + item + 1}`, isCorrect: false }))]; onChange({ ...question, type, options }) }
  return <article className={`question-card ${open ? 'open' : ''}`}>
    <div className="question-summary" onClick={() => setOpen(!open)}><span className="question-number">{index + 1}</span><div><strong>{question.prompt || 'Pregunta sin título'}</strong><small>{question.type === 'boolean' ? 'Verdadero o falso' : 'Opción múltiple'} · {question.seconds} s · {question.points} pts</small></div><button className="icon-button" aria-label={open ? 'Cerrar' : 'Editar'}>{open ? <ChevronUp /> : <Pencil />}</button></div>
    {open && <div className="question-body">
      <div className="question-toolbar"><select value={question.type} onChange={(event) => changeType(event.target.value as Question['type'])}><option value="multiple">Opción múltiple</option><option value="boolean">Verdadero / falso</option></select><div className="spacer" /><button disabled={index === 0} onClick={() => onMove(-1)} title="Subir"><ChevronUp /></button><button disabled={index === total - 1} onClick={() => onMove(1)} title="Bajar"><ChevronDown /></button><button className="danger-icon" onClick={onDelete} title="Eliminar"><Trash2 /></button></div>
      <Field label="Enunciado"><textarea value={question.prompt} onChange={(event) => onChange({ ...question, prompt: event.target.value })} /></Field>
      <Field label="Imagen opcional (URL)"><input value={question.imageUrl ?? ''} onChange={(event) => onChange({ ...question, imageUrl: event.target.value })} placeholder="https://…" /></Field>
      <Field label="Imagen o meme al revelar (URL)"><input value={question.resultImageUrl ?? ''} onChange={(event) => onChange({ ...question, resultImageUrl: event.target.value })} placeholder="/assets/results/imagen.png" /></Field>
      <div className="option-grid">{question.options.map((option, optionIndex) => <div className={`option-edit ${option.isCorrect ? 'correct' : ''}`} key={option.id}><button className="correct-toggle" onClick={() => updateOption(optionIndex, { isCorrect: true })} title="Marcar como correcta">{option.isCorrect ? <Check /> : <span />}</button><input value={option.text} onChange={(event) => updateOption(optionIndex, { text: event.target.value })} />{question.type === 'multiple' && question.options.length > 2 && <button className="mini-delete" onClick={() => onChange({ ...question, options: question.options.filter((_, item) => item !== optionIndex) })}>×</button>}</div>)}</div>
      {question.type === 'multiple' && question.options.length < 6 && <button className="text-button" onClick={() => onChange({ ...question, options: [...question.options, { id: `option-${randomId()}`, text: `Opción ${question.options.length + 1}`, isCorrect: false }] })}><Plus size={16} /> Agregar opción</button>}
      <div className="inline-fields"><Field label="Tiempo (segundos)"><input type="number" min={5} max={180} value={question.seconds} onChange={(event) => onChange({ ...question, seconds: Number(event.target.value) })} /></Field><Field label="Puntos"><input type="number" min={0} max={10000} step={100} value={question.points} onChange={(event) => onChange({ ...question, points: Number(event.target.value) })} /></Field></div>
      <Field label="Explicación opcional"><textarea value={question.explanation ?? ''} onChange={(event) => onChange({ ...question, explanation: event.target.value })} placeholder="Se muestra después de responder" /></Field>
    </div>}
  </article>
}

function AdminGamePage() {
  const { code = '' } = useParams()
  const database = useDatabase()
  const game = database.games.find((item) => item.code === code)
  useGameSync(code, true)
  if (!game) return <Navigate to="/admin" replace />
  return <Shell compact><Header admin /><LiveControl game={game} /></Shell>
}

function useGameSync(code: string, host = false) {
  useEffect(() => engine.watchGame(code), [code])
  useEffect(() => {
    if (!host) return
    const id = window.setInterval(() => { void engine.tick(code) }, 500)
    return () => window.clearInterval(id)
  }, [code, host])
}

function LiveControl({ game }: { game: Game }) {
  const [qr, setQr] = useState('')
  const [error, setError] = useState('')
  const joinUrl = `${window.location.origin}/join/${game.code}`
  const question = game.quizSnapshot.questions[game.currentQuestionIndex]
  const answers = question ? game.answers.filter((answer) => answer.questionId === question.id) : []
  const ranking = buildRanking(game)
  useEffect(() => { QRCode.toDataURL(joinUrl, { width: 320, margin: 1, color: { dark: '#18091f', light: '#ffffff' } }).then(setQr) }, [joinUrl])
  const act = async (action: () => Promise<void>) => { try { setError(''); await action() } catch (caught) { setError(caught instanceof Error ? caught.message : 'No se pudo completar la acción.') } }
  return <main className="live-control">
    <div className="live-head"><div><Link className="back-link" to="/admin">‹ Volver a cuestionarios</Link><span className="eyebrow"><span className="live-dot" /> Control en vivo</span><h1>{game.quizSnapshot.name}</h1></div><div className="actions"><Link className="button ghost" target="_blank" to={`/present/${game.code}`}><MonitorUp size={18} /> Pantalla</Link>{game.status === 'lobby' && <button className="button primary" onClick={() => { void act(() => engine.startGame(game.code)) }}><CirclePlay size={18} /> Iniciar partida</button>}{game.status === 'question' && <button className="button ghost" onClick={() => { void act(() => engine.pauseGame(game.code)) }}><CirclePause size={18} /> Pausar</button>}{game.status === 'paused' && <button className="button primary" onClick={() => { void act(() => engine.resumeGame(game.code)) }}><CirclePlay size={18} /> Reanudar</button>}{game.status === 'revealed' && game.quizSnapshot.mode !== 'automatic' && <button className="button primary" onClick={() => { void act(() => engine.nextQuestion(game.code)) }}>{game.currentQuestionIndex === game.quizSnapshot.questions.length - 1 ? 'Ver podio' : 'Siguiente pregunta'}</button>}{!['lobby', 'finished'].includes(game.status) && <button className="button danger-icon" onClick={() => { void act(() => engine.finishGame(game.code)) }} title="Finalizar"><LogOut size={18} /></button>}</div></div>
    {error && <div className="alert error">{error}</div>}
    {game.status === 'lobby' && <div className="lobby-admin-grid">
      <section className="panel access-panel"><div className="panel-head"><h2>Acceso a la partida</h2><button className="text-button" onClick={() => navigator.clipboard.writeText(joinUrl)}><Copy size={16} /> Copiar enlace</button></div>{qr && <img className="qr" src={qr} alt={`QR para unirse a ${game.code}`} />}<div className="game-code"><small>Código</small><strong>{game.code}</strong></div><div className="access-status"><span>Ingreso {game.joinOpen ? 'abierto' : 'cerrado'}</span><button className="switch" aria-pressed={game.joinOpen} onClick={() => { void act(() => engine.setJoinOpen(game.code, !game.joinOpen)) }}><span /></button></div></section>
      <section className="panel participant-panel"><div className="panel-head"><h2>Participantes</h2><span className="count-pill"><Users size={16} /> {game.participants.filter((item) => item.active).length}</span></div><div className="participant-list">{game.participants.filter((item) => item.active).map((participant) => <div key={participant.id}><span className="avatar">{participant.name.slice(0, 1).toUpperCase()}</span><strong>{participant.name}</strong><button onClick={() => { void act(() => engine.removeParticipant(game.code, participant.id)) }} title="Eliminar participante">×</button></div>)}{!game.participants.some((item) => item.active) && <div className="empty-small"><Users /><p>Los nombres aparecerán acá cuando ingresen.</p></div>}</div></section>
    </div>}
    {['question', 'paused', 'revealed'].includes(game.status) && question && <div className="game-dashboard">
      <section className="panel question-live"><div className="progress-meta"><span>Pregunta {game.currentQuestionIndex + 1} de {game.quizSnapshot.questions.length}</span><span>{answers.length} / {game.participants.filter((item) => item.active).length} respuestas</span></div><div className="thin-progress"><span style={{ width: `${((game.currentQuestionIndex + 1) / game.quizSnapshot.questions.length) * 100}%` }} /></div><h2>{question.prompt}</h2><Countdown game={game} /><div className="distribution">{getQuestionDistribution(game, question.id).map(({ option, count }) => <div key={option.id} className={game.status === 'revealed' && option.isCorrect ? 'correct' : ''}><span>{option.text}</span><div><i style={{ width: `${answers.length ? (count / answers.length) * 100 : 0}%` }} /></div><strong>{count}</strong></div>)}</div>{game.status !== 'revealed' && game.quizSnapshot.mode !== 'individual' && <button className="button primary" onClick={() => { void act(() => engine.revealQuestion(game.code)) }}>Cerrar y mostrar resultados</button>}</section>
      <section className="panel ranking-panel"><div className="panel-head"><h2>Ranking en vivo</h2><Trophy /></div><RankingList game={game} limit={8} /></section>
    </div>}
    {game.status === 'finished' && <div className="finished-admin"><Podium game={game} /><section className="panel export-panel"><h2>Exportar resultados</h2><p>Descargá archivos compatibles con Excel y Google Sheets.</p><div className="actions wrap"><button className="button ghost" onClick={() => exportParticipants(game)}><Download size={17} /> Participantes</button><button className="button ghost" onClick={() => exportAnswers(game)}><Download size={17} /> Respuestas</button><button className="button primary" onClick={() => exportRanking(game)}><Download size={17} /> Ranking</button></div></section></div>}
  </main>
}

function Countdown({ game }: { game: Game }) {
  const now = useClock()
  const question = game.quizSnapshot.questions[game.currentQuestionIndex]
  if (game.quizSnapshot.mode === 'individual') return <span className="timer neutral">A ritmo propio</span>
  const remaining = game.status === 'paused' ? game.pausedRemainingMs ?? 0 : Math.max(0, new Date(game.questionEndsAt ?? now).getTime() - now)
  const seconds = Math.ceil(remaining / 1000)
  return <div className={`timer ${seconds <= 5 ? 'urgent' : ''}`}><strong>{seconds}</strong><span>segundos</span><svg viewBox="0 0 42 42"><circle cx="21" cy="21" r="18" /><circle className="fill" cx="21" cy="21" r="18" pathLength="100" style={{ strokeDashoffset: 100 - Math.min(100, (remaining / (question.seconds * 1000)) * 100) }} /></svg></div>
}

function JoinPage() {
  const { code: routeCode = '' } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [code, setCode] = useState(routeCode || params.get('code') || '')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const sessionId = useMemo(() => { const existing = localStorage.getItem('viva-session-id'); if (existing) return existing; const created = randomId(); localStorage.setItem('viva-session-id', created); return created }, [])
  async function join(event: React.FormEvent) { event.preventDefault(); setSubmitting(true); setError(''); try { const participant = await engine.joinGame(code, name, sessionId); localStorage.setItem(`viva-player-${code}`, participant.id); navigate(`/play/${code}/${participant.id}`) } catch (caught) { setError(caught instanceof Error ? caught.message : 'No pudimos ingresar a la partida.') } finally { setSubmitting(false) } }
  return <Shell><Header /><main className="center-page"><form className="auth-card" onSubmit={join}><span className="auth-icon"><QrCode /></span><h1>Sumate a la trivia</h1><p>Elegí el nombre con el que vas a aparecer en el ranking.</p>{error && <div className="alert error">{error}</div>}<Field label="Código de partida"><input inputMode="numeric" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))} placeholder="000000" /></Field><Field label="Tu nombre o apodo"><input maxLength={30} value={name} onChange={(event) => setName(event.target.value)} placeholder="¿Cómo te llamamos?" autoFocus /></Field><button className="button primary full" disabled={submitting || code.length !== 6 || name.trim().length < 2}>{submitting ? 'Ingresando…' : 'Entrar a jugar'}</button><small>Al entrar aceptás usar tu apodo en el ranking de esta partida.</small></form></main></Shell>
}

function PlayerPage() {
  const { code = '', participantId = '' } = useParams()
  const database = useDatabase()
  useGameSync(code)
  const game = database.games.find((item) => item.code === code)
  const participant = game?.participants.find((item) => item.id === participantId)
  if (!game || !participant) return <Shell><Header /><main className="center-page"><div className="auth-card"><h1>Sesión no encontrada</h1><p>Volvé a ingresar con el código de la partida.</p><Link className="button primary" to={`/join/${code}`}>Volver a entrar</Link></div></main></Shell>
  return <PlayerView game={game} participantId={participantId} name={participant.name} />
}

function PlayerView({ game, participantId, name }: { game: Game; participantId: string; name: string }) {
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [individualFeedback, setIndividualFeedback] = useState<{ questionId: string; correct: boolean; points: number } | null>(null)
  const question = getParticipantQuestion(game, participantId)
  const currentGlobal = game.quizSnapshot.questions[game.currentQuestionIndex]
  const feedbackQuestion = individualFeedback ? game.quizSnapshot.questions.find((item) => item.id === individualFeedback.questionId) : undefined
  const visibleQuestion = game.quizSnapshot.mode === 'individual' ? feedbackQuestion ?? question : currentGlobal
  const answer = visibleQuestion ? game.answers.find((item) => item.participantId === participantId && item.questionId === visibleQuestion.id) : undefined
  const lastAnswer = [...game.answers].reverse().find((item) => item.participantId === participantId)
  const ranking = buildRanking(game)
  const ownRank = ranking.findIndex((row) => row.participant.id === participantId) + 1
  const correctAnswer = visibleQuestion?.options.find((option) => option.isCorrect)?.text
  async function submit(optionId: string) { if (!visibleQuestion || submitting || answer) return; setSubmitting(true); setError(''); try { const result = await engine.submitAnswer(game.code, participantId, visibleQuestion.id, optionId); if (game.quizSnapshot.mode === 'individual') setIndividualFeedback({ questionId: visibleQuestion.id, ...result }) } catch (caught) { setError(caught instanceof Error ? caught.message : 'No se pudo registrar. Intentá otra vez.') } finally { setSubmitting(false) } }
  if (game.status === 'lobby') return <PlayerShell name={name}><div className="waiting"><div className="pulse-rings"><span /><span /><Gamepad2 /></div><h1>¡Ya estás dentro!</h1><p>Esperamos a que el anfitrión inicie la partida.</p><div className="player-chip"><span>{name.slice(0, 1).toUpperCase()}</span>{name}</div></div></PlayerShell>
  if (game.status === 'finished') return <PlayerShell name={name}><div className="player-finish"><Trophy /><span className="eyebrow">Resultado final</span><h1>¡Gran partida, {name}!</h1><strong className="final-position">#{ownRank}</strong><p>{ranking.find((row) => row.participant.id === participantId)?.points ?? 0} puntos</p><div className="mini-ranking"><RankingList game={game} limit={5} highlight={participantId} /></div></div></PlayerShell>
  if (!visibleQuestion && game.quizSnapshot.mode === 'individual') return <PlayerShell name={name}><div className="waiting"><Check className="success-icon" /><h1>¡Terminaste!</h1><p>Esperá a que el resto complete la trivia.</p><strong className="large-score">{ranking.find((row) => row.participant.id === participantId)?.points ?? 0} pts</strong></div></PlayerShell>
  const showFeedback = answer && (game.quizSnapshot.mode === 'individual' || game.quizSnapshot.feedback === 'immediate' || game.status === 'revealed')
  return <PlayerShell name={name}><div className="player-question">
    <div className="player-meta"><span>{game.quizSnapshot.mode === 'individual' ? `${game.answers.filter((item) => item.participantId === participantId).length + 1} / ${game.quizSnapshot.questions.length}` : `${game.currentQuestionIndex + 1} / ${game.quizSnapshot.questions.length}`}</span>{game.quizSnapshot.mode !== 'individual' && <Countdown game={game} />}</div>
    <h1>{visibleQuestion?.prompt}</h1>{visibleQuestion?.imageUrl && <img className="question-image" src={visibleQuestion.imageUrl} alt="" />}
    {error && <div className="alert error">{error}</div>}
    {game.status === 'paused' ? <div className="paused-card"><CirclePause /><h2>Partida en pausa</h2><p>El anfitrión la reanudará enseguida.</p></div> : <div className="answer-grid">{visibleQuestion?.options.map((option, index) => { const selected = answer?.optionId === option.id; const feedbackClass = showFeedback ? option.isCorrect ? 'feedback-correct' : selected ? 'feedback-wrong' : '' : ''; return <button key={option.id} disabled={Boolean(answer) || submitting || game.status === 'revealed'} className={`${selected ? 'selected' : ''} ${feedbackClass}`} onClick={() => submit(option.id)}><span>{String.fromCharCode(65 + index)}</span>{option.text}{showFeedback && option.isCorrect && <Check />}</button> })}</div>}
    {answer && !showFeedback && <div className="receipt"><Check /><div><strong>Respuesta registrada</strong><span>Te avisamos cuando cierre la pregunta.</span></div></div>}
    {showFeedback && lastAnswer && <div className={`feedback-card ${lastAnswer.correct ? 'correct' : 'wrong'}`}><strong>{lastAnswer.correct ? '¡Correcto!' : 'No fue esta vez'}</strong><span>+{lastAnswer.points} puntos</span>{correctAnswer && <p className="correct-answer-line">Respuesta correcta: <b>{correctAnswer}</b></p>}{visibleQuestion?.explanation && <p>{visibleQuestion.explanation}</p>}{visibleQuestion?.resultImageUrl && <img className="result-meme" src={visibleQuestion.resultImageUrl} alt="Meme de la respuesta" />}{game.quizSnapshot.mode === 'individual' && question && <button className="button primary" onClick={() => setIndividualFeedback(null)}>Siguiente pregunta</button>}</div>}
  </div></PlayerShell>
}

function PlayerShell({ name, children }: { name: string; children: React.ReactNode }) { return <div className="player-shell"><header><Brand /><span className="player-name"><span>{name.slice(0, 1).toUpperCase()}</span>{name}</span></header><main>{children}</main></div> }

function PresentationPage() {
  const { code = '' } = useParams()
  const database = useDatabase()
  const game = database.games.find((item) => item.code === code)
  const [qr, setQr] = useState('')
  useGameSync(code)
  useEffect(() => { if (game) QRCode.toDataURL(`${window.location.origin}/join/${game.code}`, { width: 420, margin: 1 }).then(setQr) }, [game?.code])
  useEffect(() => { if (game?.status === 'finished') confetti({ particleCount: 180, spread: 90, origin: { y: 0.65 } }) }, [game?.status])
  if (!game) return <div className="presentation"><div className="empty"><h1>Partida no encontrada</h1></div></div>
  const question = game.quizSnapshot.questions[game.currentQuestionIndex]
  const answerCount = question ? game.answers.filter((answer) => answer.questionId === question.id).length : 0
  return <div className="presentation" style={{ '--primary': game.quizSnapshot.theme.primary, '--secondary': game.quizSnapshot.theme.secondary, '--game-bg': game.quizSnapshot.theme.background } as React.CSSProperties}>
    {game.status === 'lobby' && <div className="presentation-lobby"><section><span className="eyebrow">La trivia está por comenzar</span><h1>{game.quizSnapshot.name}</h1><p>{game.quizSnapshot.description}</p><div className="presentation-code"><span>Ingresá en tu celular con el código</span><strong>{game.code}</strong></div></section><section>{qr && <img src={qr} alt="Código QR" />}<div className="joined-count"><Users /> <strong>{game.participants.filter((item) => item.active).length}</strong> participantes</div><div className="name-cloud">{game.participants.filter((item) => item.active).map((participant) => <span key={participant.id}>{participant.name}</span>)}</div></section></div>}
    {['question', 'paused'].includes(game.status) && question && <div className="presentation-question"><header><span>Pregunta {game.currentQuestionIndex + 1} / {game.quizSnapshot.questions.length}</span><div className="response-count"><Users /> {answerCount} / {game.participants.filter((item) => item.active).length}</div><Countdown game={game} /></header><main><h1>{question.prompt}</h1>{question.imageUrl && <img src={question.imageUrl} alt="" />}<div className="presentation-options">{question.options.map((option, index) => <div key={option.id}><span>{String.fromCharCode(65 + index)}</span>{option.text}</div>)}</div></main>{game.status === 'paused' && <div className="pause-overlay"><CirclePause /><h2>Partida en pausa</h2></div>}</div>}
    {game.status === 'revealed' && question && <div className="presentation-results"><span className="eyebrow">Resultados de la pregunta</span><h1>{question.prompt}</h1><div className="big-distribution">{getQuestionDistribution(game, question.id).map(({ option, count }) => <div key={option.id} className={option.isCorrect ? 'correct' : ''}><strong>{count}</strong><div><i style={{ height: `${Math.max(4, answerCount ? (count / answerCount) * 100 : 0)}%` }} /></div><span>{option.text}</span>{option.isCorrect && <Check />}</div>)}</div><aside className="result-side"><div className="result-reveal"><small>Respuesta correcta</small><strong>{question.options.find((option) => option.isCorrect)?.text}</strong>{question.explanation && <p>{question.explanation}</p>}{question.resultImageUrl && <img src={question.resultImageUrl} alt="Meme de la respuesta" />}</div><div className="partial-ranking"><h2>Ranking parcial</h2><RankingList game={game} limit={5} /></div></aside></div>}
    {game.status === 'finished' && <Podium game={game} presentation />}
  </div>
}

function RankingList({ game, limit, highlight }: { game: Game; limit?: number; highlight?: string }) {
  return <div className="ranking-list">{buildRanking(game).slice(0, limit).map((row, index) => <div key={row.participant.id} className={highlight === row.participant.id ? 'highlight' : ''}><span className={`rank rank-${index + 1}`}>{index + 1}</span><strong>{row.participant.name}</strong><span>{row.points.toLocaleString('es-AR')} pts</span></div>)}</div>
}

function Podium({ game, presentation = false }: { game: Game; presentation?: boolean }) {
  const ranking = buildRanking(game)
  const order = [ranking[1], ranking[0], ranking[2]]
  return <section className={presentation ? 'podium presentation-podium' : 'podium'}><span className="eyebrow">Podio final</span><h1>¡Tenemos ganadores!</h1><div className="podium-steps">{order.map((row, visualIndex) => row && <div key={row.participant.id} className={`podium-place place-${visualIndex === 1 ? 1 : visualIndex === 0 ? 2 : 3}`}><span className="podium-avatar">{row.participant.name.slice(0, 1).toUpperCase()}</span><strong>{row.participant.name}</strong><small>{row.points.toLocaleString('es-AR')} pts</small><div>{visualIndex === 1 ? 1 : visualIndex === 0 ? 2 : 3}</div></div>)}</div>{!presentation && <RankingList game={game} />}</section>
}

export default function App() {
  return <Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/admin" element={<AdminGate><AdminPage /></AdminGate>} />
    <Route path="/admin/game/:code" element={<AdminGate><AdminGamePage /></AdminGate>} />
    <Route path="/join" element={<JoinPage />} />
    <Route path="/join/:code" element={<JoinPage />} />
    <Route path="/play/:code/:participantId" element={<PlayerPage />} />
    <Route path="/present/:code" element={<PresentationPage />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
}
