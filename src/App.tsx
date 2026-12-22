import { useReducer } from 'react'
import { pillarChanges, stateChanges, townChanges } from './engine/changes.ts'
import { applyAction, createGame } from './engine/game.ts'
import type { Action, DreamId, GameState, PartnerPreference } from './engine/types.ts'
import { changeChips, pillarChips, townChips, type ChangeChip } from './ui/changeText.ts'
import { GameScreen } from './ui/GameScreen.tsx'
import { IntroScreen } from './ui/IntroScreen.tsx'
import { ResultScreen } from './ui/ResultScreen.tsx'

type Phase = 'intro' | 'play'

interface AppState {
  game: GameState
  phase: Phase
  error: string | null
  /** What the last single action changed, for the 「ポン」 popup (P3-6). `id` restarts the popup. */
  changes: { id: number; list: ChangeChip[] }
}

type AppAction =
  | { type: 'NEW_LIFE'; seed: string }
  | { type: 'SET_PREFERENCE'; preference: PartnerPreference }
  | { type: 'SET_DREAM'; dream: DreamId }
  | { type: 'START' }
  | { type: 'GAME'; action: Action }
  | { type: 'DISMISS_ERROR' }

/** Seeds come from the UI layer; the engine itself never touches randomness sources. */
function newSeed(): string {
  const bytes = new Uint32Array(2)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(36)).join('')
}

/** `?seed=abc` starts the first life from a fixed seed, so a life can be replayed and screenshots are repeatable. */
function firstSeed(): string {
  const fixed = new URLSearchParams(window.location.search).get('seed')
  return fixed && fixed.length <= 64 ? fixed : newSeed()
}

function reducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'NEW_LIFE':
      // The partner preference carries over to the next life; it never touches the random streams (rules §19.1).
      return {
        game: createGame(action.seed, action.seed, { partnerPreference: state.game.player.partnerPreference }),
        phase: 'intro',
        error: null,
        changes: { id: 0, list: [] },
      }
    case 'SET_PREFERENCE':
      // Same seeds: the nation, the birth and the abilities stay as they are.
      return {
        ...state,
        game: createGame(state.game.seed, state.game.personalSeed, { partnerPreference: action.preference, dream: state.game.player.dream.id }),
      }
    case 'SET_DREAM':
      // Same seeds again: the dream choice changes nothing else of the life (rules §22.1).
      return {
        ...state,
        game: createGame(state.game.seed, state.game.personalSeed, { partnerPreference: state.game.player.partnerPreference, dream: action.dream }),
      }
    case 'START':
      return { ...state, phase: 'play' }
    case 'GAME': {
      const result = applyAction(state.game, action.action)
      if (!result.ok) return { ...state, error: result.error.message }
      // A time advance has its own report; plan edits change nothing worth a popup.
      const single = action.action.type !== 'ADVANCE_TIME' && action.action.type !== 'SET_PLAN'
      const list = single
        ? [
            ...pillarChips(pillarChanges(state.game, result.state)),
            ...changeChips(stateChanges(state.game, result.state), result.state),
            ...townChips(townChanges(state.game, result.state), result.state),
          ]
        : []
      return { ...state, game: result.state, error: null, changes: { id: state.changes.id + 1, list } }
    }
    case 'DISMISS_ERROR':
      return { ...state, error: null }
  }
}

function App() {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({
    game: createGame(firstSeed()),
    phase: 'intro' as Phase,
    error: null,
    changes: { id: 0, list: [] },
  }))
  const newLife = () => {
    dispatch({ type: 'NEW_LIFE', seed: newSeed() })
    window.scrollTo(0, 0)
  }

  if (state.phase === 'intro') {
    return (
      <IntroScreen
        game={state.game}
        onPreference={(preference) => dispatch({ type: 'SET_PREFERENCE', preference })}
        onDream={(dream) => dispatch({ type: 'SET_DREAM', dream })}
        onStart={() => dispatch({ type: 'START' })}
      />
    )
  }
  if (state.game.finished) {
    return <ResultScreen game={state.game} onRestart={newLife} />
  }
  return (
    <GameScreen
      game={state.game}
      error={state.error}
      changes={state.changes}
      dispatch={(action) => dispatch({ type: 'GAME', action })}
      onDismissError={() => dispatch({ type: 'DISMISS_ERROR' })}
    />
  )
}

export default App
