"use client"

import { useEffect, useState } from "react"
import { LayoutDashboard, MessageCircle, Users, BookOpen, FileText, Settings, Shield, LogOut, ClipboardCheck, CircleAlert, Moon, ChevronDown, Search, UserRoundPlus, type LucideIcon } from "lucide-react"
import { toast } from "sonner"
import { api, Provider, freshNavigation, type Client, type Conversation, type Page, type QuizShare } from "@/lib/provider-api"
import { Button } from "@/components/ui/button"
import { Failure, Loading, useData } from "./data-list"
import { PatientView } from "./patient-view"
import { ResourceLibrary, Reports, AuditLog, ProviderSettings } from "./portal-pages"
import { ConsentNotice } from "./consent-notice"
import { WorkspaceShell } from "@/components/workspace/workspace-shell"
import { QuizInbox } from "./quiz-inbox"

import { ProviderOverview } from "./overview"
import { Messages } from "./messages"
import { PatientRoster, type RosterFilter } from "./patient-roster"
import { PatientSearch } from "./patient-search"

type View = "Overview" | "Messages" | "Patients" | "Shared assessment results" | "Resources" | "Reports" | "Audit log" | "Settings" | "Patient messages"
type Counts = { patients: number; attention: number; quiet: number; waiting: number; unread: number; results: number }

// Sidebar counts. A failure (for example an unverified provider) only hides the numbers.
function NavCounts({ onCounts }: { onCounts: (counts: Counts) => void }) {
  const clients = useData<Client[]>("clients", { retainOnReload: true })
  const threads = useData<Conversation[]>("conversations", { retainOnReload: true })
  const shares = useData<Page<QuizShare>>("quiz-shares?page=1", { retainOnReload: true })
  useEffect(() => {
    const list = Array.isArray(clients.data) ? clients.data : []
    onCounts({
      patients: list.length,
      waiting: (Array.isArray(threads.data) ? threads.data : []).filter(t => t.needs_reply).length,
      attention: list.filter(c => c.mood_summary?.priority.status === "high" || c.mood_summary?.priority.status === "moderate").length,
      quiet: list.filter(c => c.mood_summary?.priority.status === "no_checkins").length,
      results: (Array.isArray(shares.data?.data) ? shares.data.data : []).filter(share => !share.read_at).length,
      unread: (Array.isArray(threads.data) ? threads.data : []).reduce((total, thread) => total + thread.unread, 0),
    })
  }, [clients.data, threads.data, shares.data, onCounts])
  return null
}

export function ProviderDashboard({ expires }: { expires: number }) {
  const profile = useData<{ data: { provider: Provider } }>("me")
  const [view, setView] = useState<View>("Overview")
  const [patient, setPatient] = useState<number | null>(null)
  const [filter, setFilter] = useState<RosterFilter>("all")
  const [folded, setFolded] = useState<string[]>([])
  const [patientName, setPatientName] = useState("")
  const [connecting, setConnecting] = useState(0)
  const [searching, setSearching] = useState(false)
  const [counts, setCounts] = useState<Counts | null>(null)
  const [signingOut, setSigningOut] = useState(false)
  useEffect(() => {
    const left = expires - Date.now()
    const warning = window.setTimeout(() => toast.warning("You will be signed out in 2 minutes. Save or send anything you are writing.", { duration: 120000 }), Math.max(0, left - 120000))
    const timer = window.setTimeout(() => freshNavigation("/login?expired=1"), Math.max(0, left))
    return () => { window.clearTimeout(warning); window.clearTimeout(timer) }
  }, [expires])
  async function logout() {
    setSigningOut(true)
    try { await api("auth/logout", { method: "POST", body: "{}" }); freshNavigation("/login") }
    catch (error) { toast.error((error as Error).message); setSigningOut(false) }
  }
  const provider = profile.data?.data.provider
  const ready = Boolean(provider)
  useEffect(() => {
    if (!ready) return
    const find = (event: KeyboardEvent) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") { event.preventDefault(); setSearching(true) } }
    window.addEventListener("keydown", find)
    return () => window.removeEventListener("keydown", find)
  }, [ready])
  function go(next: View, nextFilter: RosterFilter = "all") { setView(next); setPatient(null); setFilter(nextFilter); setConnecting(0) }
  const openPatient = (id: number) => { setPatient(id); setView("Patients"); setSearching(false) }

  type Extra = { count?: number; dot?: boolean; filter?: RosterFilter; tone?: string }
  function item(name: View, label: string, Icon: LucideIcon, extra?: Extra) {
    const active = view === name && (name !== "Patients" || (patient ? !extra?.filter : filter === (extra?.filter ?? "all")))
    return <Button key={label} variant="ghost" aria-label={label} title={label} aria-current={active ? "page" : undefined} onClick={() => go(name, extra?.filter)}>
      <i className="provider-nav-icon" data-tone={extra?.tone}><Icon className="size-4" aria-hidden="true" /></i><span>{label}</span>
      {extra?.count ? <span className="provider-nav-count">{extra.count}</span> : null}
      {extra?.dot && <span className="provider-nav-dot" role="img" aria-label="Unread messages" />}
    </Button>
  }
  function section(name: string, children: React.ReactNode) {
    const open = !folded.includes(name)
    return <div className="provider-nav-section">
      <button type="button" className="provider-nav-heading" aria-expanded={open} onClick={event => { event.stopPropagation(); setFolded(value => open ? [...value, name] : value.filter(item => item !== name)) }}>{name}<ChevronDown size={14} aria-hidden="true" /></button>
      {open && <div className="space-y-0.5">{children}</div>}
    </div>
  }
  const nav = <nav aria-label="Main navigation">
    <div className="space-y-0.5">{item("Overview", "Overview", LayoutDashboard)}{item("Messages", "Messages", MessageCircle, { dot: Boolean(counts?.unread) })}{item("Shared assessment results", "Assessments", ClipboardCheck, { count: counts?.results })}</div>
    {section("Patients", <>{item("Patients", "All patients", Users, { count: counts?.patients })}<div className="provider-nav-sub">{item("Patients", "Need attention", CircleAlert, { count: counts?.attention, filter: "attention" })}{item("Patients", "Gone quiet", Moon, { count: counts?.quiet, filter: "no_checkins" })}</div></>)}
    {section("Practice", <>{item("Resources", "Resources", BookOpen, { tone: "blue" })}{item("Reports", "Reports", FileText, { tone: "orange" })}{item("Audit log", "Audit log", Shield, { tone: "dark" })}{item("Settings", "Settings", Settings, { tone: "green" })}</>)}
  </nav>
  const actions = <div className="workspace-topbar-provider">
    <Button variant="outline" className="provider-search" aria-label="Find a patient" aria-keyshortcuts="Control+K Meta+K" title="Find a patient (Ctrl K)" onClick={() => setSearching(true)}><Search className="size-4" aria-hidden="true" /><span className="label">Find a patient</span></Button>
    <Button aria-label="Connect patient" onClick={() => { go("Patients"); setConnecting(Date.now()) }}><UserRoundPlus className="size-4" aria-hidden="true" /><span className="label">Connect patient</span></Button>
  </div>
  const title = view === "Patient messages" ? "Messages" : view === "Shared assessment results" ? "Assessments" : view
  const greeting = provider?.name ? `Welcome back, ${provider.name.split(/\s+/)[0]}` : "Welcome back"

  const context = patient && view === "Patients" ? patientName || "Patient" : title
  const waitingCount = counts?.waiting ?? 0
  const subtitles: Partial<Record<View, string>> = {
    Overview: `${new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}: who to follow up first`,
    Messages: waitingCount ? `${waitingCount} ${waitingCount === 1 ? "person is" : "people are"} waiting for a reply` : "Nobody is waiting for a reply",
    "Shared assessment results": "Results your patients chose to share", Resources: "Pick a resource, then choose who gets it",
    Reports: "Monthly summaries as PDF", "Audit log": "What was opened or changed, and when", Settings: "Your profile, appearance and sign-in",
  }
  const crumbs: Record<View, [LucideIcon, string]> = { Overview: [LayoutDashboard, "blue"], Messages: [MessageCircle, "blue"], "Patient messages": [MessageCircle, "blue"], Patients: [Users, "blue"], "Shared assessment results": [ClipboardCheck, "dark"], Resources: [BookOpen, "blue"], Reports: [FileText, "orange"], "Audit log": [Shield, "dark"], Settings: [Settings, "green"] }
  const [CrumbIcon, crumbTone] = crumbs[view]
  const trail = <>
    <i className="provider-nav-icon provider-crumb-home" data-tone="blue"><Users className="size-4" aria-hidden="true" /></i>
    <span className="hidden sm:inline">{provider?.practice || "Provider portal"}</span><span className="hidden sm:inline" aria-hidden="true">›</span>
    {patient && view === "Patients" && <><span className="hidden sm:inline">All patients</span><span className="hidden sm:inline" aria-hidden="true">›</span></>}
    <i className="provider-nav-icon provider-crumb-home" data-tone={crumbTone}><CrumbIcon className="size-4" aria-hidden="true" /></i><strong>{context}</strong>
  </>

  return <div className="cozy-provider"><WorkspaceShell audience="Provider portal" trail={trail} context={context} name={provider?.name || "Provider account"} navigation={nav} actions={provider ? actions : undefined} accountAction={<Button variant="ghost" onClick={logout} disabled={signingOut} aria-label={signingOut ? "Signing out..." : "Sign out"} title="Sign out"><LogOut className="size-4" /></Button>}>
      {!(patient && view === "Patients") && <header className="dashboard-page-heading mb-6"><h1>{view === "Overview" ? greeting : title}</h1>{subtitles[view] && <p className="provider-sub">{subtitles[view]}</p>}</header>}
      {profile.loading ? <Loading /> : profile.error ? <Failure error={profile.error} retry={profile.reload} /> : provider && <ConsentNotice key={provider.id} ownerId={provider.id}>
        <NavCounts key={view} onCounts={setCounts} />
        {searching && <PatientSearch select={openPatient} close={() => setSearching(false)} />}
        {view === "Overview" && <ProviderOverview navigate={destination => go(destination)} openPatient={openPatient} />}
        {view === "Patients" && (patient
          ? <PatientView key={patient} id={patient} back={() => { setPatient(null); setPatientName("") }} named={setPatientName} message={() => setView("Patient messages")} />
          : <PatientRoster key={`${filter}-${connecting}`} select={openPatient} email={provider.email} allowConnection startConnecting={connecting > 0} initialFilter={filter} title="Patient directory" />)}
        {view === "Messages" && <Messages onOpenPatient={openPatient} />}
        {view === "Patient messages" && <Messages userId={patient ?? undefined} onOpenPatient={openPatient} />}
        {view === "Resources" && <ResourceLibrary />}
        {view === "Reports" && <Reports />}
        {view === "Shared assessment results" && <QuizInbox openPatient={openPatient} message={id => { setPatient(id); setView("Patient messages") }} />}
        {view === "Audit log" && <AuditLog />}
        {view === "Settings" && <ProviderSettings provider={provider} saved={profile.reload} />}
      </ConsentNotice>}
  </WorkspaceShell></div>
}
