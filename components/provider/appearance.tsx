"use client"

import { Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import { defaultPreferences, useWorkspacePreferences, type Preferences } from "@/components/workspace/preferences"

const modes = [["light", "Light"], ["dark", "Dark"], ["system", "System"]] as const
const accents = [["blue", "Blue"], ["indigo", "Indigo"], ["violet", "Violet"], ["plum", "Plum"], ["teal", "Teal"]] as const

function Choice<T extends string | boolean>({ label, hint, value, options, pick }: { label: string; hint: string; value: T; options: readonly (readonly [T, string])[]; pick: (next: T) => void }) {
  return <fieldset className="provider-setting">
    <legend className="sr-only">{label}</legend>
    <div aria-hidden="true"><strong>{label}</strong><small>{hint}</small></div>
    <div className="provider-segment">{options.map(([key, name]) => <button type="button" key={String(key)} aria-pressed={value === key} onClick={() => pick(key)}>{name}</button>)}</div>
  </fieldset>
}

export function ProviderAppearance() {
  const { value, loading, saving, error, update, reload } = useWorkspacePreferences()
  const disabled = loading || saving || Boolean(error)
  const set = (patch: Partial<Preferences>) => void update(patch)
  const { theme, accent, layout, density, sidebar_collapsed, text_size, motion } = defaultPreferences
  return <div className="appearance-settings provider-appearance" aria-busy={loading || saving}>
    {error && <div role="alert" className="workspace-reading-note"><p>{error}</p><Button variant="outline" className="mt-3" onClick={reload}>Retry appearance</Button></div>}
    <fieldset disabled={disabled}>
      <legend>Colour mode</legend>
      <div className="provider-modes">{modes.map(([key, name]) => <button type="button" key={key} aria-pressed={value.theme === key} onClick={() => set({ theme: key })}>
        <span className="provider-mode-preview" data-mode={key} aria-hidden="true"><i /><b /><b /></span>
        <span>{name}</span>
      </button>)}</div>
    </fieldset>
    <fieldset disabled={disabled}>
      <legend>Accent colour</legend>
      <div className="provider-accents">{accents.map(([key, name]) => <button type="button" key={key} aria-pressed={value.accent === key} onClick={() => set({ accent: key })}>
        <span className="provider-swatch" data-accent={key} aria-hidden="true">{value.accent === key && <Check size={14} />}</span>
        <span>{name}</span>
      </button>)}</div>
    </fieldset>
    <fieldset disabled={disabled} className="provider-settings">
      <legend className="sr-only">Reading and layout</legend>
      <Choice label="Text size" hint="Larger page text" value={value.text_size} options={[["standard", "Standard"], ["large", "Large"]]} pick={next => set({ text_size: next })} />
      <Choice label="Spacing" hint="Fit more on screen" value={value.density} options={[["comfortable", "Comfortable"], ["compact", "Compact"]]} pick={next => set({ density: next })} />
      <Choice label="Motion" hint="Slides and fades" value={value.motion} options={[["full", "On"], ["reduced", "Reduced"]]} pick={next => set({ motion: next })} />
      <Choice label="Sidebar" hint="On wide screens" value={value.sidebar_collapsed} options={[[false, "Expanded"], [true, "Collapsed"]]} pick={next => set({ sidebar_collapsed: next })} />
      <Choice label="Side panels" hint="Extra context beside your work" value={value.layout} options={[["overview", "Shown"], ["focus", "Hidden"]]} pick={next => set({ layout: next })} />
    </fieldset>
    <div className="provider-appearance-foot">
      <span role="status">{loading ? "Loading..." : saving ? "Saving..." : error ? "Not saved" : "Saved to your account"}</span>
      <Button variant="ghost" disabled={disabled} onClick={() => set({ theme, accent, layout, density, sidebar_collapsed, text_size, motion })}>Reset</Button>
    </div>
  </div>
}
