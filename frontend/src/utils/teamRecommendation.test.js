import test from 'node:test'
import assert from 'node:assert/strict'
import { eligibleTeams, NO_SUITABLE_TEAM, suggestedTeam } from './teamRecommendation.js'

const eligible = { id: 7, team_name: 'Fixture Inspection Team', specialization: 'Inspection Specialist',
  status: 'Available', availability: true, member_count: 6 }

test('a matching eligible team can be shown and preselected', () => {
  assert.equal(suggestedTeam([eligible], { suggested_team_id: 7 }), eligible)
  assert.equal(eligibleTeams([eligible]).length, 1)
})

test('missing or unrelated suggestions never become the first team or ID 1', () => {
  assert.equal(suggestedTeam([eligible], { suggested_team_id: null }), null)
  assert.equal(suggestedTeam([eligible], { suggested_team_id: 1 }), null)
  assert.equal(suggestedTeam([], { suggested_team_id: 1 }), null)
  assert.equal(NO_SUITABLE_TEAM, 'No suitable team available.')
})

test('unavailable and empty teams cannot be selected for a mission', () => {
  const unavailable = { ...eligible, status: 'On Mission' }
  const noMembers = { ...eligible, member_count: 0 }
  assert.deepEqual(eligibleTeams([unavailable, noMembers]), [])
  assert.equal(suggestedTeam([unavailable], { suggested_team_id: 7 }), null)
  assert.deepEqual(eligibleTeams([]), [])
})

test('dashboard and mission form render an unavailable team without a fabricated assignment', async () => {
  const { createServer } = await import('vite')
  const React = (await import('react')).default
  const { renderToStaticMarkup } = await import('react-dom/server')
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
  const reef = { id: 1, reef_name: 'Fixture Reef', country: 'Fixture', coral_health: 60,
    sea_temperature: 28, bleaching_alert: false, protected_area: false, ghost_net_distance: null }
  try {
    const Dashboard = (await server.ssrLoadModule('/src/components/dashboard/AiConservationRecommendation.jsx')).default
    const Modal = (await server.ssrLoadModule('/src/components/mission/DeployMissionModal.jsx')).default
    const dashboard = renderToStaticMarkup(React.createElement(Dashboard, { reef }))
    const modal = renderToStaticMarkup(React.createElement(Modal, { isOpen: true, reef, teams: [] }))
    assert.match(dashboard, /No suitable team available\./)
    assert.match(modal, /No suitable team available\./)
    assert.doesNotMatch(dashboard + modal, /Team Alpha|value="1"/)
    assert.match(modal, /<select[^>]*name="assigned_team"[^>]*disabled/)
    assert.match(modal, /<button[^>]*type="submit"[^>]*disabled/)
  } finally {
    await server.close()
  }
})
