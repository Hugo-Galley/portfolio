import { CARD_IDS } from '../cardIds';
import { isNumber, nonEmpty } from '../format';
import IntroCard from './IntroCard';
import TotalsCard from './TotalsCard';
import HeatmapCard from './HeatmapCard';
import LinesCard from './LinesCard';
import HoursCard from './HoursCard';
import ProjectCard from './ProjectCard';
import LanguagesCard from './LanguagesCard';
import OpenSourceCard from './OpenSourceCard';
import CommitsCard from './CommitsCard';
import HistoryCard from './HistoryCard';
import RecapCard from './RecapCard';

// A card is shown only when its data exists: a missing number removes the card, it is never guessed.
export const CARDS = [
  { id: 'intro', Component: IntroCard, isAvailable: (d) => Boolean(d?.user?.login && d.year) },
  { id: 'totals', Component: TotalsCard, isAvailable: (d) => isNumber(d?.totals?.contributions) },
  { id: 'heatmap', Component: HeatmapCard, isAvailable: (d) => nonEmpty(d?.calendar) },
  { id: 'lines', Component: LinesCard, isAvailable: (d) => isNumber(d?.lines?.added) && isNumber(d.lines.deleted) },
  {
    id: 'hours',
    Component: HoursCard,
    isAvailable: (d) => Array.isArray(d?.hours) && d.hours.length === 24 && d.hours.some((n) => n > 0),
  },
  { id: 'project', Component: ProjectCard, isAvailable: (d) => Boolean(d?.projectOfYear?.name) },
  { id: 'languages', Component: LanguagesCard, isAvailable: (d) => nonEmpty(d?.languages) },
  { id: 'opensource', Component: OpenSourceCard, isAvailable: (d) => nonEmpty(d?.openSource) },
  { id: 'commits', Component: CommitsCard, isAvailable: (d) => nonEmpty(d?.commitWords) },
  {
    id: 'history',
    Component: HistoryCard,
    isAvailable: (d) => Array.isArray(d?.history) && d.history.length >= 2,
  },
  { id: 'recap', Component: RecapCard, isAvailable: (d) => isNumber(d?.totals?.contributions) },
];

if (CARDS.map((c) => c.id).join() !== CARD_IDS.join()) {
  throw new Error('CARDS and CARD_IDS must list the same cards in the same order');
}
