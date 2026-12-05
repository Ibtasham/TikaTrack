import * as THREE from 'three';

import { THERMAL_MODES, type ThermalMode } from './coldChainData';

export function drawLcdCanvas(canvas: HTMLCanvasElement, mode: ThermalMode): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const info = THERMAL_MODES[mode];
  const bg =
    mode === 'heat' ? '#2d1208' : mode === 'freeze' ? '#082032' : '#08221b';
  const border =
    mode === 'heat' ? '#f97316' : mode === 'freeze' ? '#38bdf8' : '#10b981';
  const badgeColor =
    mode === 'heat' ? '#fdba74' : mode === 'freeze' ? '#7dd3fc' : '#6ee7b7';
  const subColor =
    mode === 'heat' ? '#fca5a5' : mode === 'freeze' ? '#bae6fd' : '#a7f3d0';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = border;
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

  ctx.fillStyle = badgeColor;
  ctx.font = 'bold 24px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(info.lcdCode, 28, 48);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 88px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(info.tempLabel, 28, 150);

  ctx.fillStyle = subColor;
  ctx.font = '600 21px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(info.lcdSub, 28, 206);
}

export interface VialLabelConfig {
  code: string;
  subtitle: string;
  accentHex: string;
  vvmType: 'VVM-2' | 'VVM-14' | 'VVM-30';
  freezeSensitive: boolean;
}

export function drawVialLabelCanvas(
  canvas: HTMLCanvasElement,
  config: VialLabelConfig,
  mode: ThermalMode,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Top clinical color band
  ctx.fillStyle = config.accentHex;
  ctx.fillRect(0, 0, canvas.width, 36);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(config.code, 22, 92);

  ctx.fillStyle = '#475569';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText(config.subtitle, 22, 128);

  // Freeze/Heat lab standard line at bottom-left
  ctx.fillStyle =
    mode === 'freeze' && config.freezeSensitive ? '#b91c1c' : '#334155';
  ctx.font = 'bold 17px ui-monospace, SFMono-Regular, monospace';
  const bottomTag =
    mode === 'freeze' && config.freezeSensitive
      ? 'SHAKE TEST!'
      : config.freezeSensitive
        ? 'NEVER FREEZE'
        : config.vvmType;
  ctx.fillText(bottomTag, 22, 166);

  // WHO Vaccine Vial Monitor (VVM) square-inside-purple-circle
  const cx = canvas.width - 68;
  const cy = 102;
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.fillStyle = '#581c87';
  ctx.fill();

  let squareHex = '#ffffff';
  let vvmStatusText = `${config.vvmType} OK`;
  if (mode === 'heat') {
    if (config.vvmType === 'VVM-2') {
      squareHex = '#4c1d95';
      vvmStatusText = 'VVM-2 FAIL';
    } else if (config.vvmType === 'VVM-14') {
      squareHex = '#a78bfa';
      vvmStatusText = 'VVM-14 WARN';
    } else {
      squareHex = '#ddd6fe';
      vvmStatusText = 'VVM-30 WARM';
    }
  } else if (mode === 'freeze' && config.freezeSensitive) {
    squareHex = '#e0f2fe';
    vvmStatusText = 'FRZ RISK';
  }

  ctx.fillStyle = squareHex;
  ctx.fillRect(cx - 15, cy - 15, 30, 30);

  ctx.fillStyle =
    mode === 'heat' && config.vvmType === 'VVM-2' ? '#b91c1c' : '#334155';
  ctx.font = 'bold 14px ui-monospace, SFMono-Regular, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(vvmStatusText, cx, cy + 54);
  ctx.textAlign = 'left';
}

export function drawCarrierPlacardCanvas(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#10b981';
  ctx.fillRect(0, 0, 18, canvas.height);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('EPI COLD CHAIN · E004', 40, 62);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 22px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText('HOLD TIME 42H · +2°C TO +8°C', 40, 104);
}

export function createConfiguredCanvasTexture(
  width: number,
  height: number,
  draw: (canvas: HTMLCanvasElement) => void,
  anisotropy = 4,
): { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return { canvas, texture };
}
