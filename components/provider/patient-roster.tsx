"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"
import { RotateCw } from "lucide-react"
import { type Client } from "@/lib/provider-api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Empty, Failure, Loading, useData } from "./data-list"
import { PatientConnection } from "./patient-connection"
import { MoodFace } from "./mood-face"
import { PatientBoard, LayoutSwitch, when, type PatientLayout } from "./patient-board"
import { type Conversation } from "@/lib/provider-api"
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
    <div className="provider-list-row head"><span>Patient</span><span>Follow-up</span><span>Last 7 days</span><span>Last check-in</span><span>Why</span><span className="sr-only">Open</span></div>
    {clients.map(client => {
      const state = patientState(client), summary = client.mood_summary
      return <article className="provider-list-row" key={client.user_id}>
        <div className="flex min-w-0 items-center gap-3">{summary?.latest_mood ? <MoodFace mood={summary.latest_mood} size={32} /> : <span className="provider-initial" aria-hidden="true">{client.name.slice(0, 1).toUpperCase()}</span>}<h3 className="truncate font-semibold">{client.name}</h3><span className="provider-sub">#{client.user_id}</span></div>
        <div><span className="provider-pill" data-tone={stateTones[state]}>{stateLabels[state]}</span></div>
        <div>{summary?.days ? <WeekDots client={client} /> : <span className="provider-sub">Not shared</span>}</div>
        <time>{summary ? when(summary.latest_check_in) : "Not shared"}</time>
        <p>{weekHeadline(client)}</p>
        <Button variant="outline" size="sm" onClick={() => select(client.user_id)} aria-label={`Open ${client.name}`}>Open</Button>
      </article>
    })}
  </div>
}

export function PatientRoster({ select, email, allowConnection = false, title = "My patients", initialFilter = "all", startConnecting = false }: { select: (id: number) => void; email?: string; allowConnection?: boolean; title?: string; initialFilter?: RosterFilter; startConnecting?: boolean }) {
  const { data, error, loading, refreshing, reload } = useData<Client[]>("clients", { retainOnReload: true })
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<RosterFilter>(initialFilter)
  const [layout, setLayout] = useState<PatientLayout>("list")
  const threads = useData<Conversation[]>("conversations", { retainOnReload: true })
  const [adding, setAdding] = useState(startConnecting && allowConnection)
  useEffect(() => { const refresh = () => reload(); window.addEventListener("focus", refresh); return () => window.removeEventListener("focus", refresh) }, [reload])
  if (loading) return <Loading />
  if (error) return <Failure error={error} retry={reload} />
  const sorted = sortPatients(data ?? [])
  const fits = (wanted: RosterFilter, state: PatientState) => wanted === "all" || state === wanted || wanted === "attention" && (state === "high" || state === "moderate")
  const matches = (state: PatientState) => fits(filter, state)
  const needle = search.trim().toLowerCase()
  const filtered = sorted.filter(client => matches(patientState(client)) && (client.name.toLowerCase().includes(needle) || String(client.user_id).includes(needle)))
  return <section className="space-y-4" aria-label={title} aria-busy={refreshing}>
    {adding && email && <PatientConnection email={email} close={() => setAdding(false)} connected={() => { toast.success("Patient connected."); reload() }} />}
    <div className="provider-head-row">
      <p className="provider-sub">{sorted.length} connected, sorted by who needs you first</p>
      <div className="provider-tabs">{<LayoutSwitch value={layout} change={setLayout} />}</div>
    </div>
    <div className="provider-roster">
      <div className="provider-toolbar">
        <div className="provider-tabs" role="group" aria-label="Filter patients">{([["all", "All"], ["attention", "Need attention"], ["no_checkins", "Gone quiet"], ["sharing_off", "Private"]] as const).map(([value, label]) =>
          <button type="button" key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label} {sorted.filter(client => fits(value, patientState(client))).length}</button>)}</div>
        <Input aria-label="Search patients" placeholder="Search name or number" value={search} onChange={event => setSearch(event.target.value)} />
        <Button variant="ghost" size="icon" aria-label="Refresh" title="Refresh" disabled={refreshing} onClick={reload}><RotateCw size={16} aria-hidden="true" /></Button>
      </div>
    {!sorted.length ? <Empty>No linked patients yet. Patients appear after you accept their invitation.</Empty> : !filtered.length ? <Empty>No patients match the current search and filter.</Empty>
        : layout === "list" ? <PatientList clients={filtered} select={select} />
        : <PatientBoard clients={filtered} conversations={Array.isArray(threads.data) ? threads.data : []} select={select} />}
    </div>
    <p className="provider-sub">Follow-up reflects negative mood days in the last seven days. It is an aid, not a diagnosis.</p>
  </section>
}
