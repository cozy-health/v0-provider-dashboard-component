import { type Client } from "@/lib/provider-api"

export type PatientState = "high" | "moderate" | "low" | "no_negative" | "no_checkins" | "sharing_off"
export const stateOrder: Record<PatientState, number> = { high: 0, moderate: 1, low: 2, no_negative: 3, no_checkins: 4, sharing_off: 5 }
export const stateLabels: Record<PatientState, string> = { high: "High", moderate: "Moderate", low: "Low", no_negative: "No negative days", no_checkins: "No check-ins", sharing_off: "Mood sharing off" }
export const stateTones: Record<PatientState, string | undefined> = { high: "high", moderate: "moderate", low: "low", no_negative: "steady", no_checkins: undefined, sharing_off: undefined }

export function patientState(client: Client): PatientState {
  if (!client.consent_flags.moods || !client.mood_summary) return "sharing_off"
  return client.mood_summary.priority.status
}

export function sortPatients(clients: Client[]) {
  return [...clients].sort((a, b) => stateOrder[patientState(a)] - stateOrder[patientState(b)] || a.name.localeCompare(b.name) || a.user_id - b.user_id)
}

export function weekHeadline(client: Client) {
  const summary = client.mood_summary
  if (!client.consent_flags.moods || !summary) return "Mood not shared"
  if (summary.priority.status === "no_checkins") return "No check-ins this week"
  const days = summary.priority.negative_days
  return days ? `${days} negative ${days === 1 ? "day" : "days"}` : "No negative days"
}
