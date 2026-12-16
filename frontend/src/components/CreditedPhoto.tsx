interface Props {
  url: string
  alt: string
  credit?: string
  creditUrl?: string
  /** Tailwind classes for the image size, e.g. "h-48" */
  className?: string
}

/** A photo that opens full size when clicked, with the photographer's credit underneath (if any). */
export function CreditedPhoto({ url, alt, credit, creditUrl, className = 'h-48' }: Props) {
  return (
    <figure className="space-y-1">
      <a href={url} target="_blank" rel="noreferrer">
        <img src={url} alt={alt} loading="lazy" className={`w-full rounded-md object-cover ${className}`} />
      </a>
      {credit && (
        <figcaption className="text-[11px] leading-tight text-slate-500">
          {creditUrl
            ? <a href={creditUrl} target="_blank" rel="noreferrer" className="hover:underline">{credit}</a>
            : credit}
        </figcaption>
      )}
    </figure>
  )
}
