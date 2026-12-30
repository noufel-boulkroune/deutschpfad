/** Decorative 3D art (Microsoft Fluent Emoji, public/pictures/ui). Always hidden from screen readers. */
export type ArtName = "books" | "wave" | "mic" | "headphone" | "party" | "trophy" | "locked" | "rocket" | "cap" | "speech";

export function Art({ name, className = "art" }: { name: ArtName; className?: string }) {
  return <img className={className} src={`${import.meta.env.BASE_URL}pictures/ui/${name}.webp`} alt="" aria-hidden="true" width={192} height={192} />;
}
