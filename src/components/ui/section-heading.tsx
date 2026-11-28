interface SectionHeadingProps {
  id: string
  label: string
  title: string
}

export function SectionHeading({ id, label, title }: SectionHeadingProps) {
  return (
    <div className="section-heading">
      <span className="eyebrow">{label}</span>
      <h2 id={id}>{title}</h2>
    </div>
  )
}
