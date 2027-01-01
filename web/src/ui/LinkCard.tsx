import { Picture } from './pictureMark.jsx'
import { LINK_CARD as W } from '../words/linkCard.js'

/** A link's card. */
export type Card = { url: string; title: string; description: string | null; image: string | null; site: string | null }

export function LinkCard({ card, onHide }: { card: Card; onHide?: () => void }) {
  return (
    <div className="py-1" data-link-card>
      {/* The picture on top at the shape Open Graph makes it — 1200 by 630 —
          and the words under it. Beside the words it was cropped to a
          square and showed a sliver of a page made to be seen whole. */}
      <a
        href={card.url}
        target="_blank"
        rel="noreferrer noopener"
        className="flex max-w-[440px] flex-col overflow-hidden transition-colors mouse:hover:bg-[var(--hover)]"
        /* As wide and as round as a task's card, which it may stand over. */
        style={{ borderRadius: 'var(--r-card)', boxShadow: 'inset 0 0 0 1px var(--line)' }}
      >
        {card.image?.startsWith('/api/preview/image?') && (
          /* A picture behind the site's own sign-in — a private file's
             thumbnail — is a broken one here: the card goes without it. */
          <Picture
            src={card.image}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="block aspect-[1200/630] w-full object-cover bg-sunken"
          />
        )}
        <span className="flex min-w-px flex-col gap-1 px-4 py-3">
          {card.site && <span className="truncate text-xs text-ink-3">{card.site}</span>}
          <span className="line-clamp-2 text-base font-medium text-ink">{card.title}</span>
          {card.description && <span className="line-clamp-2 text-sm text-ink-2">{card.description}</span>}
        </span>
      </a>
      {onHide && <PreviewToggle shown onPress={onHide} />}
    </div>
  )
}

/** Hide preview under one that is shown, and Show preview in the place of one that is not. */
export function PreviewToggle({ shown, onPress, className = '' }: { shown: boolean; onPress: () => void; className?: string }) {
  return (
    <button
      type="button"
      data-testid={shown ? 'hide-preview' : 'show-preview'}
      /* The line being written on keeps the caret. */
      onMouseDown={(e) => e.preventDefault()}
      onClick={onPress}
      className={`mt-1 self-start text-left text-sm text-ink-3 mouse:hover:text-ink ${className}`}
    >
      {shown ? W.hidePreview : W.showPreview}
    </button>
  )
}
