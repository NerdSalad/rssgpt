import { useCallback, useEffect, useState } from 'react'
import * as api from '../../api'
import { groupForRole } from '../../data/partyRoles'

/**
 * The user's preference questions and answers.
 * - party: the ten "how you speak for the party" questions
 * - position: the five questions for the user's role group
 * - saved: {question_id: englishOption} as stored on the server
 * - answers: saved, with each unanswered question at its default — exactly
 *   what the server uses when it writes a post
 */
export default function usePreferences(user) {
  const group = groupForRole(user?.role)
  const [state, setState] = useState({ party: [], position: [], saved: {}, loading: true, error: null })

  const load = useCallback(async () => {
    if (!user?.id) return
    setState((s) => ({ ...s, loading: true, error: null }))
    try {
      const [party, position, saved] = await Promise.all([
        api.getPartyQuestions(),
        api.getPositionQuestions(group),
        api.getMyAnswers(user.id),
      ])
      setState({ party, position, saved, loading: false, error: null })
    } catch (error) {
      setState((s) => ({ ...s, loading: false, error }))
    }
  }, [user?.id, group])

  useEffect(() => {
    load()
  }, [load])

  const answers = {}
  for (const q of [...state.party, ...state.position]) answers[q.id] = state.saved[q.id] || q.def

  const save = useCallback(
    async (patch) => {
      await api.saveAnswers(user.id, patch)
      setState((s) => ({ ...s, saved: { ...s.saved, ...patch } }))
    },
    [user?.id],
  )

  return { ...state, group, answers, save, reload: load }
}
