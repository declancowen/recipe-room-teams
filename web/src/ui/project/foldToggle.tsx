import { PROJECT_SAID as W } from '../../words/project.js'
import { Icon } from '../glyphs.jsx'
import { fold, byKey, useFold } from './fold.js'

/**
 * The one press that folds the project's column into the sidebar and brings
 * it back.
 *
 * Beside the project's name at the head of the column while it stands, and
 * on the open project's own row once it is folded — under its tools where
 * the sidebar is shut to its glyphs. Not the glyph of the sidebar's own press on the bar, which is the
 * other column.
 */
export function FoldToggle() {
  const { folded, slot, resting } = useFold()
  const said = folded ? W.toolsToColumn : W.toolsToSidebar
  /* Nothing to fold where there is no project, and nothing while its home
     has put the tools away. */
  const here = slot !== null && !resting
  return (
    <button
      data-testid="tools-fold"
      data-row
      aria-label={said}
      aria-pressed={here ? folded : undefined}
      title={said}
      tabIndex={here ? undefined : -1}
      aria-hidden={here ? undefined : true}
      onClick={(e) => fold(!folded, byKey(e))}
      className="flex size-8 shrink-0 items-center justify-center text-ink-3 mouse:hover:text-ink-2"
      style={{ borderRadius: 'var(--r-row)', visibility: here ? 'visible' : 'hidden' }}
    >
      <Icon name="pullOut" size={16} style={{ transform: folded ? undefined : 'scaleX(-1)' }} />
    </button>
  )
}
