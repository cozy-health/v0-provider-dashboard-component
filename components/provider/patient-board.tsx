"use client"

import { CircleAlert, Eye, Check, Moon, Calendar, User, List, Columns2 } from "lucide-react"
import { type Client, type Conversation } from "@/lib/provider-api"
import { date } from "./data-list"
import { MoodFace } from "./mood-face"
import { patientState, stateLabels, stateTones, weekHeadline, type PatientState } from "./patient-state"

export type PatientLayout = "list" | "board"

const columns: { title: string; icon: typeof Eye; states: PatientState[] }[] = [
  { title: "Needs attention", icon: CircleAlert, states: ["high", "moderate"] },
  { title: "Keep an eye", icon: Eye, states: ["low"] },
  { title: "Steady", icon: Check, states: ["no_negative"] },
  { title: "Gone quiet or not shared", icon: Moon, states: ["no_checkins", "sharing_off"] },
]

export function when(value: string | null) {
  if (!value) return "No check-in yet"
  const at = new Date(value), now = new Date()
  const days = Math.round((new Date(now.toDateString()).getTime() - new Date(at.toDateString()).getTime()) / 86400000)
  const time = at.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
  return days === 0 ? `Today ${time}` : days === 1 ? `Yesterday ${time}` : at.toLocaleDateString(undefined, { day: "numeric", month: "short" })
}

export function LayoutSwitch({ value, change }: { value: PatientLayout; change: (value: PatientLayout) => void }) {
  return <>
    <button type="button" aria-pressed={value === "list"} onClick={() => change("list")}><List size={16} aria-hidden="true" />List</button>
    <button type="button" aria-pressed={value === "board"} onClick={() => change("board")}><Columns2 size={16} aria-hidden="true" />Follow-up board</button>
  </>
}

function PatientCard({ client, unread, select }: { client: Client; unread: number; select: (id: number) => void }) {
  const state = patientState(client), summary = client.mood_summary
  const logged = summary?.days?.filter(day => day.check_ins > 0).length
  return <article className="provider-patient">
    <span className="top"><span className="id"><User size={13} aria-hidden="true" />Patient #{client.user_id}</span><span className="provider-pill" data-tone={stateTones[state]}>{stateLabels[state]}</span></span>
    <div className="who">{summary?.latest_mood ? <MoodFace mood={summary.latest_mood} size={30} /> : <span className="provider-initial" aria-hidden="true">{client.name.slice(0, 1).toUpperCase()}</span>}<h4>{client.name}</h4></div>
    <b>{weekHeadline(client)}</b>
    {logged !== undefined && <span className="provider-sub">Checked in {logged} of 7 days</span>}
    <span className="foot"><span><Calendar size={13} aria-hidden="true" />{summary ? when(summary.latest_check_in) : `Linked ${date(client.linked_at)}`}</span><span>{unread ? `${unread} unread` : "No new message"}</span></span>
    <button type="button" className="open" aria-label={`Open ${client.name}`} onClick={() => select(client.user_id)} />
  </article>
}

export function PatientBoard({ clients, conversations, select }: { clients: Client[]; conversations: Conversation[]; select: (id: number) => void }) {
  return <div className="provider-list provider-board">{columns.map(column => {
    const here = clients.filter(client => column.states.includes(patientState(client)))
    const Icon = column.icon
    return <section className="provider-tray" key={column.title} aria-label={column.title} data-wide={column.states.includes("sharing_off")}>
      <h3><Icon size={16} aria-hidden="true" />{column.title}<span>{here.length}</span></h3>
      <div>{here.map(client => <PatientCard key={client.user_id} client={client} unread={conversations.find(thread => thread.user_id === client.user_id)?.unread ?? 0} select={select} />)}
        {!here.length && <p className="provider-sub">No one here.</p>}</div>
    </section>
  })}</div>
}
