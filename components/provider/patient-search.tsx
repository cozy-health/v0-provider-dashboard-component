"use client"

import { useState } from "react"
import { type Client } from "@/lib/provider-api"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Failure, Loading, useData } from "./data-list"

export function PatientSearch({ select, close }: { select: (id: number) => void; close: () => void }) {
  const { data, error, loading, reload } = useData<Client[]>("clients")
  const [query, setQuery] = useState("")
  const needle = query.trim().toLowerCase()
  const found = (data ?? []).filter(client => client.name.toLowerCase().includes(needle) || String(client.user_id).includes(needle))
  return <Dialog open onOpenChange={open => { if (!open) close() }}><DialogContent className="sm:max-w-md">
    <DialogHeader><DialogTitle>Find a patient</DialogTitle><DialogDescription>Search by first name or patient number.</DialogDescription></DialogHeader>
    <Input autoFocus aria-label="Search patients" value={query} onChange={event => setQuery(event.target.value)} />
    {loading ? <Loading /> : error ? <Failure error={error} retry={reload} /> : <ul className="max-h-64 space-y-1 overflow-y-auto">
      {found.map(client => <li key={client.user_id}><button type="button" className="flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-left text-sm hover:bg-muted" onClick={() => select(client.user_id)}><span>{client.name}</span><span className="text-xs text-muted-foreground">#{client.user_id}</span></button></li>)}
      {!found.length && <li className="px-3 py-2 text-sm text-muted-foreground">No patient matches.</li>}
    </ul>}
  </DialogContent></Dialog>
}
