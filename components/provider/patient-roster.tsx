"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"
import { type Client } from "@/lib/provider-api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Empty, Failure, Loading, date, useData } from "./data-list"
import { PatientConnection } from "./patient-connection"
import { MoodFace } from "./mood-face"
import { patientState, sortPatients, stateLabels, stateTones, weekHeadline, type PatientState } from "./patient-state"

export type RosterFilter = "all" | "attention" | PatientState

function WeekDots({ client }: { client: Client }) {
  const days = client.mood_summary?.days
  if (!days) return null
  const negative = days.filter(day => day.negative_check_ins > 0).length
  const logged = days.filter(day => day.check_ins > 0).length
  return <span className="provider-week" role="img" aria-label={`${logged} of 7 days logged, ${negative} negative`}>
    {days.map(day => <i key={day.date} data-state={day.negative_check_ins > 0 ? "negative" : day.check_ins > 0 ? "logged" : "none"} />)}
  </span>
}

export function PatientList({ clients, select }: { clients: Client[]; select: (id: number) => void }) {
  return <div className="provider-list">
    <div className="provider-list-row head"><span>Patient</span><span>Follow-up</span><span>Last 7 days</span><span>Latest check-in</span><span className="sr-only">Open</span></div>
    {clients.map(client => {
      const state = patientState(client), summary = client.mood_summary
      return <article className="provider-list-row" key={client.user_id}>
        <div className="flex min-w-0 items-center gap-3">{summary?.latest_mood ? <MoodFace mood={summary.latest_mood} size={32} /> : <span className="provider-initial" aria-hidden="true">{client.name.slice(0, 1).toUpperCase()}</span>}<div className="min-w-0"><h3 className="truncate font-semibold">{client.name}</h3><span className="provider-sub">#{client.user_id}</span></div></div>
        <div><span className="provider-pill" data-tone={stateTones[state]}>{stateLabels[state]}</span></div>
        <div><p className="mb-1">{weekHeadline(client)}</p><WeekDots client={client} /></div>
        <time className="provider-sub">{summary ? date(summary.latest_check_in) : `Linked ${date(client.linked_at)}`}</time>
        <Button variant="outline" size="sm" onClick={() => select(client.user_id)} aria-label={`Open ${client.name}`}>Open</Button>
      </article>
    })}
  </div>
}

export function PatientRoster({ select, email, allowConnection = false, title = "My patients", initialFilter = "all", startConnecting = false }: { select: (id: number) => void; email?: string; allowConnection?: boolean; title?: string; initialFilter?: RosterFilter; startConnecting?: boolean }) {
  const { data, error, loading, refreshing, reload } = useData<Client[]>("clients", { retainOnReload: true })
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<RosterFilter>(initialFilter)
  const [adding, setAdding] = useState(startConnecting && allowConnection)
  useEffect(() => { const refresh = () => reload(); window.addEventListener("focus", refresh); return () => window.removeEventListener("focus", refresh) }, [reload])
  if (loading) return <Loading />
  if (error) return <Failure error={error} retry={reload} />
  const sorted = sortPatients(data ?? [])
  const matches = (state: PatientState) => filter === "all" || state === filter || filter === "attention" && (state === "high" || state === "moderate")
  const needle = search.trim().toLowerCase()
  const filtered = sorted.filter(client => matches(patientState(client)) && (client.name.toLowerCase().includes(needle) || String(client.user_id).includes(needle)))
  return <section className="space-y-4" aria-label={title} aria-busy={refreshing}>
    {adding && email && <PatientConnection email={email} close={() => setAdding(false)} connected={() => { toast.success("Patient connected."); reload() }} />}
    <div className="flex flex-wrap gap-3">
      <Input className="min-w-0 flex-1 basis-56" aria-label="Search patients" placeholder="Search by first name or patient ID" value={search} onChange={event => setSearch(event.target.value)} />
      <select aria-label="Filter priority" value={filter} onChange={event => setFilter(event.target.value as RosterFilter)} className="min-h-10 rounded-md border bg-background px-3 text-sm">
        <option value="all">All priorities ({sorted.length})</option><option value="attention">Need attention</option>
        {(Object.keys(stateLabels) as PatientState[]).map(value => <option key={value} value={value}>{stateLabels[value]}</option>)}
      </select>
      <Button variant="outline" disabled={refreshing} onClick={reload}>{refreshing ? "Refreshing…" : "Refresh"}</Button>
    </div>
    {!sorted.length ? <Empty>No linked patients yet. Patients appear after you accept their invitation.</Empty> : !filtered.length ? <Empty>No patients match the current search and filter.</Empty> : <PatientList clients={filtered} select={select} />}
    <p className="provider-sub">Follow-up reflects negative mood days in the last seven days. It is an aid, not a diagnosis.</p>
  </section>
}
