import {
  Camera,
  ChartArea,
  ChartCandlestick,
  ChartLine,
  ChartNoAxesColumn,
  type LucideIcon,
} from 'lucide-react';
import type { ReactElement } from 'react';

import type { CandleSet } from '@/api/types';
import { PanelBar } from '@/components/desk/PanelBar';
import { MarketPicker } from '@/components/market/MarketPicker';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

import { IndicatorMenu } from './IndicatorMenu';
import { Readout } from './Readout';
import { Timeframes } from './Timeframes';
import type { ChartSetup, ChartStyle } from './types';

const STYLES: [ChartStyle, string, LucideIcon][] = [
  ['candles', t('Candles'), ChartCandlestick],
  ['bars', t('Bars'), ChartNoAxesColumn],
  ['line', t('Line'), ChartLine],
  ['area', t('Area'), ChartArea],
];

interface Props {
  setup: ChartSetup;
  onChange: (change: Partial<ChartSetup>) => void;
  candles: CandleSet | undefined;
  hovered: number | null;
  onPicture: () => void;
}

/** Market, bar length, look and indicators of a chart. */
export function ChartBar(props: Props): ReactElement {
  const { setup, onChange, candles, hovered, onPicture } = props;
  const i = STYLES.findIndex(([style]) => style === setup.style);
  const [, name, Icon] = STYLES[i];
  const [next] = STYLES[(i + 1) % STYLES.length];
  return (
    <PanelBar className="mr-9 h-8 gap-1.5 pl-1">
      <MarketPicker symbol={setup.symbol} onPick={(symbol) => onChange({ symbol })} />
      <Timeframes
        value={setup.timeframe}
        onPick={(timeframe) => onChange({ timeframe })}
      />
      <Button
        variant="ghost"
        size="icon-xs"
        title={name}
        aria-label={t('Look: {name}. Press for the next one', { name })}
        onClick={() => onChange({ style: next })}
      >
        <Icon />
      </Button>
      <IndicatorMenu
        studies={setup.studies}
        onChange={(studies) => onChange({ studies })}
      />
      <Button
        variant="ghost"
        size="icon-xs"
        title={t('Save as a picture')}
        aria-label={t('Save as a picture')}
        onClick={onPicture}
      >
        <Camera />
      </Button>
      {candles && candles.time.length > 0 && <Readout data={candles} index={hovered} />}
    </PanelBar>
  );
}
