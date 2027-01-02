"use client"

import { useEffect, useState } from "react"
import { Page, QuizShare, SharedQuizResult } from "@/lib/provider-api"
import { ClipboardCheck, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Empty, Failure, Loading, useData, date } from "./data-list"

type Actions = { openPatient: (id: number) => void; message: (id: number) => void }

export function QuizInbox({ openPatient, message }: Actions) {
  const [page, setPage] = useState(1)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const inbox = useData<Page<QuizShare>>(`quiz-shares?page=${page}`)
  const [selected, setSelected] = useState<number | null>(null)
  const reload = inbox.reload
  useEffect(() => {
    const refresh = () => { reload(); setSelected(null) }
    const hide = () => { if (document.hidden) setSelected(null) }
    window.addEventListener("focus", refresh); document.addEventListener("visibilitychange", hide)
    return () => { window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", hide) }
  }, [reload])
  const all = inbox.data?.data ?? []
  const unread = all.filter(share => !share.read_at).length
  const rows = unreadOnly ? all.filter(share => !share.read_at) : all
  const current = all.find(share => share.id === selected)
  return <div className="provider-results">
    <section className="provider-card" aria-label="Shared results">
      <div className="provider-toolbar">
        <div className="provider-tabs"><button type="button" aria-pressed={!unreadOnly} onClick={() => setUnreadOnly(false)}>All</button><button type="button" aria-pressed={unreadOnly} onClick={() => setUnreadOnly(true)}>Unread {unread}</button></div>
        <Button className="ml-auto" aria-label="Refresh shared results" title="Refresh shared results" variant="ghost" size="icon" onClick={() => { setSelected(null); inbox.reload() }}><RefreshCw size={16} aria-hidden="true" /></Button>
      </div>
      {inbox.loading ? <Loading /> : inbox.error ? <Failure error={inbox.error} retry={inbox.reload} /> : !rows.length ? <Empty>{unreadOnly ? "Nothing unread." : "No results have been shared with you yet."}</Empty> : <div className="provider-table">
        <div className="head"><span>Patient</span><span>Assessment</span><span>Shared</span><span /></div>
        {rows.map(share => <article key={share.id} data-selected={selected === share.id}>
          <b><span className="sr-only">Shared by </span>{share.sender}</b><h3>{share.quiz_title}</h3><time>{new Date(share.completed_at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</time>
          <span className="provider-pill" data-tone={share.read_at ? undefined : "low"}>{share.read_at ? "Read" : "New"}</span>
          <button type="button" className="open" aria-label="View result" aria-pressed={selected === share.id} onClick={() => setSelected(share.id)} />
        </article>)}
      </div>}
      {inbox.data && inbox.data.last_page > 1 && <div className="workspace-pagination"><Button variant="outline" disabled={page <= 1} onClick={() => { setSelected(null); setPage(page - 1) }}>Previous</Button><span>Page {page} of {inbox.data.last_page}</span><Button variant="outline" disabled={page >= inbox.data.last_page} onClick={() => { setSelected(null); setPage(page + 1) }}>Next</Button></div>}
    </section>
    {current ? <QuizShareDetail key={current.id} id={current.id} sender={current.sender} patient={current.user_id} openPatient={openPatient} message={message} />
      : <div className="provider-card provider-sub">Choose a result to see its score, interpretation and next steps. Results support your judgement; they are not a diagnosis.</div>}
  </div>
}

function QuizShareDetail({ id, sender, patient, openPatient, message }: { id: number; sender: string; patient: number } & Actions) {
  const { data: result, error, loading, reload } = useData<SharedQuizResult>(`quiz-shares/${id}`)
  if (loading) return <Loading />
  if (error) return <Failure error={error} retry={reload} />
  if (!result) return null
  return <section className="provider-card provider-result">
    <div className="provider-card-head"><i className="provider-nav-icon" data-tone="dark"><ClipboardCheck size={14} aria-hidden="true" /></i><h2>{result.quiz_title}</h2><span className="provider-chip">Shared with you</span></div>
    <p className="provider-sub">{sender} · completed {date(result.completed_at)}</p>
    <p className="provider-big" aria-label={`Score: ${result.score} / ${result.maximum_score}`}>{result.score}<small> of {result.maximum_score}</small></p>
    <div><h3>{result.interpretation}</h3><p className="whitespace-pre-wrap">{result.recommendation}</p></div>
    <p className="provider-note">{result.disclaimer} Not a substitute for professional care. This is not a diagnosis.</p>
    <div className="flex flex-wrap gap-2"><Button onClick={() => message(patient)}>Message {sender}</Button><Button variant="outline" onClick={() => openPatient(patient)}>Open record</Button></div>
  </section>
}
