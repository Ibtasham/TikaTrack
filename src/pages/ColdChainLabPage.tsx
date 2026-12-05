import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Box,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Layers,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Snowflake,
  Thermometer,
} from 'lucide-react';

import { ColdChainCanvasR3F } from '../components/coldchain/ColdChainCanvasR3F';
import {
  COLD_CHAIN_PARTS,
  detectWebGLSupport,
  evaluatePartThermalStatus,
  LAB_STANDARDS,
  THERMAL_MODES,
  type CameraPresetId,
  type ClinicalPartStatus,
  type ColdChainPartId,
  type ThermalMode,
} from '../components/coldchain/coldChainData';
import { useTheme } from '../contexts/ThemeContext';
import { useI18n } from '../i18n';

const PART_IDS = Object.keys(COLD_CHAIN_PARTS) as ColdChainPartId[];

function statusTextClass(status: ClinicalPartStatus): string {
  if (status === 'discard' || status === 'shake-test') {
    return 'text-red-700 dark:text-red-400';
  }
  if (status === 'warning') {
    return 'text-amber-700 dark:text-amber-300';
  }
  return 'text-emerald-700 dark:text-emerald-400';
}

export default function ColdChainLabPage() {
  const { t, language } = useI18n();
  const { theme } = useTheme();
  const isBangla = language === 'bn';

  const webglProbe = useMemo(() => detectWebGLSupport(), []);
  const [contextLost, setContextLost] = useState(false);

  const [exploded, setExploded] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [thermalMode, setThermalMode] = useState<ThermalMode>('nominal');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('overview');
  const [resetCounter, setResetCounter] = useState(0);
  const [selectedPartId, setSelectedPartId] = useState<ColdChainPartId>('vial-penta');
  const [hoveredPartId, setHoveredPartId] = useState<ColdChainPartId | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [inspectorOpenMobile, setInspectorOpenMobile] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<'part' | 'standards'>('part');

  const isWebGLActive = webglProbe.supported && !contextLost;
  const activePart = COLD_CHAIN_PARTS[selectedPartId];
  const hoveredPart = hoveredPartId ? COLD_CHAIN_PARTS[hoveredPartId] : null;
  const thermalInfo = THERMAL_MODES[thermalMode];
  const evaluation = useMemo(
    () => evaluatePartThermalStatus(selectedPartId, thermalMode),
    [selectedPartId, thermalMode],
  );

  const handleSelectPart = (id: ColdChainPartId) => {
    setSelectedPartId(id);
    setInspectorTab('part');
    if (id === 'icepacks' || id === 'tray' || id.startsWith('vial-')) {
      setExploded(true);
    }
    if (id.startsWith('vial-')) {
      setCameraPreset('vials');
    } else if (id === 'probe') {
      setCameraPreset('telemetry');
    }
  };

  const handleResetCamera = () => {
    setCameraPreset('overview');
    setResetCounter((n) => n + 1);
  };

  const thermalAccentClass =
    thermalMode === 'heat'
      ? 'text-red-600 dark:text-red-400'
      : thermalMode === 'freeze'
        ? 'text-sky-600 dark:text-sky-400'
        : 'text-emerald-700 dark:text-emerald-400';

  const inspectorPanelBody = (
    <>
      <div className="flex items-center justify-between gap-2 border-b border-neutral-200 pb-2 dark:border-neutral-800">
        <div className="flex items-center gap-1 rounded-lg bg-neutral-100 p-0.5 dark:bg-neutral-800">
          <button
            type="button"
            onClick={() => setInspectorTab('part')}
            className={`rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
              inspectorTab === 'part'
                ? 'bg-white text-neutral-900 shadow-sm dark:bg-neutral-900 dark:text-white'
                : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white'
            }`}
          >
            {activePart.title[language].split('(')[0].trim()}
          </button>
          <button
            type="button"
            onClick={() => setInspectorTab('standards')}
            className={`rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
              inspectorTab === 'standards'
                ? 'bg-white text-neutral-900 shadow-sm dark:bg-neutral-900 dark:text-white'
                : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white'
            }`}
          >
            {t('coldchain.controls.standards')}
          </button>
        </div>

        {activePart.vaccineId && inspectorTab === 'part' ? (
          <Link
            to={`/vaccines/${activePart.vaccineId}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
          >
            <span>{t('coldchain.inspector.fullMonograph')}</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </Link>
        ) : (
          <Link to="/vaccines" className="btn-link text-xs">
            {t('nav.vaccines')}
          </Link>
        )}
      </div>

      {inspectorTab === 'part' ? (
        <div className="mt-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold">
            <span className={`inline-flex items-center gap-1 ${statusTextClass(evaluation.status)}`}>
              {evaluation.status === 'safe' ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span className={isBangla ? 'font-bangla' : undefined}>
                {evaluation.headline[language]}
              </span>
            </span>
            <span className="font-mono tabular-nums text-[11px] text-neutral-500 dark:text-neutral-400">
              {activePart.nominalRange}
            </span>
          </div>

          <h2
            className={`text-sm font-bold text-neutral-900 dark:text-white ${isBangla ? 'font-bangla' : ''}`}
          >
            {activePart.title[language]}
          </h2>

          <p
            className={`text-xs leading-relaxed text-neutral-700 dark:text-neutral-200 ${isBangla ? 'font-bangla' : ''}`}
          >
            {evaluation.guidance[language]}
          </p>

          <p
            className={`text-xs leading-relaxed text-neutral-600 dark:text-neutral-300 ${isBangla ? 'font-bangla' : ''}`}
          >
            {activePart.role[language]}
          </p>

          {(activePart.routeText || activePart.doseVolumeText || activePart.coldChainMonograph) && (
            <dl className="space-y-1 border-t border-neutral-200 pt-2 text-[11px] dark:border-neutral-800">
              {activePart.routeText && (
                <div>
                  <dt className="inline font-semibold text-neutral-800 dark:text-neutral-200">
                    {t('coldchain.inspector.route')}:{' '}
                  </dt>
                  <dd
                    className={`inline text-neutral-600 dark:text-neutral-400 ${isBangla ? 'font-bangla' : ''}`}
                  >
                    {activePart.routeText[language]}
                  </dd>
                </div>
              )}
              {activePart.doseVolumeText && (
                <div>
                  <dt className="inline font-semibold text-neutral-800 dark:text-neutral-200">
                    {t('coldchain.inspector.volume')}:{' '}
                  </dt>
                  <dd
                    className={`inline text-neutral-600 dark:text-neutral-400 ${isBangla ? 'font-bangla' : ''}`}
                  >
                    {activePart.doseVolumeText[language]}
                  </dd>
                </div>
              )}
              {activePart.coldChainMonograph && (
                <div>
                  <dt className="inline font-semibold text-neutral-800 dark:text-neutral-200">
                    {t('coldchain.inspector.coldChainSpec')}:{' '}
                  </dt>
                  <dd
                    className={`inline text-neutral-600 dark:text-neutral-400 ${isBangla ? 'font-bangla' : ''}`}
                  >
                    {activePart.coldChainMonograph[language]}
                  </dd>
                </div>
              )}
            </dl>
          )}
        </div>
      ) : (
        <div className="mt-2.5 max-h-64 space-y-2.5 overflow-y-auto pr-1">
          <p
            className={`text-xs font-bold text-neutral-900 dark:text-white ${isBangla ? 'font-bangla' : ''}`}
          >
            {t('coldchain.standards.title')}
          </p>
          {LAB_STANDARDS.map((std) => (
            <div
              key={std.id}
              className="border-b border-neutral-200 pb-2 last:border-b-0 last:pb-0 dark:border-neutral-800"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span
                  className={`text-xs font-semibold text-neutral-800 dark:text-neutral-100 ${isBangla ? 'font-bangla' : ''}`}
                >
                  {std.title[language]}
                </span>
                <span className="font-mono tabular-nums text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                  {std.metric}
                </span>
              </div>
              <p
                className={`mt-0.5 text-[11px] leading-relaxed text-neutral-600 dark:text-neutral-300 ${isBangla ? 'font-bangla' : ''}`}
              >
                {std.rule[language]}
              </p>
            </div>
          ))}
        </div>
      )}
    </>
  );

  return (
    <div className="relative w-full min-h-[calc(100vh-4rem)] overflow-hidden bg-neutral-100 dark:bg-neutral-950">
      {/* React-Three-Fiber 3D Stage OR 2D Clinical Schematic Fallback */}
      {isWebGLActive ? (
        <ColdChainCanvasR3F
          theme={theme}
          exploded={exploded}
          autoRotate={autoRotate}
          thermalMode={thermalMode}
          selectedPartId={selectedPartId}
          cameraPreset={cameraPreset}
          resetCounter={resetCounter}
          isSoftwareGl={webglProbe.isSoftwareGl}
          ariaLabel={t('coldchain.title')}
          onSelectPart={handleSelectPart}
          onHoverPart={setHoveredPartId}
          onContextLost={() => setContextLost(true)}
        />
      ) : (
        <div className="page-shell flex min-h-[calc(100vh-4rem)] flex-col justify-center pb-24 pt-8 lg:pb-12">
          <div className="card-padded mx-auto w-full max-w-5xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 pb-4 dark:border-neutral-800">
              <div>
                <p className="text-xs font-semibold tracking-wider text-emerald-700 uppercase dark:text-emerald-400">
                  {t('coldchain.eyebrow')}
                </p>
                <h1
                  className={`mt-1 text-2xl font-bold text-neutral-900 dark:text-white ${isBangla ? 'font-bangla' : ''}`}
                >
                  {t('coldchain.title')}
                </h1>
              </div>
              <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                {t('coldchain.fallbackNotice')}
              </span>
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-5 dark:border-neutral-800 dark:bg-neutral-900">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                  <span className={`tabular-nums ${thermalAccentClass}`}>
                    {thermalInfo.tempLabel} · {isBangla ? thermalInfo.statusBn : thermalInfo.statusEn}
                  </span>
                  <span className="text-neutral-500">WHO PQS E004 / E006</span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {PART_IDS.map((id) => {
                    const part = COLD_CHAIN_PARTS[id];
                    const selected = selectedPartId === id;
                    const evalStatus = evaluatePartThermalStatus(id, thermalMode);
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handleSelectPart(id)}
                        className={`rounded-xl border p-3 text-left text-xs transition-colors ${
                          selected
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/60 dark:text-emerald-100'
                            : 'border-neutral-200 bg-white text-neutral-700 hover:border-emerald-400 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200'
                        }`}
                      >
                        <p className={`font-bold ${isBangla ? 'font-bangla' : ''}`}>
                          {part.title[language]}
                        </p>
                        <p className="mt-1 tabular-nums text-[11px] text-neutral-500 dark:text-neutral-400">
                          {part.nominalRange}
                        </p>
                        <p className={`mt-1 text-[11px] font-semibold ${statusTextClass(evalStatus.status)}`}>
                          {evalStatus.headline[language]}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <aside className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
                {inspectorPanelBody}
              </aside>
            </div>
          </div>
        </div>
      )}

      {/* Top Overlay for WebGL 3D Stage: Minimal Header & Clinical Monograph / Lab Standards Inspector */}
      {isWebGLActive && (
      <div className="pointer-events-none absolute top-3 left-3 right-3 z-10 flex flex-col gap-2 sm:top-4 sm:left-4 sm:right-4 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
        <div className="pointer-events-auto flex items-start justify-between gap-3 rounded-xl border border-neutral-200 bg-white/95 px-3.5 py-2.5 shadow-md sm:max-w-md sm:px-4 sm:py-3 dark:border-neutral-800 dark:bg-neutral-900/95">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold tracking-wider text-emerald-700 uppercase sm:text-xs dark:text-emerald-400">
              <Snowflake className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{t('coldchain.eyebrow')}</span>
              <span className="text-neutral-400" aria-hidden="true">
                ·
              </span>
              <span className={`font-mono tabular-nums shrink-0 ${thermalAccentClass}`}>
                {thermalInfo.tempLabel}
              </span>
            </div>
            <h1
              className={`mt-1 text-sm font-bold text-neutral-900 sm:text-base dark:text-white ${isBangla ? 'font-bangla' : ''}`}
            >
              {t('coldchain.title')}
            </h1>
            {hoveredPart && (
              <p
                className={`mt-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 ${isBangla ? 'font-bangla' : ''}`}
              >
                {hoveredPart.title[language]}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => setInspectorOpenMobile((v) => !v)}
            className="btn-secondary btn-sm shrink-0 sm:hidden"
            aria-expanded={inspectorOpenMobile}
          >
            {inspectorOpenMobile ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="max-w-[6.5rem] truncate">
              {activePart.title[language].split('(')[0].trim()}
            </span>
          </button>
        </div>

        {/* Top-Right Clinical Guideline & Lab Standards Inspector */}
        <aside
          className={`pointer-events-auto w-full rounded-xl border border-neutral-200 bg-white/95 p-3.5 shadow-md sm:block sm:max-w-sm sm:p-4 dark:border-neutral-800 dark:bg-neutral-900/95 ${
            inspectorOpenMobile ? 'block' : 'hidden'
          }`}
        >
          {inspectorPanelBody}
        </aside>
      </div>
      )}

      {/* Collapsible Bottom Control Dock (solid/opaque, zero backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute right-3 bottom-16 left-3 z-10 flex justify-center lg:bottom-4">
        <div className="pointer-events-auto w-full max-w-5xl rounded-xl border border-neutral-200 bg-white/95 px-3 py-2 shadow-lg dark:border-neutral-800 dark:bg-neutral-900/95">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Explode / Assemble (3D WebGL only) */}
              {isWebGLActive && (
                <button
                  type="button"
                  onClick={() => setExploded((v) => !v)}
                  className={`btn btn-sm min-h-[36px] whitespace-nowrap ${exploded ? 'btn-primary' : 'btn-secondary'}`}
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className={isBangla ? 'font-bangla' : undefined}>
                    {exploded
                      ? t('coldchain.controls.assembled')
                      : t('coldchain.controls.exploded')}
                  </span>
                </button>
              )}

              {/* 3-State Thermal Simulator */}
              <div className="flex items-center gap-0.5 rounded-lg bg-neutral-100 p-0.5 dark:bg-neutral-800">
                <button
                  type="button"
                  onClick={() => setThermalMode('nominal')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                    thermalMode === 'nominal'
                      ? 'bg-emerald-600 text-white'
                      : 'text-neutral-700 hover:text-neutral-950 dark:text-neutral-300 dark:hover:text-white'
                  }`}
                >
                  <Thermometer className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className={isBangla ? 'font-bangla' : undefined}>
                    {t('coldchain.controls.modeNominal')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setThermalMode('heat')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                    thermalMode === 'heat'
                      ? 'bg-red-600 text-white'
                      : 'text-neutral-700 hover:text-neutral-950 dark:text-neutral-300 dark:hover:text-white'
                  }`}
                >
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className={isBangla ? 'font-bangla' : undefined}>
                    {t('coldchain.controls.modeHeat')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setThermalMode('freeze')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                    thermalMode === 'freeze'
                      ? 'bg-sky-600 text-white'
                      : 'text-neutral-700 hover:text-neutral-950 dark:text-neutral-300 dark:hover:text-white'
                  }`}
                >
                  <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className={isBangla ? 'font-bangla' : undefined}>
                    {t('coldchain.controls.modeFreeze')}
                  </span>
                </button>
              </div>

              {isWebGLActive && (
                <>
                  {/* Camera Presets */}
                  <div className="hidden items-center gap-1 md:flex">
                    {(['overview', 'vials', 'telemetry'] as const).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          if (preset === 'vials') setExploded(true);
                          setCameraPreset(preset);
                        }}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                          cameraPreset === preset
                            ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
                            : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800'
                        }`}
                      >
                        <Camera className="h-3 w-3" aria-hidden="true" />
                        <span className={isBangla ? 'font-bangla' : undefined}>
                          {t(`coldchain.camera.${preset}`)}
                        </span>
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setAutoRotate((v) => !v)}
                    className="btn-ghost btn-sm whitespace-nowrap"
                    aria-label={t('coldchain.controls.orbit')}
                  >
                    {autoRotate ? (
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span className={`hidden sm:inline ${isBangla ? 'font-bangla' : ''}`}>
                      {t('coldchain.controls.orbit')}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleResetCamera}
                    className="btn-ghost btn-sm whitespace-nowrap"
                    aria-label={t('coldchain.controls.reset')}
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className={`hidden sm:inline ${isBangla ? 'font-bangla' : ''}`}>
                      {t('coldchain.controls.reset')}
                    </span>
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setDockCollapsed((c) => !c)}
              className="btn-ghost btn-sm whitespace-nowrap"
              aria-expanded={!dockCollapsed}
            >
              <Box className="h-3.5 w-3.5" aria-hidden="true" />
              <span className={isBangla ? 'font-bangla' : undefined}>
                {t('coldchain.controls.parts')}
              </span>
              {dockCollapsed ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>

          {!dockCollapsed && (
            <div className="mt-2 flex items-center gap-1.5 overflow-x-auto border-t border-neutral-200 pt-2 dark:border-neutral-800">
              {PART_IDS.map((id) => {
                const active = selectedPartId === id;
                const shortLabel = COLD_CHAIN_PARTS[id].title[language].split('(')[0].trim();
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleSelectPart(id)}
                    className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-emerald-600 text-white'
                        : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700'
                    }`}
                  >
                    {shortLabel}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
