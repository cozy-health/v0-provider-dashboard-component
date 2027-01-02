"use client"
import { ProviderAppearance } from "./appearance"
import { providerFetch, assertProviderResponse } from "@/lib/provider-api"


import { BookOpen, Plus, ArrowUpRight, FileText, ShieldCheck, Pencil, Trash2, UserRound, Paintbrush } from "lucide-react"
import { useState } from "react"
import { WorkspaceSection } from "@/components/workspace/workspace-section"
import { toast } from "sonner"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { api, Provider, Resource, Report, AccessLog, freshNavigation, type Client } from "@/lib/provider-api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Card, DataList, date, useData } from "./data-list"

export function ProviderSettings({ provider, saved }: { provider: Provider; saved: () => void }) {
  const [busy, setBusy] = useState(false)
  const [settingsSection, setSettingsSection] = useState("profile")
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true)
    try { await api("me", { method: "PATCH", body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) }); toast.success("Settings saved."); saved() }
    catch (err) { toast.error((err as Error).message) } finally { setBusy(false) }
  }
  return <div className="settings-workspace"><nav aria-label="Settings sections" className="settings-section-navigation">{([{ key:'profile', label:'Profile & account', icon:UserRound },{ key:'appearance', label:'Appearance & layout', icon:Paintbrush },{ key:'security', label:'Sign-in & security', icon:ShieldCheck }] as const).map(({key,label,icon:Icon}) => <button type="button" aria-pressed={settingsSection===key} key={key} onClick={() => setSettingsSection(key)}><Icon size={17} />{label}</button>)}</nav><div className="min-w-0"><div hidden={settingsSection !== 'appearance'}><section className="workspace-panel workspace-section-body"><ProviderAppearance /></section></div><div hidden={settingsSection !== 'security'}><WorkspaceSection title="Sign-in & security" description="Manage the protection on your provider account."><div className="settings-security-note"><ShieldCheck size={28} /><div><h3>Keep your workspace protected</h3><p>Review your sign-in controls and trusted devices in your existing security settings.</p></div></div><a href="/provider/security" className="workspace-text-link mt-5">Manage sign-in protection →</a></WorkspaceSection></div><div hidden={settingsSection !== 'profile'}><div className="workspace-settings-grid">
    <WorkspaceSection title="Professional profile" description="Keep your name, practice and report timezone up to date.">
      <form onSubmit={save} className="space-y-6">
        <fieldset disabled={busy} className="grid gap-5 sm:grid-cols-2">
          <label className="workspace-field">Name<Input name="name" defaultValue={provider.name} required maxLength={120} autoComplete="name" /></label>
          <label className="workspace-field">Practice<Input name="practice" defaultValue={provider.practice || ""} maxLength={255} autoComplete="organization" /></label>
          <label className="workspace-field">Timezone<Input name="timezone" aria-label="Timezone" aria-describedby="provider-timezone-hint" defaultValue={provider.timezone || "UTC"} required placeholder="Africa/Lagos" /><span id="provider-timezone-hint" className="workspace-field-hint">Used for monthly reports. Enter an IANA timezone, such as Africa/Lagos.</span></label>
          <label className="workspace-field">Registered email<Input aria-label="Registered email" aria-describedby="provider-email-hint" value={provider.email} readOnly autoComplete="email" /><span id="provider-email-hint" className="workspace-field-hint">Your registered sign-in address is read-only.</span></label>
        </fieldset>
        <div className="workspace-form-actions"><p className="text-xs text-muted-foreground">Changes apply to your provider profile.</p><Button disabled={busy}>{busy ? "Saving…" : "Save settings"}</Button></div>
      </form>
    </WorkspaceSection>
    <aside className="space-y-5">
      <WorkspaceSection title="Email verification" description="Email ownership is the verification required for your provider account."><dl className="workspace-details"><div><dt>Registered email</dt><dd>{provider.email}</dd></div><div><dt>Email status</dt><dd><Badge variant="secondary">{provider.is_verified ? "Email verified" : "Email verification required"}</Badge></dd></div></dl></WorkspaceSection>
      <WorkspaceSection title="Sign-in protection" description="Review your account’s existing security controls."><a href="/provider/security" className="workspace-text-link">Manage sign-in protection →</a></WorkspaceSection>
    </aside>
  </div></div></div></div>
}

export function ResourceLibrary() {
  const [revision, setRevision] = useState(0)
  const [editing, setEditing] = useState<Resource | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [assigning, setAssigning] = useState<Resource | null>(null)
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true)
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    const payload = { ...fields, duration_minutes: fields.duration_minutes ? Number(fields.duration_minutes) : null, url: fields.url || null, description: fields.description || null }
    try { await api(editing ? `resources/${editing.id}` : "resources", { method: editing ? "PATCH" : "POST", body: JSON.stringify(payload) }); setRevision(n => n + 1); setShowForm(false); setEditing(null); toast.success("Resource saved.") }
    catch (err) { toast.error((err as Error).message) } finally { setBusy(false) }
  }
  async function remove(resource: Resource) {
    if (!window.confirm(`Delete “${resource.title}” and its patient assignments?`)) return
    setBusy(true)
    try { await api(`resources/${resource.id}`, { method: "DELETE" }); setRevision(n => n + 1); toast.success("Resource deleted.") }
    catch (err) { toast.error((err as Error).message) } finally { setBusy(false) }
  }
  return <div className="space-y-6">
    <div className="flex justify-end"><Button onClick={() => { setEditing(null); setShowForm(true) }} disabled={busy}><Plus size={16} aria-hidden="true" />Add resource</Button></div>
    <div className="min-w-0 space-y-6">
      {showForm && <Card><div className="mb-6 flex items-center gap-3 border-b pb-5"><span className="workspace-stat-icon"><Pencil size={18} aria-hidden="true" /></span><div><h2 className="text-lg font-semibold">{editing ? "Edit resource" : "New resource"}</h2><p className="mt-1 text-xs text-muted-foreground">Add the details patients need to use this resource.</p></div></div>
        <form key={editing?.id || "new"} onSubmit={save} className="space-y-5"><fieldset disabled={busy} className="space-y-5">
          <label className="block text-sm font-medium">Title<Input className="mt-2" name="title" defaultValue={editing?.title} required maxLength={255} /></label>
          <div className="grid gap-5 sm:grid-cols-2"><label className="block text-sm font-medium">Type<select name="type" defaultValue={editing?.type || "article"} className="mt-2 block w-full rounded-lg border bg-background px-3">{[...new Set(["article", "video", "meditation", "exercise", ...(editing ? [editing.type] : [])])].map(type => <option key={type}>{type}</option>)}</select></label><label className="block text-sm font-medium">Duration in minutes (optional)<Input className="mt-2" name="duration_minutes" type="number" min={1} max={10080} defaultValue={editing?.duration_minutes || ""} /></label></div>
          <label className="block text-sm font-medium">Description<Textarea className="mt-2" name="description" maxLength={10000} defaultValue={editing?.description || ""} /></label>
          <label className="block text-sm font-medium">Resource URL (optional)<Input className="mt-2" name="url" type="url" pattern="https?://.*" maxLength={255} defaultValue={editing?.url || ""} /></label>
        </fieldset><div className="flex flex-wrap justify-end gap-3 border-t pt-5"><Button type="button" variant="outline" disabled={busy} onClick={() => setShowForm(false)}>Cancel</Button><Button disabled={busy}>{busy ? "Saving…" : "Save resource"}</Button></div></form>
      </Card>}
      <DataList<Resource> path="resources" revision={revision} layout="grid" empty={<><span className="workspace-empty-symbol mx-auto"><BookOpen size={28} aria-hidden="true" /></span><span className="block text-lg font-semibold text-foreground">Build your resource library</span><span className="mt-3 block">Add your first article, video, meditation or exercise using Add resource above.</span></>} render={resource => <div className="provider-card provider-resource">
        <div className="provider-card-head"><i className="provider-nav-icon" data-tone={tones[resource.type] ?? "blue"}><FileText size={14} aria-hidden="true" /></i><h2>{resource.title}</h2></div>
        <p className="provider-sub capitalize">{resource.type}{resource.duration_minutes ? ` · ${resource.duration_minutes} min` : ""}</p>
        {resource.description && <p className="whitespace-pre-wrap break-words">{resource.description}</p>}
        <div className="actions"><Button size="sm" onClick={() => setAssigning(resource)}>Assign</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => { setEditing(resource); setShowForm(true) }}>Edit</Button>
          {resource.url && /^https?:\/\//i.test(resource.url) && <a href={resource.url} target="_blank" rel="noopener noreferrer" aria-label="Open resource" title="Open resource"><ArrowUpRight size={15} aria-hidden="true" /></a>}
          <Button size="icon" variant="ghost" aria-label="Delete" title="Delete" disabled={busy} onClick={() => remove(resource)}><Trash2 size={14} aria-hidden="true" /></Button></div>
      </div>} />
    </div>
    {assigning && <AssignDialog resource={assigning} close={() => setAssigning(null)} />}
  </div>
}

const tones: Record<string, string> = { article: "orange", video: "blue", meditation: "dark", exercise: "green" }

function AssignDialog({ resource, close }: { resource: Resource; close: () => void }) {
  const clients = useData<Client[]>("clients")
  const [busy, setBusy] = useState(false)
  async function assign(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true)
    const id = new FormData(event.currentTarget).get("user_id")
    try { await api(`clients/${id}/resources`, { method: "POST", body: JSON.stringify({ resource_id: resource.id, notes: "" }) }); toast.success("Resource assigned."); close() }
    catch (err) { toast.error((err as Error).message); setBusy(false) }
  }
  return <Dialog open onOpenChange={open => { if (!open) close() }}><DialogContent className="cozy-provider"><DialogHeader><DialogTitle>Assign {resource.title}</DialogTitle><DialogDescription>The patient sees it in their app.</DialogDescription></DialogHeader>
    <form onSubmit={assign} className="space-y-4">
      <label className="workspace-field">Patient<select name="user_id" required defaultValue="" className="min-h-10 rounded-md border bg-background px-3 text-sm"><option value="" disabled>Choose a patient</option>{(Array.isArray(clients.data) ? clients.data : []).map(client => <option key={client.user_id} value={client.user_id}>{client.name} · #{client.user_id}</option>)}</select></label>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={close}>Cancel</Button><Button disabled={busy}>{busy ? "Assigning…" : "Assign resource"}</Button></div>
    </form>
  </DialogContent></Dialog>
}

export function DownloadButton({ id }: { id: number }) {
  const [busy, setBusy] = useState(false)
  async function download() {
    setBusy(true)
    try {
      const response = await providerFetch(`reports/${id}/pdf`)
      if (!response.ok) { if (response.status === 401) freshNavigation("/login?expired=1"); const data = await response.json(); throw new Error(data.message || "Download failed.") }
      const blob = await response.blob()
      assertProviderResponse(response)
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a"); link.href = url; link.download = `provider-report-${id}.pdf`; document.body.append(link); link.click(); link.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) { toast.error((err as Error).message) } finally { setBusy(false) }
  }
  return <Button variant="outline" onClick={download} disabled={busy}>{busy ? "Downloading…" : "Download PDF"}</Button>
}
// Patients are named where the provider is still connected; otherwise only the number remains.
function usePatientName() {
  const { data } = useData<Client[]>("clients")
  return (id: number) => { const found = data?.find(client => client.user_id === id); return found ? `${found.name} · #${id}` : `Patient #${id}` }
}

export function Reports() {
  const patient = usePatientName()
  const clients = useData<Client[]>("clients")
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)
  const today = new Date()
  const month = (at: Date) => `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}`
  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true)
    const fields = new FormData(event.currentTarget)
    const [year, number] = String(fields.get("month")).split("-").map(Number)
    const from = `${fields.get("month")}-01`
    const last = new Date(year ?? 0, number ?? 0, 0)
    const to = `${month(last < today ? last : today)}-${String((last < today ? last : today).getDate()).padStart(2, "0")}`
    try { await api("reports", { method: "POST", body: JSON.stringify({ user_id: Number(fields.get("user_id")), from, to }) }); setRevision(n => n + 1); toast.success("Report created.") }
    catch (err) { toast.error((err as Error).message) } finally { setBusy(false) }
  }
  return <div className="provider-reports">
    <section className="provider-card">
      <div className="provider-card-head"><i className="provider-nav-icon" data-tone="orange"><FileText size={14} aria-hidden="true" /></i><h2>New report</h2></div>
      <form onSubmit={create} className="space-y-3">
        <label className="workspace-field">Patient<select name="user_id" required defaultValue="" className="min-h-10 rounded-md border bg-background px-3 text-sm"><option value="" disabled>Choose a patient</option>{(Array.isArray(clients.data) ? clients.data : []).map(client => <option key={client.user_id} value={client.user_id}>{client.name} · #{client.user_id}</option>)}</select></label>
        <label className="workspace-field">Month<Input name="month" type="month" required max={month(today)} defaultValue={month(new Date(today.getFullYear(), today.getMonth() - 1, 1))} /></label>
        <Button className="w-full" disabled={busy}>{busy ? "Creating…" : "Create report"}</Button>
      </form>
      <p className="provider-sub mt-3">Downloads follow what the patient shares now.</p>
    </section>
    <section className="provider-card provider-report-list">
      <div className="provider-card-head"><h2>Your reports</h2></div>
      <DataList<Report> path="reports" revision={revision} layout="rows" empty="No reports generated yet." render={report => <article className="provider-report-row">
        <h3>{patient(report.user_id)}</h3><p>{report.period_start.slice(0, 10)} to {report.period_end.slice(0, 10)}</p><time>{new Date(report.generated_at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</time><DownloadButton id={report.id} />
      </article>} />
    </section>
  </div>
}

const actions = [["view", "Viewed"], ["list", "Listed"], ["create", "Created"], ["update", "Changed"], ["delete", "Deleted"], ["download", "Downloaded"]] as const
const records = [["overview", "Overview"], ["client", "Patient"], ["mood", "Mood check-ins"], ["mood_insight", "Mood summary"], ["journal", "Journal summaries"], ["journal_share", "Journal copy"], ["quiz", "Assessment"], ["note", "Note"], ["message", "Messages"], ["assignment", "Resource assignment"], ["resource", "Resource"], ["report", "Report"], ["consent", "Sharing choices"]] as const
const word = (list: readonly (readonly [string, string])[], value: string) => list.find(([key]) => key === value)?.[1] ?? value.replaceAll("_", " ")

export function AuditLog() {
  const [filter, setFilter] = useState("")
  const [from, setFrom] = useState("")
  const patient = usePatientName()
  function apply(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const params = new URLSearchParams()
    for (const [key, value] of new FormData(event.currentTarget)) if (value) params.set(key, String(value))
    setFilter(params.toString())
  }
  return <div className="provider-card provider-audit">
    <form onSubmit={apply} className="provider-audit-filter">
      <label className="workspace-field">From<Input name="from" type="date" value={from} onChange={event => setFrom(event.target.value)} /></label><label className="workspace-field">To<Input name="to" type="date" min={from || undefined} /></label>
      <label className="workspace-field">Action<select name="action" aria-label="Action" className="min-h-10 rounded-md border bg-background px-3 text-sm"><option value="">All actions</option>{actions.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label className="workspace-field">Record<select name="resource_type" aria-label="Record" className="min-h-10 rounded-md border bg-background px-3 text-sm"><option value="">All records</option>{records.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <div className="go"><Button type="reset" variant="ghost" onClick={() => { setFrom(""); setFilter("") }}>Clear</Button><Button>Apply</Button></div>
    </form>
    <div className="provider-audit-row head" aria-hidden="true"><span>When</span><span>Action</span><span>Record</span><span>Patient</span></div>
    <DataList<AccessLog> key={filter} layout="rows" path={`access-log${filter ? `?${filter}` : ""}`} empty="No audit entries match this view." render={entry => <article className="provider-audit-row">
      <time>{date(entry.created_at)}</time><h2>{word(actions, entry.action)}</h2><p>{word(records, entry.resource_type)}</p><p>{entry.user_id ? patient(entry.user_id) : "Your account"}</p>
    </article>} />
    <p className="provider-sub">Older entries stay visible after a patient stops sharing.</p>
  </div>
}
