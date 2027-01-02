"use client"

import { useEffect, useState, type ReactNode } from "react"
import { CareTrendChart } from "./care-trend-chart"
import { type InsightBucket, type InsightPeriodKey, type Mood, type MoodInsights as MoodInsightsData } from "@/lib/provider-api"
import { MoodFace, moodName } from "./mood-face"
import { Button } from "@/components/ui/button"
import { Card, DataList, Empty, Failure, Loading, date, useData } from "./data-list"

const periods: { key: InsightPeriodKey; label: string }[] = [{ key: "week", label: "Week" }, { key: "month", label: "This month" }, { key: "year", label: "This year" }]

export function MoodInsights({ userId, enabled, sharedPanel }: { userId: number; enabled: boolean; sharedPanel?: ReactNode }) {
  const [period, setPeriod] = useState<InsightPeriodKey>("week")
  const [selected, setSelected] = useState<InsightBucket | null>(null)
  useEffect(() => setSelected(null), [period])
  if (!enabled) return <div className="space-y-4"><Empty>Mood sharing is off. No priority, summary, dates, or mood-derived information is available.</Empty>{sharedPanel}</div>
  return <MoodInsightsPeriod userId={userId} period={period} setPeriod={setPeriod} selected={selected} setSelected={setSelected} sharedPanel={sharedPanel} />
}

function DayCards({ buckets, selected, select }: { buckets: InsightBucket[]; selected: InsightBucket | null; select: (bucket: InsightBucket) => void }) {
  return <div className="provider-days">{buckets.map(bucket => {
    const day = new Date(`${bucket.start}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric" })
    const more = bucket.check_ins - 1
    return <button type="button" key={bucket.key} className="provider-day" disabled={!bucket.check_ins} aria-pressed={selected?.key === bucket.key} onClick={() => select(bucket)}>
      <span className="when">{day}</span>
      {bucket.check_ins ? <>
        <MoodFace mood={bucket.latest_mood} size={56} />
        <b>{bucket.latest_mood ? moodName(bucket.latest_mood) : `${bucket.check_ins} ${bucket.check_ins === 1 ? "check-in" : "check-ins"}`}</b>
        <small>{bucket.latest_intensity != null ? `${bucket.latest_intensity} of 10` : "No strength"}{more > 0 ? ` · +${more}` : ""}</small>
      </> : <><span className="none" aria-hidden="true" /><small>No check-in</small></>}
    </button>
  })}</div>
}

function MoodInsightsPeriod({ userId, period, setPeriod, selected, setSelected, sharedPanel }: { userId: number; period: InsightPeriodKey; setPeriod: (period: InsightPeriodKey) => void; selected: InsightBucket | null; setSelected: (bucket: InsightBucket | null) => void; sharedPanel?: ReactNode }) {
  const { data: response, error, loading, reload } = useData<{ data: MoodInsightsData }>(`clients/${userId}/insights?period=${period}`)
  if (loading) return <Loading />
  if (error) return <Failure error={error} retry={reload} />
  if (!response) return <Failure error="Patient insights are unavailable." retry={reload} />
  const data = response.data
  return <div className="space-y-4">
    <section className="provider-card" aria-label="Mood">
      <div className="provider-card-head mb-3"><h3 className="!text-sm !font-semibold text-foreground">{period === "week" ? "Last 7 days" : data.period.label}</h3>
        <div className="provider-switch" role="group" aria-label="Insight period">{periods.map(option => <button type="button" key={option.key} aria-pressed={period === option.key} onClick={() => setPeriod(option.key)}>{option.label}</button>)}</div></div>
      {period === "week" ? <DayCards buckets={data.buckets} selected={selected} select={setSelected} /> : !data.coverage.check_ins ? <Empty>No shared mood check-ins were recorded in this period.</Empty> : <>
        <CareTrendChart buckets={data.buckets} metric="average_intensity" select={setSelected} />
        <p className="care-chart-note">Intensity describes the strength of a feeling, not whether it is positive or negative.</p>
        <BucketTable buckets={data.buckets} select={setSelected} />
      </>}
      <p className="provider-sub mt-3">{data.current_priority.explanation} {data.period.timezone}.</p>
    </section>
    {selected && <BucketRecords userId={userId} bucket={selected} close={() => setSelected(null)} />}
    <div className="provider-three">
      <Distribution title="Common triggers" rows={data.triggers} />
      <Distribution title="What helped" rows={data.coping_strategies} />
      {sharedPanel}
    </div>
  </div>
}

function Distribution({ title, rows }: { title: string; rows: { name: string; count: number }[] }) {
  return <section className="provider-card" aria-label={title}><div className="provider-card-head"><h3>{title}</h3></div>{rows.length ? <ul className="provider-counts">{rows.map(row => <li key={row.name}><span className="capitalize">{row.name}</span><span className="tabular-nums text-muted-foreground">{row.count}</span></li>)}</ul> : <p className="provider-sub mt-3">Nothing recorded.</p>}</section>
}

function BucketTable({ buckets, select }: { buckets: InsightBucket[]; select: (bucket: InsightBucket) => void }) {
  return <Card><h4 className="mb-3 font-medium">Period data</h4><div className="relative overflow-x-auto"><table className="w-full min-w-[46rem] text-left text-sm"><thead><tr className="border-b"><th className="p-2">Period</th><th className="p-2">Check-ins</th><th className="p-2">Negative</th><th className="p-2">Positive</th><th className="p-2">Neutral</th><th className="p-2">Unclassified</th><th className="p-2">Intensity</th><th className="p-2"><span className="sr-only">Action</span></th></tr></thead><tbody>{buckets.map(bucket => <tr key={bucket.key} className="border-b last:border-0"><td className="p-2">{bucket.label}</td><td className="p-2">{bucket.check_ins}</td><td className="p-2">{bucket.negative}</td><td className="p-2">{bucket.positive}</td><td className="p-2">{bucket.neutral}</td><td className="p-2">{bucket.unclassified}</td><td className="p-2">{bucket.average_intensity ?? "—"}</td><td className="p-2"><Button variant="outline" size="sm" disabled={!bucket.check_ins} onClick={() => select(bucket)}>Inspect {bucket.label}</Button></td></tr>)}</tbody></table></div></Card>
}

function BucketRecords({ userId, bucket, close }: { userId: number; bucket: InsightBucket; close: () => void }) {
  const path = `clients/${userId}/moods?from=${encodeURIComponent(bucket.start)}&to=${encodeURIComponent(bucket.end)}`
  return <section className="space-y-4" aria-labelledby="supporting-records"><div className="flex flex-wrap items-center justify-between gap-3"><div><h4 id="supporting-records" className="text-lg font-semibold">Supporting records · {bucket.label}</h4><p className="text-sm text-muted-foreground">{bucket.start} to {bucket.end}</p></div><Button variant="outline" onClick={close}>Back to summary</Button></div><DataList<Mood> path={path} empty="No supporting mood records are available." render={entry => <Card><div className="flex flex-wrap justify-between gap-2"><h5 className="flex items-center gap-2 font-medium"><MoodFace mood={entry.mood} size={32} label /><span>· Intensity {entry.intensity}/10</span></h5><span className="text-xs text-muted-foreground">{date(entry.client_created_at || entry.created_at)}</span></div><p className="mt-2 text-sm">Triggers: {[...(entry.triggers || []), ...(entry.custom_trigger ? [entry.custom_trigger] : [])].join(", ") || "None recorded"}</p><p className="mt-1 text-sm">Coping: {entry.coping_strategies?.join(", ") || "None recorded"}{entry.coping_helped && <span> · Feedback: {entry.coping_helped}</span>}</p></Card>} /></section>
}
