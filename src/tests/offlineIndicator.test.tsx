import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { AppStatus } from '../components/AppStatus';
import { OfflineIndicator } from '../components/OfflineIndicator';
import { AuthProvider } from '../contexts/AuthContext';
import { ThemeProvider } from '../contexts/ThemeContext';
import { ToastProvider } from '../contexts/ToastContext';
import { I18nProvider, translations } from '../i18n';
import { LANGUAGE_STORAGE_KEY } from '../i18n/storage';
import { Header } from '../layout/Header';

const en = translations.en;
const bn = translations.bn;

const originalOnLineDescriptor = Object.getOwnPropertyDescriptor(Navigator.prototype, 'onLine');
const originalGetBatteryDescriptor = Object.getOwnPropertyDescriptor(
  Navigator.prototype,
  'getBattery',
);

function setNavigatorOnline(value: boolean) {
  Object.defineProperty(navigator, 'onLine', {
    configurable: true,
    get: () => value,
  });
}

class MockBatteryManager extends EventTarget {
  level: number;
  charging: boolean;

  constructor(level: number, charging: boolean) {
    super();
    this.level = level;
    this.charging = charging;
  }

  update(next: { level?: number; charging?: boolean }) {
    if (typeof next.level === 'number') {
      this.level = next.level;
      this.dispatchEvent(new Event('levelchange'));
    }
    if (typeof next.charging === 'boolean') {
      this.charging = next.charging;
      this.dispatchEvent(new Event('chargingchange'));
    }
  }
}

function setMockGetBattery(fn?: () => Promise<MockBatteryManager>) {
  if (!fn) {
    Object.defineProperty(navigator, 'getBattery', {
      configurable: true,
      value: undefined,
    });
    return;
  }
  Object.defineProperty(navigator, 'getBattery', {
    configurable: true,
    value: fn,
  });
}

function renderWithHeader() {
  return render(
    <MemoryRouter>
      <ThemeProvider>
        <I18nProvider>
          <ToastProvider>
            <AuthProvider>
              <Header />
            </AuthProvider>
          </ToastProvider>
        </I18nProvider>
      </ThemeProvider>
    </MemoryRouter>,
  );
}

describe('OfflineIndicator', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
    setNavigatorOnline(true);
    setMockGetBattery(undefined);
  });

  afterEach(() => {
    if (originalOnLineDescriptor) {
      Object.defineProperty(Navigator.prototype, 'onLine', originalOnLineDescriptor);
    } else {
      setNavigatorOnline(true);
    }

    if (originalGetBatteryDescriptor) {
      Object.defineProperty(Navigator.prototype, 'getBattery', originalGetBatteryDescriptor);
    } else {
      delete (navigator as { getBattery?: unknown }).getBattery;
    }
  });

  it('renders nothing while online, and displays header offline indicator when disconnected', () => {
    renderWithHeader();

    expect(screen.queryByTestId('offline-indicator')).toBeNull();

    act(() => {
      setNavigatorOnline(false);
      window.dispatchEvent(new Event('offline'));
    });

    const indicator = screen.getByTestId('offline-indicator');
    expect(indicator).toBeInTheDocument();
    expect(indicator).toHaveAttribute('href', '/tikabot');
    expect(indicator).toHaveAttribute('aria-label', en['common.offline.assistantActive']);
    expect(screen.getByText(en['common.offline.assistantBadge'])).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(en['common.offline.assistantActive']);
    expect(screen.queryByTestId('offline-battery-warning')).toBeNull();

    act(() => {
      setNavigatorOnline(true);
      window.dispatchEvent(new Event('online'));
    });

    expect(screen.queryByTestId('offline-indicator')).toBeNull();
  });

  it('warns when battery is critically low while offline and reacts to charging/level changes', async () => {
    const battery = new MockBatteryManager(0.12, false);
    setMockGetBattery(() => Promise.resolve(battery));

    renderWithHeader();

    // Online even with critically low battery -> indicator stays hidden
    expect(screen.queryByTestId('offline-indicator')).toBeNull();
    expect(screen.queryByTestId('offline-battery-warning')).toBeNull();

    act(() => {
      setNavigatorOnline(false);
      window.dispatchEvent(new Event('offline'));
    });

    const warning = await screen.findByTestId('offline-battery-warning');
    expect(warning).toHaveTextContent('12%');
    expect(warning).toHaveAttribute('aria-label', 'Battery critically low (12%)');

    const indicator = screen.getByTestId('offline-indicator');
    expect(indicator).toHaveAttribute(
      'aria-label',
      'You are offline and battery is critically low (12%) — the offline assistant is active. Open TikaBot',
    );
    expect(screen.getByRole('status')).toHaveTextContent('critically low (12%)');

    // Plugging in the charger clears the critical battery warning
    act(() => {
      battery.update({ charging: true });
    });

    await waitFor(() => {
      expect(screen.queryByTestId('offline-battery-warning')).toBeNull();
    });
    expect(screen.getByTestId('offline-indicator')).toHaveAttribute(
      'aria-label',
      en['common.offline.assistantActive'],
    );

    // Unplugging at healthy battery level keeps warning hidden
    act(() => {
      battery.update({ charging: false, level: 0.45 });
    });
    expect(screen.queryByTestId('offline-battery-warning')).toBeNull();

    // Dropping back to <= 15% while unplugged triggers warning again
    act(() => {
      battery.update({ level: 0.09 });
    });
    const reWarned = await screen.findByTestId('offline-battery-warning');
    expect(reWarned).toHaveTextContent('9%');
  });

  it('localizes battery warning into Bangla and handles rejected getBattery safely', async () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'bn');
    setNavigatorOnline(false);
    const battery = new MockBatteryManager(0.12, false);
    setMockGetBattery(() => Promise.resolve(battery));

    const { unmount } = render(
      <I18nProvider>
        <OfflineIndicator />
      </I18nProvider>,
    );

    const warning = await screen.findByTestId('offline-battery-warning');
    expect(warning).toHaveTextContent('১২%');
    const indicator = screen.getByTestId('offline-indicator');
    expect(indicator).toHaveAttribute('href', '/tikabot');
    expect(indicator).toHaveAttribute(
      'aria-label',
      bn['common.offline.assistantBatteryLow'].replace('{0}', '১২'),
    );
    expect(screen.getByText(bn['common.offline.assistantBadge'])).toBeInTheDocument();

    unmount();

    // Unsupported/rejected getBattery still renders offline indicator cleanly
    setMockGetBattery(() => Promise.reject(new Error('Battery API blocked')));
    render(
      <I18nProvider>
        <OfflineIndicator />
      </I18nProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('offline-indicator')).toHaveAttribute(
        'aria-label',
        bn['common.offline.assistantActive'],
      );
    });
    expect(screen.queryByTestId('offline-battery-warning')).toBeNull();
  });

  it('displays critical battery guidance and 1-tap offline recovery links in AppStatus', async () => {
    setNavigatorOnline(false);
    const battery = new MockBatteryManager(0.11, false);
    setMockGetBattery(() => Promise.resolve(battery));

    render(
      <MemoryRouter>
        <I18nProvider>
          <ToastProvider>
            <AppStatus />
          </ToastProvider>
        </I18nProvider>
      </MemoryRouter>,
    );

    expect(
      await screen.findByText(en['common.offline.batteryWarningBody'].replace('{0}', '11')),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: en['common.offline.openAssistant'] })).toHaveAttribute(
      'href',
      '/tikabot',
    );
    expect(screen.getByRole('link', { name: en['common.offline.openPassport'] })).toHaveAttribute(
      'href',
      '/passport',
    );
  });
});
