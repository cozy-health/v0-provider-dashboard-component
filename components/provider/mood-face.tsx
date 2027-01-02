import Image from "next/image"
import { CircleDashed } from "lucide-react"

// The six characters the mobile app offers. Any other mood keeps its own name and a
// neutral mark, never another mood's face.
const faces = new Set(["angry", "upset", "sad", "good", "happy", "spectacular"])

export function moodName(mood: string | null | undefined) {
  const value = (mood ?? "").trim()
  return value ? value.charAt(0).toUpperCase() + value.slice(1).toLowerCase() : "No check-in"
}

export function MoodFace({ mood, size = 32, label = false }: { mood: string | null | undefined; size?: number; label?: boolean }) {
  const key = (mood ?? "").trim().toLowerCase()
  const name = moodName(mood)
  return <span className="mood-face">
    {faces.has(key)
      ? <Image src={`/images/moods/${key}.png`} alt={label ? "" : name} title={name} width={size} height={size} />
      : <CircleDashed size={Math.round(size * 0.75)} aria-hidden="true" />}
    {label ? <span>{name}</span> : !faces.has(key) && <span className="sr-only">{name}</span>}
  </span>
}
