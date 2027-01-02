"use client"

import { useEffect, useState } from "react"
import { LayoutDashboard, MessageCircle, Users, BookOpen, FileText, Settings, Shield, LogOut, ClipboardCheck, CircleAlert, Moon, Search, UserRoundPlus, type LucideIcon } from "lucide-react"
import { toast } from "sonner"
import { api, Provider, freshNavigation, type Client, type Conversation } from "@/lib/provider-api"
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
type Counts = { patients: number; attention: number; quiet: number; unread: number }

// Sidebar counts. A failure (for example an unverified provider) only hides the numbers.
function NavCounts({ onCounts }: { onCounts: (counts: Counts) => void }) {
  const clients = useData<Client[]>("clients", { retainOnReload: true })
  const threads = useData<Conversation[]>("conversations", { retainOnReload: true })
  useEffect(() => {
    const list = Array.isArray(clients.data) ? clients.data : []
    onCounts({
      patients: list.length,
      attention: list.filter(c => c.mood_summary?.priority.status === "high" || c.mood_summary?.priority.status === "moderate").length,
      quiet: list.filter(c => c.mood_summary?.priority.status === "no_checkins").length,
      unread: (Array.isArray(threads.data) ? threads.data : []).reduce((total, thread) => total + thread.unread, 0),
    })
  }, [clients.data, threads.data, onCounts])
  return null
}

export function ProviderDashboard({ expires }: { expires: number }) {
  const profile = useData<{ data: { provider: Provider } }>("me")
  const [view, setView] = useState<View>("Overview")
  const [patient, setPatient] = useState<number | null>(null)
  const [filter, setFilter] = useState<RosterFilter>("all")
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
  function go(next: View, nextFilter: RosterFilter = "all") { setView(next); setPatient(null); setFilter(nextFilter); setConnecting(0) }
  const openPatient = (id: number) => { setPatient(id); setView("Patients"); setSearching(false) }

  function item(name: View, label: string, Icon: LucideIcon, extra?: { count?: number; dot?: boolean; filter?: RosterFilter }) {
    const active = view === name && !patient && filter === (extra?.filter ?? "all") || Boolean(patient) && name === "Patients" && view === "Patients" && !extra?.filter
    return <Button key={label} variant="ghost" aria-label={label} title={label} aria-current={active ? "page" : undefined} onClick={() => go(name, extra?.filter)}>
      <i className="provider-nav-icon"><Icon className="size-4" aria-hidden="true" /></i><span>{label}</span>
      {extra?.count !== undefined && <span className="provider-nav-count">{extra.count}</span>}
      {extra?.dot && <span className="provider-nav-dot" role="img" aria-label="Unread messages" />}
    </Button>
  }
  const nav = <nav aria-label="Main navigation">
    <div className="space-y-1">{item("Overview", "Overview", LayoutDashboard)}{item("Messages", "Messages", MessageCircle, { dot: Boolean(counts?.unread) })}{item("Shared assessment results", "Assessments", ClipboardCheck)}</div>
    <div className="space-y-1"><p className="workspace-nav-label">Patients</p>{item("Patients", "All patients", Users, { count: counts?.patients })}<div className="provider-nav-sub">{item("Patients", "Need attention", CircleAlert, { count: counts?.attention, filter: "attention" })}{item("Patients", "Gone quiet", Moon, { count: counts?.quiet, filter: "no_checkins" })}</div></div>
    <div className="space-y-1"><p className="workspace-nav-label">Practice</p>{item("Resources", "Resources", BookOpen)}{item("Reports", "Reports", FileText)}{item("Audit log", "Audit log", Shield)}{item("Settings", "Settings", Settings)}</div>
  </nav>
  const actions = <div className="workspace-topbar-provider">
    <Button variant="outline" aria-label="Find a patient" onClick={() => setSearching(true)}><Search className="size-4" aria-hidden="true" /><span className="label">Find a patient</span></Button>
    <Button aria-label="Connect patient" onClick={() => { go("Patients"); setConnecting(Date.now()) }}><UserRoundPlus className="size-4" aria-hidden="true" /><span className="label">Connect patient</span></Button>
  </div>
  const title = view === "Patient messages" ? "Messages" : view === "Shared assessment results" ? "Assessments" : view
  const greeting = provider?.name ? `Welcome back, ${provider.name.split(/\s+/)[0]}` : "Welcome back"

  return <div className="cozy-provider"><WorkspaceShell audience="Provider portal" context={patient && view === "Patients" ? "Patient" : title} name={provider?.name || "Provider account"} navigation={nav} actions={provider ? actions : undefined} accountAction={<Button variant="ghost" onClick={logout} disabled={signingOut} aria-label={signingOut ? "Signing out..." : "Sign out"} title="Sign out"><LogOut className="size-4" /></Button>}>
      {!(patient && view === "Patients") && <header className="dashboard-page-heading mb-6"><h1>{view === "Overview" ? greeting : title}</h1></header>}
      {profile.loading ? <Loading /> : profile.error ? <Failure error={profile.error} retry={profile.reload} /> : provider && <ConsentNotice key={provider.id} ownerId={provider.id}>
        <NavCounts key={view} onCounts={setCounts} />
        {searching && <PatientSearch select={openPatient} close={() => setSearching(false)} />}
        {view === "Overview" && <ProviderOverview navigate={destination => go(destination)} openPatient={openPatient} />}
        {view === "Patients" && (patient
          ? <PatientView key={patient} id={patient} back={() => setPatient(null)} message={() => setView("Patient messages")} />
          : <PatientRoster key={`${filter}-${connecting}`} select={openPatient} email={provider.email} allowConnection startConnecting={connecting > 0} initialFilter={filter} title="Patient directory" />)}
        {view === "Messages" && <Messages onOpenPatient={openPatient} />}
        {view === "Patient messages" && <Messages userId={patient ?? undefined} onOpenPatient={openPatient} />}
        {view === "Resources" && <ResourceLibrary />}
        {view === "Reports" && <Reports />}
        {view === "Shared assessment results" && <QuizInbox />}
        {view === "Audit log" && <AuditLog />}
        {view === "Settings" && <ProviderSettings provider={provider} saved={profile.reload} />}
      </ConsentNotice>}
  </WorkspaceShell></div>
}
