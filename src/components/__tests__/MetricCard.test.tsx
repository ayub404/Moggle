import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import MetricCard from '../MetricCard';
import type { MetricCardData } from '../../services/metricCards';

const card: MetricCardData = {
  id: 'bigonialBizygomatic',
  label: 'Jaw Width vs Cheekbones',
  score: 99,
  rawFormatted: '0.78',
  takeaway: 'Strong jaw-to-cheek proportion',
  meaning: 'How your jaw width compares with your cheekbones.',
  tip: null,
  range: { rawValue: 0.78, mu: 0.8, sigmaNeg: 0.05, sigmaPos: 0.05, metricKey: 'bigonial_to_bizygomatic' },
  technical: { formula: 'a / b', source: 'descriptive', quality: 'Reliable' },
};

describe('MetricCard', () => {
  it('stays compact by default with a single score badge and short takeaway', () => {
    render(<MetricCard card={card} />);
    expect(screen.getByText('Jaw Width vs Cheekbones')).toBeInTheDocument();
    expect(screen.getByText('99')).toBeInTheDocument();
    expect(screen.getByText('Strong')).toBeInTheDocument();
    expect(screen.getByText('Strong jaw-to-cheek proportion')).toBeInTheDocument();
    expect(screen.getByText('0.78')).toBeInTheDocument();
    expect(screen.queryByText('What it means')).not.toBeInTheDocument();
    expect(screen.queryByText('Technical details')).not.toBeInTheDocument();
    expect(screen.queryByText('/ 100')).not.toBeInTheDocument();
  });

  it('reveals meaning, value slider, and collapsed technical details on tap', () => {
    render(<MetricCard card={card} />);
    fireEvent.click(screen.getByRole('button', { name: /Jaw Width vs Cheekbones/ }));
    expect(screen.getByText('What it means')).toBeInTheDocument();
    expect(screen.getByText('Your value vs typical range')).toBeInTheDocument();
    const details = screen.getByText('Technical details').closest('details');
    expect(details).toBeInTheDocument();
    expect(details).not.toHaveAttribute('open');
  });
});
