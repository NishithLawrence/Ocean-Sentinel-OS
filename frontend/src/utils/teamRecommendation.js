export const NO_SUITABLE_TEAM = 'No suitable team available.'

export function eligibleTeams(teams) {
  if (!Array.isArray(teams)) return []
  return teams.filter((team) => team?.status === 'Available' && team?.availability !== false && team?.member_count > 0)
}

export function suggestedTeam(teams, recommendation) {
  const id = recommendation?.suggested_team_id
  if (id == null) return null
  return eligibleTeams(teams).find((team) => team.id === id) ?? null
}
