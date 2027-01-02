"use client"

import { useEffect, useState } from "react"
import { ChartNoAxesColumn, MessageCircle, ClipboardCheck } from "lucide-react"
import { type Client, type Conversation, type Page, type QuizShare } from "@/lib/provider-api"
import { Button } from "@/components/ui/button"
import { Empty, Failure, Loading, useData } from "./data-list"
import { PatientList } from "./patient-roster"
import { PatientBoard, LayoutSwitch, type PatientLayout } from "./patient-board"
import { sortPatients } from "./patient-state"

type Destination = "Patients" | "Messages" | "Shared assessment results"

/** One column per day. A dot is one check-in until a day is too tall to draw, and then says so. */
function WeekChart({ clients }: { clients: Client[] }) {
  const days = new Map<string, { total: number; negative: number }>()
  for (const client of clients) for (const day of client.mood_summary?.days ?? []) {
    const sum = days.get(day.date) ?? { total: 0, negative: 0 }
    days.set(day.date, { total: sum.total + day.check_ins, negative: sum.negative + day.negative_check_ins })
  }
  if (!days.size) return null
  const rows = [...days].sort(([a], [b]) => a.localeCompare(b))
  const step = Math.max(1, Math.ceil(Math.max(...rows.map(([, day]) => day.total)) / 7))
  return <>
    <div className="provider-dots" role="img" aria-label={`Check-ins per day: ${rows.map(([key, day]) => `${key} ${day.total}, ${day.negative} negative`).join("; ")}`}>
      {rows.map(([key, day]) => {
        const dots = Math.ceil(day.total / step), negative = Math.round(day.negative / step)
        return <span key={key}>{Array.from({ length: dots }, (_, index) => <i key={index} data-negative={index < negative} />)}<small>{new Date(`${key}T00:00:00`).toLocaleDateString(undefined, { weekday: "short" })}</small></span>
      })}
    </div>
    {step > 1 && <p className="provider-sub">1 dot = {step} check-ins</p>}
  </>
}

export function ProviderOverview({ navigate, openPatient }: { navigate: (destination: Destination) => void; openPatient: (id: number) => void }) {
  const [view, setView] = useState<PatientLayout>("board")
  // The server refuses this for an unverified provider, which is how they learn why the portal is empty.
  const access = useData<unknown>("overview", { retainOnReload: true })
  const clients = useData<Client[]>("clients", { retainOnReload: true })
  const threads = useData<Conversation[]>("conversations", { retainOnReload: true })
  const shares = useData<Page<QuizShare>>("quiz-shares?page=1", { retainOnReload: true })
  const reloadAccess = access.reload, reloadClients = clients.reload, reloadThreads = threads.reload, reloadShares = shares.reload
  useEffect(() => {
    const refresh = () => { reloadAccess(); reloadClients(); reloadThreads(); reloadShares() }
    window.addEventListener("focus", refresh)
    return () => window.removeEventListener("focus", refresh)
  }, [reloadAccess, reloadClients, reloadThreads, reloadShares])
  if (clients.loading) return <Loading />
  if (clients.error) return <Failure error={clients.error} retry={clients.reload} />
  const list = sortPatients(clients.data ?? [])
  const checkIns = list.reduce((sum, client) => sum + (client.mood_summary?.coverage.check_ins ?? 0), 0)
  const negative = list.reduce((sum, client) => sum + (client.mood_summary?.counts.negative ?? 0), 0)
  const contributors = list.filter(client => (client.mood_summary?.coverage.check_ins ?? 0) > 0).length
  const conversations = Array.isArray(threads.data) ? threads.data : []
  const waiting = conversations.filter(thread => thread.needs_reply)
  const unread = conversations.reduce((sum, thread) => sum + thread.unread, 0)
  const unreadResults = (shares.data?.data ?? []).filter(share => !share.read_at)
  return <div className="space-y-6">
    {access.error && <Failure error={access.error} retry={access.reload} />}
    <div className="provider-cards">
      <section className="provider-card"><div className="provider-card-head"><i className="provider-nav-icon" data-tone="orange"><ChartNoAxesColumn size={14} aria-hidden="true" /></i><h2>Check-ins this week</h2>{negative > 0 && <span className="provider-chip">{negative} negative</span>}</div>
        <p className="provider-big">{checkIns}</p><p className="provider-sub">from {contributors} {contributors === 1 ? "patient" : "patients"}</p><WeekChart clients={list} /></section>
      <section className="provider-card"><div className="provider-card-head"><i className="provider-nav-icon" data-tone="blue"><MessageCircle size={14} aria-hidden="true" /></i><h2>Waiting for your reply</h2>{unread > 0 && <span className="provider-chip">{unread} unread</span>}</div>
        {threads.loading ? <Loading /> : threads.error ? <Failure error={threads.error} retry={threads.reload} /> : <>
          <p className="provider-big">{waiting.length}</p><p className="provider-sub">{waiting.length === 1 ? "person" : "people"}</p>
          {waiting.slice(0, 2).map(thread => <div className="provider-row" key={thread.id}><span className="provider-initial" aria-hidden="true">{thread.name.slice(0, 1).toUpperCase()}</span><span>{thread.name}: {thread.last_message?.text}</span><Button size="sm" variant="outline" aria-label={`Reply to ${thread.name}`} onClick={() => navigate("Messages")}>Reply</Button></div>)}
          {waiting.length > 2 && <Button variant="ghost" size="sm" onClick={() => navigate("Messages")}>Show all {waiting.length}</Button>}
        </>}</section>
      <section className="provider-card"><div className="provider-card-head"><i className="provider-nav-icon" data-tone="dark"><ClipboardCheck size={14} aria-hidden="true" /></i><h2>Results to read</h2>{unreadResults.length > 0 && <span className="provider-chip">New</span>}</div>
        {shares.loading ? <Loading /> : shares.error ? <Failure error={shares.error} retry={shares.reload} /> : <>
          <p className="provider-big">{unreadResults.length}</p><p className="provider-sub">shared with you</p>
          {unreadResults.slice(0, 2).map(share => <div className="provider-row" key={share.id}><span className="provider-initial" aria-hidden="true">{share.sender.slice(0, 1).toUpperCase()}</span><span>{share.sender}: {share.quiz_title}</span><Button size="sm" variant="outline" aria-label={`Read ${share.sender}'s result`} onClick={() => navigate("Shared assessment results")}>Read</Button></div>)}
        </>}</section>
    </div>
    <section className="provider-patients" aria-labelledby="my-patients">
      <div className="provider-tabs"><h2 id="my-patients">My patients</h2>
        <LayoutSwitch value={view} change={setView} />
      </div>
      {!list.length ? <Empty>No linked patients yet. Use Connect patient to accept an invitation.</Empty>
        : view === "list" ? <PatientList clients={list} select={openPatient} />
        : <PatientBoard clients={list} conversations={conversations} select={openPatient} />}
      <p className="provider-sub">Follow-up is an aid based on shared check-ins, not a diagnosis.</p>
    </section>
  </div>
}
