"use client"

import { useEffect } from "react"
import { Activity, MessageCircle, ClipboardCheck } from "lucide-react"
import { type Client, type Conversation, type Page, type QuizShare } from "@/lib/provider-api"
import { Button } from "@/components/ui/button"
import { Empty, Failure, Loading, useData } from "./data-list"
import { PatientList } from "./patient-roster"
import { sortPatients } from "./patient-state"

type Destination = "Patients" | "Messages" | "Shared assessment results"

export function ProviderOverview({ navigate, openPatient }: { navigate: (destination: Destination) => void; openPatient: (id: number) => void }) {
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
  const waiting = (threads.data ?? []).filter(thread => thread.needs_reply)
  const unread = (threads.data ?? []).reduce((sum, thread) => sum + thread.unread, 0)
  const unreadResults = (shares.data?.data ?? []).filter(share => !share.read_at)
  return <div className="space-y-6">
    {access.error && <Failure error={access.error} retry={access.reload} />}
    <div className="provider-cards">
      <section className="provider-card"><div className="provider-card-head"><Activity size={14} aria-hidden="true" /><h2>Check-ins this week</h2></div>
        <p className="provider-big">{checkIns}</p><p className="provider-sub">from {contributors} {contributors === 1 ? "patient" : "patients"}{negative > 0 ? ` · ${negative} negative` : ""}</p></section>
      <section className="provider-card"><div className="provider-card-head"><MessageCircle size={14} aria-hidden="true" /><h2>Waiting for your reply</h2></div>
        {threads.loading ? <Loading /> : threads.error ? <Failure error={threads.error} retry={threads.reload} /> : <>
          <p className="provider-big">{waiting.length}</p><p className="provider-sub">{waiting.length === 1 ? "person" : "people"}{unread > 0 ? ` · ${unread} unread` : ""}</p>
          {waiting.slice(0, 2).map(thread => <div className="provider-row" key={thread.id}><span className="provider-initial" aria-hidden="true">{thread.name.slice(0, 1).toUpperCase()}</span><span>{thread.name}: {thread.last_message?.text}</span><Button size="sm" variant="outline" aria-label={`Reply to ${thread.name}`} onClick={() => navigate("Messages")}>Reply</Button></div>)}
          {waiting.length > 2 && <Button variant="ghost" size="sm" onClick={() => navigate("Messages")}>Show all {waiting.length}</Button>}
        </>}</section>
      <section className="provider-card"><div className="provider-card-head"><ClipboardCheck size={14} aria-hidden="true" /><h2>Results to read</h2></div>
        {shares.loading ? <Loading /> : shares.error ? <Failure error={shares.error} retry={shares.reload} /> : <>
          <p className="provider-big">{unreadResults.length}</p><p className="provider-sub">shared with you</p>
          {unreadResults.slice(0, 2).map(share => <div className="provider-row" key={share.id}><span className="provider-initial" aria-hidden="true">{share.sender.slice(0, 1).toUpperCase()}</span><span>{share.sender}: {share.quiz_title}</span><Button size="sm" variant="outline" aria-label={`Read ${share.sender}'s result`} onClick={() => navigate("Shared assessment results")}>Read</Button></div>)}
        </>}</section>
    </div>
    <section className="space-y-3" aria-labelledby="my-patients">
      <h2 id="my-patients" className="text-lg font-semibold">My patients</h2>
      {!list.length ? <Empty>No linked patients yet. Use Connect patient to accept an invitation.</Empty> : <PatientList clients={list} select={openPatient} />}
      <p className="provider-sub">Follow-up is an aid based on shared check-ins, not a diagnosis.</p>
    </section>
  </div>
}
