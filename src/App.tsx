import { useReducer } from 'react'
import { applyAction, createGame } from './engine/game.ts'
import type { Action, GameState } from './engine/types.ts'
import { GameScreen } from './ui/GameScreen.tsx'
import { IntroScreen } from './ui/IntroScreen.tsx'
import { ResultScreen } from './ui/ResultScreen.tsx'

type Phase = 'intro' | 'play'

interface AppState {
  game: GameState
  phase: Phase
  error: string | null
}

type AppAction =
  | { type: 'NEW_LIFE'; seed: string }
  | { type: 'START' }
  | { type: 'GAME'; action: Action }
  | { type: 'DISMISS_ERROR' }

/** Seeds come from the UI layer; the engine itself never touches randomness sources. */
function newSeed(): string {
  const bytes = new Uint32Array(2)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(36)).join('')
}

function reducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'NEW_LIFE':
      return { game: createGame(action.seed), phase: 'intro', error: null }
    case 'START':
      return { ...state, phase: 'play' }
    case 'GAME': {
      const result = applyAction(state.game, action.action)
      return result.ok ? { ...state, game: result.state, error: null } : { ...state, error: result.error.message }
    }
    case 'DISMISS_ERROR':
      return { ...state, error: null }
  }
}

function App() {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({
    game: createGame(newSeed()),
    phase: 'intro' as Phase,
    error: null,
  }))
  const newLife = () => {
    dispatch({ type: 'NEW_LIFE', seed: newSeed() })
    window.scrollTo(0, 0)
  }

  if (state.phase === 'intro') {
    return <IntroScreen game={state.game} onStart={() => dispatch({ type: 'START' })} onReroll={newLife} />
  }
  if (state.game.finished) {
    return <ResultScreen game={state.game} onRestart={newLife} />
  }
  return (
    <GameScreen
      game={state.game}
      error={state.error}
      dispatch={(action) => dispatch({ type: 'GAME', action })}
      onDismissError={() => dispatch({ type: 'DISMISS_ERROR' })}
    />
  )
}

export default App
