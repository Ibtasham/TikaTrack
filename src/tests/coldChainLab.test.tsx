import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../App';
import {
  drawCarrierPlacardCanvas,
  drawLcdCanvas,
  drawVialLabelCanvas,
} from '../components/coldchain/ColdChainTextures';
import {
  COLD_CHAIN_PARTS,
  detectWebGLSupport,
  evaluatePartThermalStatus,
  LAB_STANDARDS,
  ROUTINE_VIAL_PART_IDS,
  type ColdChainPartId,
} from '../components/coldchain/coldChainData';
import { getVaccineClinicalProfile } from '../data/vaccineClinicalDetails';
import { allVaccines } from '../data/vaccines';
import { translations } from '../i18n';
import { LANGUAGE_STORAGE_KEY } from '../i18n/storage';

const en = translations.en;
const bn = translations.bn;

function renderAt(path: string) {
  window.history.replaceState({}, '', path);
  return render(<App />);
}

function createMockCanvas2d(): {
  canvas: HTMLCanvasElement;
  fillTexts: string[];
} {
  const fillTexts: string[] = [];
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    fillText: vi.fn((text: string) => {
      fillTexts.push(text);
    }),
  } as unknown as CanvasRenderingContext2D;

  const canvas = {
    width: 512,
    height: 256,
    getContext: vi.fn(() => ctx),
  } as unknown as HTMLCanvasElement;

  return { canvas, fillTexts };
}

describe('coldChainData clinical guidelines', () => {
  it('defines all 4 hardware parts and all 7 routine Bangladesh EPI vaccines with EN/BN metadata', () => {
    const partIds = Object.keys(COLD_CHAIN_PARTS) as ColdChainPartId[];
    expect(partIds).toHaveLength(11);
    expect(ROUTINE_VIAL_PART_IDS).toHaveLength(7);

    for (const id of partIds) {
      const part = COLD_CHAIN_PARTS[id];
      expect(part.title.en.trim().length).toBeGreaterThan(0);
      expect(part.title.bn.trim().length).toBeGreaterThan(0);
      expect(part.role.en.trim().length).toBeGreaterThan(0);
      expect(part.role.bn.trim().length).toBeGreaterThan(0);
    }

    for (const vialId of ROUTINE_VIAL_PART_IDS) {
      const part = COLD_CHAIN_PARTS[vialId];
      expect(part.vaccineId).toBeDefined();
      const vaccine = allVaccines.find((v) => v.id === part.vaccineId);
      expect(vaccine).toBeDefined();
      const clinical = getVaccineClinicalProfile(vaccine!);
      expect(part.routeText).toEqual(clinical.route);
      expect(part.doseVolumeText).toEqual(clinical.doseVolume);
      expect(part.coldChainMonograph).toEqual(clinical.coldChain);
    }
  });

  it('includes all 5 documented WHO / Bangladesh EPI lab standards', () => {
    expect(LAB_STANDARDS.map((s) => s.metric)).toEqual([
      '+2°C – +8°C',
      '0.0°C Slosh',
      '< −0.5°C',
      '6 Hours',
      '28 Days',
    ]);
  });

  it('evaluates thermal excursions accurately per antigen (VVM-2 OPV discard, Shake Test freeze-sensitive)', () => {
    expect(evaluatePartThermalStatus('vial-penta', 'nominal').status).toBe('safe');

    const opvHeat = evaluatePartThermalStatus('vial-opv', 'heat');
    expect(opvHeat.status).toBe('discard');
    expect(opvHeat.headline.en).toContain('VVM-2 EXCEEDED');

    const mrHeat = evaluatePartThermalStatus('vial-mr', 'heat');
    expect(mrHeat.status).toBe('warning');
    expect(mrHeat.headline.en).toContain('VVM-14');

    for (const freezeId of ['vial-penta', 'vial-pcv', 'vial-fipv', 'vial-tcv'] as const) {
      const freezeEval = evaluatePartThermalStatus(freezeId, 'freeze');
      expect(freezeEval.status).toBe('shake-test');
      expect(freezeEval.headline.en).toContain('WHO Shake Test');
    }

    expect(evaluatePartThermalStatus('vial-bcg', 'freeze').status).toBe('safe');
    expect(evaluatePartThermalStatus('vial-opv', 'freeze').status).toBe('safe');
  });
});

describe('ColdChainTextures & WebGL probe', () => {
  it('detects missing WebGL cleanly in jsdom without throwing', () => {
    expect(detectWebGLSupport()).toEqual({ supported: false, isSoftwareGl: false });
  });

  it('draws dynamic LCD, vial VVM labels, and carrier placard textures across thermal modes', () => {
    const lcdNominal = createMockCanvas2d();
    drawLcdCanvas(lcdNominal.canvas, 'nominal');
    expect(lcdNominal.fillTexts).toContain('+4.2°C');

    const lcdHeat = createMockCanvas2d();
    drawLcdCanvas(lcdHeat.canvas, 'heat');
    expect(lcdHeat.fillTexts).toContain('+11.6°C');

    const lcdFreeze = createMockCanvas2d();
    drawLcdCanvas(lcdFreeze.canvas, 'freeze');
    expect(lcdFreeze.fillTexts).toContain('-2.4°C');
    expect(lcdFreeze.fillTexts).toContain('RUN WHO SHAKE TEST!');

    const opvHeatLabel = createMockCanvas2d();
    drawVialLabelCanvas(
      opvHeatLabel.canvas,
      {
        code: 'bOPV',
        subtitle: '2 drops · VVM-2',
        accentHex: '#0284c7',
        vvmType: 'VVM-2',
        freezeSensitive: false,
      },
      'heat',
    );
    expect(opvHeatLabel.fillTexts).toContain('VVM-2 FAIL');

    const pentaFreezeLabel = createMockCanvas2d();
    drawVialLabelCanvas(
      pentaFreezeLabel.canvas,
      {
        code: 'PENTA',
        subtitle: '0.5mL IM · MDVP',
        accentHex: '#2563eb',
        vvmType: 'VVM-30',
        freezeSensitive: true,
      },
      'freeze',
    );
    expect(pentaFreezeLabel.fillTexts).toContain('SHAKE TEST!');
    expect(pentaFreezeLabel.fillTexts).toContain('FRZ RISK');

    const placard = createMockCanvas2d();
    drawCarrierPlacardCanvas(placard.canvas);
    expect(placard.fillTexts).toContain('EPI COLD CHAIN · E004');
  });
});

describe('ColdChainLabPage interactive UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
  });

  it('mounts the 2D clinical fallback cleanly, switches thermal modes & EPI vials, and displays all lab standards', async () => {
    const user = userEvent.setup();
    renderAt('/cold-chain');

    await waitFor(
      () => expect(screen.getByText(en['coldchain.fallbackNotice'])).toBeInTheDocument(),
      { timeout: 5000 },
    );

    // Default active part is Pentavalent under nominal +4.2°C
    expect(screen.getAllByText(/MDVP 28-day eligible/i).length).toBeGreaterThan(0);

    // Trigger freeze mode (-2.4°C) -> WHO Shake Test alert appears on Pentavalent
    await user.click(screen.getByRole('button', { name: en['coldchain.controls.modeFreeze'] }));
    expect(screen.getAllByText(/FREEZE RISK · Perform WHO Shake Test/i).length).toBeGreaterThan(0);

    // Trigger heat mode (+11.6°C) and select bOPV -> VVM-2 EXCEEDED discard warning
    await user.click(screen.getByRole('button', { name: en['coldchain.controls.modeHeat'] }));
    await user.click(screen.getAllByRole('button', { name: /^bOPV 1&3 Oral Vial/i })[0]);
    expect(screen.getAllByText(/VVM-2 EXCEEDED · Discard OPV immediately/i).length).toBeGreaterThan(
      0,
    );

    // Select Measles-Rubella MR vial -> clinical route/volume & full monograph link are shown
    await user.click(screen.getAllByRole('button', { name: /^Measles-Rubella MR Vial/i })[0]);
    const monographLink = screen.getByRole('link', { name: en['coldchain.inspector.fullMonograph'] });
    expect(monographLink).toHaveAttribute('href', '/vaccines/mr');

    // Switch top-right inspector tab to Lab Standards and verify all 5 WHO/DGHS rules
    await user.click(screen.getByRole('button', { name: en['coldchain.controls.standards'] }));
    expect(screen.getByText(en['coldchain.standards.title'])).toBeInTheDocument();
    expect(screen.getByText('+2°C – +8°C')).toBeInTheDocument();
    expect(screen.getByText('0.0°C Slosh')).toBeInTheDocument();
    expect(screen.getByText('< −0.5°C')).toBeInTheDocument();
    expect(screen.getByText('6 Hours')).toBeInTheDocument();
    expect(screen.getByText('28 Days')).toBeInTheDocument();
  }, 15_000);

  it('renders localized Bangla labels and clinical standards when language is bn', async () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'bn');
    const user = userEvent.setup();
    renderAt('/cold-chain');

    await waitFor(
      () => expect(screen.getByText(bn['coldchain.fallbackNotice'])).toBeInTheDocument(),
      { timeout: 10_000 },
    );

    expect(screen.getAllByText(bn['coldchain.title']).length).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: bn['coldchain.controls.standards'] }));
    expect(screen.getByText(bn['coldchain.standards.title'])).toBeInTheDocument();
  }, 15_000);
});
