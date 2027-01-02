"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"
import { ArrowLeft, RotateCw } from "lucide-react"
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts"
import { api, Client, Mood, Journal, type Page, Assessment, Note, Assignment, Resource, type JournalCopy } from "@/lib/provider-api"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, DataList, Empty, Failure, Loading, useData, date } from "./data-list"
import { DownloadButton } from "./portal-pages"
import { MoodInsights } from "./mood-insights"
import { SharedJournalReview } from "./shared-journal-review"
import { patientState, stateLabels, stateTones } from "./patient-state"

function SharedWithYou({ client }: { client: Client }) {
  const base = `clients/${client.user_id}`
  const journals = client.consent_flags.journals, quizzes = client.consent_flags.quizzes
  return <section className="provider-card" aria-label="Shared with you"><div className="provider-card-head"><h3>Shared with you</h3></div>
    {journals && <JournalCopies path={`${base}/journal-shares`} />}
    {quizzes && <LatestAssessments path={`${base}/quizzes`} />}
    {!journals && !quizzes && <p className="provider-sub mt-3">Journals and assessment results are not shared.</p>}
  </section>
}
function JournalCopies({ path }: { path: string }) {
  const { data, loading, error, reload } = useData<{ data: JournalCopy[] }>(path)
  if (loading) return <Loading />
  if (error) return <Failure error={error} retry={reload} />
  if (!data?.data.length) return <p className="provider-sub mt-3">No journal copies have been sent to you.</p>
  return <>{data.data.slice(0, 3).map(copy => <SharedJournalReview key={copy.id} conversationId={copy.conversation_id} shareId={String(copy.id)} row={{ title: copy.title || "Journal entry", meta: `Journal copy · ${copy.word_count != null ? `${copy.word_count} words` : "Voice entry"}` }} />)}</>
}
function LatestAssessments({ path }: { path: string }) {
  const { data, loading, error, reload } = useData<Page<Assessment>>(`${path}?page=1&per_page=3`)
  if (loading) return <Loading />
  if (error) return <Failure error={error} retry={reload} />
  return <>{data?.data.map(entry => <div className="provider-share" key={entry.id}><span><b className="capitalize">{entry.quiz_slug.replaceAll("-", " ")}</b><small>Score {entry.score}{entry.interpretation ? ` · ${entry.interpretation}` : ""}</small></span></div>)}</>
}

export function PatientView({ id, back, message, named }: { id: number; back: () => void; message: () => void; named?: (name: string) => void }) {
  const { data: client, error, loading, reload, revalidate } = useData<Client>(`clients/${id}`)
  const [activeTab, setActiveTab] = useState("insights")
  // Kept here so a half-written note survives a tab switch.
  const [note, setNote] = useState("")
  const [reportId, setReportId] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const roster = useData<Client[]>("clients", { retainOnReload: true })
  const listed = roster.data?.find(item => item.user_id === id)
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") revalidate() }
    const timer = window.setInterval(refresh, 30000)
    window.addEventListener("focus", refresh)
    document.addEventListener("visibilitychange", refresh)
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh) }
  }, [revalidate])
  const name = client?.name
  useEffect(() => { if (name) named?.(name) }, [name, named])
  async function report() {
    setBusy(true)
    try { const result = await api<{ report: { id: number } }>("reports", { method: "POST", body: JSON.stringify({ user_id: id }) }); setReportId(result.report.id); toast.success("Report generated.") }
    catch (err) { toast.error((err as Error).message) } finally { setBusy(false) }
  }
  const off = client ? Object.entries(client.consent_flags).filter(([, shared]) => !shared).map(([type]) => type) : []
  return <div className="space-y-5"><div className="provider-page-actions"><Button variant="ghost" size="sm" onClick={back}><ArrowLeft aria-hidden="true" />Back to patients</Button><Button variant="ghost" size="sm" onClick={reload}><RotateCw aria-hidden="true" />Refresh sharing</Button></div>
    {loading ? <Loading /> : error ? <Failure error={error} retry={reload} /> : client && <>
      <header className="dashboard-page-heading flex flex-wrap items-center gap-3">
        <div className="mr-auto min-w-0"><h1 className="break-words">{client.name}</h1><p className="mt-1 text-sm text-muted-foreground">Patient #{id} · {off.length ? `Not shared: ${off.join(", ")}` : "Shares everything"} · connected {new Date(client.linked_at).toLocaleDateString()}</p></div>
        {client.consent_flags.moods && listed?.mood_summary && <span className="provider-pill" data-tone={stateTones[patientState(listed)]}>{stateLabels[patientState(listed)]}</span>}
        <Button variant="outline" onClick={report} disabled={busy}>{busy ? "Generating PDF…" : "Monthly report"}</Button>
        {reportId && <DownloadButton id={reportId} />}
        <Button onClick={message}>Message</Button>
      </header>
      <PatientSections key={JSON.stringify(client.consent_flags)} client={client} activeTab={activeTab} onTabChange={setActiveTab} note={note} setNote={setNote} />
    </>}
  </div>
}

function PatientSections({ client, activeTab, onTabChange, note, setNote }: { client: Client; activeTab: string; onTabChange: (value: string) => void; note: string; setNote: (value: string) => void }) {
  const base = `clients/${client.user_id}`
  const shared = client.consent_flags
  return <Tabs value={activeTab === "notes" && !shared.notes ? "overview" : activeTab} onValueChange={onTabChange}><TabsList className="h-auto max-w-full flex-wrap justify-start"><TabsTrigger value="insights">Mood</TabsTrigger><TabsTrigger value="overview">Records</TabsTrigger><TabsTrigger value="resources">Resources</TabsTrigger>{shared.notes && <TabsTrigger value="notes">Notes</TabsTrigger>}</TabsList>
      <TabsContent value="insights" className="mt-4"><MoodInsights userId={client.user_id} enabled={shared.moods} sharedPanel={<SharedWithYou client={client} />} /></TabsContent>
      <TabsContent value="overview" className="space-y-6 mt-4">
        {!Object.values(shared).some(Boolean) && <Empty>This patient has not shared any data types. Resource assignments remain available.</Empty>}
        {shared.journals && <section><h3 className="text-lg font-semibold mb-4">Journal summaries</h3><DataList<Journal> path={`${base}/journals`} empty="No shared journal entries yet." render={entry => <article className="care-shared-journal"><h4>{entry.title || "Journal entry"}</h4><p>{entry.type} · {entry.word_count ?? 0} words{entry.has_voice ? " · Voice entry" : ""} · {date(entry.created_at)}</p></article>} /></section>}
        {shared.quizzes && <section><h3 className="text-lg font-semibold mb-4">Assessment results</h3><DataList<Assessment> path={`${base}/quizzes`} empty="No shared assessment results yet." render={entry => <Card><h4 className="font-medium capitalize">{entry.quiz_slug.replaceAll("-", " ")}</h4><p className="text-sm">Score: {entry.score} · {entry.interpretation}</p><p className="text-xs text-muted-foreground mt-2">{date(entry.completed_at)}</p></Card>} /></section>}
      </TabsContent>
      {shared.notes && <TabsContent value="notes" className="mt-4"><Notes path={`${base}/notes`} body={note} setBody={setNote} /></TabsContent>}
      <TabsContent value="resources" className="mt-4"><Assignments path={`${base}/resources`} /></TabsContent>
    </Tabs>
}

function frequencies(entries: Mood[], field: "triggers" | "coping_strategies") {
  const counts = new Map<string, number>()
  for (const entry of entries) {
    const values = Array.isArray(entry[field]) ? [...entry[field]!] : []
    if (field === "triggers" && entry.custom_trigger) values.push(entry.custom_trigger)
    for (const name of new Set(values)) counts.set(name, (counts.get(name) || 0) + 1)
  }
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 5)
}
function MoodHistory({ path }: { path: string }) {
  return <DataList<Mood> path={path} header={entries => <MoodCharts entries={entries} />} empty="No shared mood check-ins yet." render={entry => <Card><div className="flex flex-wrap justify-between gap-2"><h4 className="font-medium">{entry.mood} · Intensity {entry.intensity}/10</h4><span className="text-xs text-muted-foreground">{date(entry.client_created_at || entry.created_at)}</span></div><p className="text-sm mt-2">Triggers: {[...(entry.triggers || []), ...(entry.custom_trigger ? [entry.custom_trigger] : [])].join(", ") || "None recorded"}</p><p className="text-sm mt-1">Coping: {entry.coping_strategies?.join(", ") || "None recorded"}{entry.coping_helped && <span> · Feedback: {entry.coping_helped}</span>}</p></Card>} />
}

// Charts and rows use the same authorized page, avoiding an unaudited summary request.
export function MoodCharts({ entries }: { entries: Mood[] }) {
  if (!entries.length) return null
  const chart = [...entries].reverse().map(entry => ({ date: entry.client_created_at || entry.created_at, intensity: entry.intensity }))
  return <div className="space-y-5"><Card><h4 className="font-medium mb-3">Mood intensity · current page</h4><div className="h-64"><ResponsiveContainer width="100%" height="100%"><LineChart data={chart}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis dataKey="date" tick={{ fill: "var(--muted-foreground)" }} tickFormatter={value => new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" })} minTickGap={30} /><YAxis domain={[0, 10]} tick={{ fill: "var(--muted-foreground)" }} /><Tooltip contentStyle={{ background: "var(--card)", borderColor: "var(--border)", color: "var(--foreground)" }} /><Line isAnimationActive={false} dataKey="intensity" name="Intensity (0–10)" stroke="var(--chart-1)" connectNulls={false} /></LineChart></ResponsiveContainer></div></Card><div className="grid gap-4 lg:grid-cols-2">{(["triggers", "coping_strategies"] as const).map(field => { const data = frequencies(entries, field); return <Card key={field}><h4 className="font-medium mb-3">{field === "triggers" ? "Top triggers" : "Coping usage"} · current page</h4>{!data.length ? <Empty>No {field === "triggers" ? "triggers" : "coping strategies"} recorded on this page.</Empty> : <div className="h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={data} layout="vertical"><XAxis type="number" allowDecimals={false} tick={{ fill: "var(--muted-foreground)" }} /><YAxis type="category" dataKey="name" width={110} tick={{ fill: "var(--muted-foreground)" }} /><Tooltip contentStyle={{ background: "var(--card)", borderColor: "var(--border)", color: "var(--foreground)" }} /><Bar isAnimationActive={false} dataKey="count" name="Check-ins" fill="var(--chart-2)" /></BarChart></ResponsiveContainer></div>}</Card> })}</div></div>
}

function Notes({ path, body, setBody }: { path: string; body: string; setBody: (value: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)
  async function save(event: React.FormEvent) {
    event.preventDefault(); setBusy(true)
    try { await api(path, { method: "POST", body: JSON.stringify({ body }) }); setBody(""); setRevision(n => n + 1); toast.success("Note saved.") }
    catch (err) { toast.error((err as Error).message) } finally { setBusy(false) }
  }
  async function remove(id: number) {
    if (!window.confirm("Delete this provider note?")) return
    setBusy(true)
    try { await api(`${path}/${id}`, { method: "DELETE" }); setRevision(n => n + 1); toast.success("Note deleted.") }
    catch (err) { toast.error((err as Error).message) } finally { setBusy(false) }
  }
  return <div className="space-y-5"><form onSubmit={save} className="space-y-3"><label htmlFor="provider-note" className="font-medium">New provider note</label><Textarea id="provider-note" value={body} onChange={event => setBody(event.target.value)} required maxLength={5000} /><Button disabled={busy || !body.trim()}>Save note</Button></form><DataList<Note> path={path} revision={revision} empty="No provider notes yet." render={note => <Card><p className="whitespace-pre-wrap break-words">{note.body}</p><div className="flex items-center justify-between mt-3"><span className="text-xs text-muted-foreground">{date(note.created_at)}</span><Button variant="outline" disabled={busy} onClick={() => remove(note.id)}>Delete</Button></div></Card>} /></div>
}

function Assignments({ path }: { path: string }) {
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState(false)
  const [selected, setSelected] = useState<number | null>(null)
  const [notes, setNotes] = useState("")
  async function assign(event: React.FormEvent) {
    event.preventDefault(); setBusy(true)
    try { await api(path, { method: "POST", body: JSON.stringify({ resource_id: selected, notes }) }); setRevision(n => n + 1); setSelected(null); setNotes(""); toast.success("Resource assigned.") }
    catch (err) { toast.error((err as Error).message) } finally { setBusy(false) }
  }
  async function remove(id: number) {
    if (!window.confirm("Remove this resource assignment?")) return
    setBusy(true)
    try { await api(`${path}/${id}`, { method: "DELETE" }); setRevision(n => n + 1) }
    catch (err) { toast.error((err as Error).message) } finally { setBusy(false) }
  }
  return <div className="space-y-6"><section><h3 className="text-lg font-semibold mb-3">Assigned resources</h3><DataList<Assignment> path={path} revision={revision} empty="No resources assigned to this patient yet." render={assignment => <Card><h4 className="font-semibold">{assignment.resource.title}</h4><Badge className="my-2" variant="secondary">{assignment.status}</Badge><p className="text-sm whitespace-pre-wrap">{assignment.notes}</p><p className="text-xs text-muted-foreground mt-2">Assigned {date(assignment.assigned_at)}</p><Button className="mt-3" variant="outline" disabled={busy} onClick={() => remove(assignment.id)}>Remove assignment</Button></Card>} /></section><section><h3 className="text-lg font-semibold mb-3">Assign from your library</h3><DataList<Resource> path="resources" empty="Your library is empty. Add a resource in Resources first." render={resource => <Card><div className="flex items-center justify-between gap-3"><div><h4 className="font-medium">{resource.title}</h4><p className="text-sm text-muted-foreground">{resource.type}</p></div><Button variant={selected === resource.id ? "default" : "outline"} onClick={() => setSelected(resource.id)} disabled={busy}>Select</Button></div></Card>} />{selected && <form onSubmit={assign} className="mt-4 space-y-3"><label htmlFor="assignment-notes">Patient guidance (optional)</label><Textarea id="assignment-notes" value={notes} onChange={event => setNotes(event.target.value)} maxLength={5000} /><Button disabled={busy}>{busy ? "Assigning…" : "Assign selected resource"}</Button></form>}</section></div>
}



