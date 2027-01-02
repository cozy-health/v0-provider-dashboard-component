import Image from "next/image"
import { ShieldCheck, HeartHandshake } from "lucide-react"

// Mood, left %, top %, size, tilt. All stay clear of the centred form.
const faces = [["happy", 6, 9, 128, -12], ["sad", 22, 4, 76, 10], ["spectacular", 24, 27, 104, 8], ["angry", 5, 40, 82, 14], ["good", 15, 56, 138, -8], ["upset", 6, 79, 96, -16], ["upset", 73, 6, 92, 12], ["good", 89, 11, 120, 10], ["angry", 70, 32, 112, -10], ["happy", 86, 47, 80, -14], ["spectacular", 74, 68, 134, 9], ["sad", 89, 80, 100, -9]] as const

export function AuthCard({ title, description, audience, children, compactSpacing = false }: { title: string; description: string; audience: string; children: React.ReactNode; compactSpacing?: boolean }) {
  const provider = audience === "Provider portal"
  return <main className={`auth-workspace ${provider ? "provider-auth" : ""}`}>
    {provider ? <div className="provider-auth-faces" aria-hidden="true">{faces.map(([mood, left, top, size, turn]) => <Image key={`${mood}-${left}`} src={`/images/moods/${mood}.png`} alt="" width={size} height={size} style={{ left: `${left}%`, top: `${top}%`, transform: `rotate(${turn}deg)` }} />)}</div> : <aside className="auth-story"><div className="flex items-center gap-3"><Image src="/images/cozy-logo.svg" alt="" width={42} height={42} /><span className="text-lg font-semibold">Cozy Health</span></div><div><HeartHandshake size={46} className="mb-8 text-[#75d9b2]" aria-hidden="true" /><h2>A little more<br />space for care.</h2><p>A thoughtful workspace for the people supporting everyday wellbeing.</p></div><span className="text-xs tracking-wide text-[#bed0e2]">Carefully connected. Always considerate.</span></aside>}
    <div className="auth-form-region"><section className={`auth-form-panel min-w-0 [overflow-wrap:anywhere] ${compactSpacing ? "!p-[min(24px,4vw)] sm:!p-8" : ""}`}>
      <div className="mb-7 flex items-center gap-3"><Image src="/images/cozy-logo.svg" alt="Cozy Health" width={48} height={48} className="rounded-xl" />
        <div className="min-w-0"><p className="text-sm font-semibold">Cozy Health</p><p className="text-xs text-muted-foreground">{audience}</p></div>
      </div>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 mb-6 text-sm leading-relaxed text-muted-foreground">{description}</p>
      {children}
      <div className="mt-7 flex items-start gap-2 border-t pt-5 text-xs leading-relaxed text-muted-foreground"><ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><p>For your privacy, signed-in sessions end after 30 minutes.</p></div>
    </section></div>
  </main>
}
