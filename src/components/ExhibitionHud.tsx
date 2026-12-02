import React from 'react';
import {
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  CAMERA_PRESETS,
  SUBSTANCE_PRESETS,
} from '../architecture/apartmentPlan';
import { CameraPresetId, SubstanceMode } from '../types/simulation';

interface ExhibitionHudProps {
  substance: SubstanceMode;
  sequenceProgress: number;
  reliefCm: number;
  isPlaying: boolean;
  cameraPreset: CameraPresetId;
  dockCollapsed: boolean;
  onSelectSubstance: (mode: SubstanceMode) => void;
  onScrubProgress: (progress: number) => void;
  onReplay: () => void;
  onTogglePlay: () => void;
  onTriggerPulse: () => void;
  onSelectCamera: (id: CameraPresetId) => void;
  onToggleDock: () => void;
}

export const ExhibitionHud: React.FC<ExhibitionHudProps> = ({
  substance,
  sequenceProgress,
  isPlaying,
  cameraPreset,
  dockCollapsed,
  onSelectSubstance,
  onScrubProgress,
  onReplay,
  onTogglePlay,
  onTriggerPulse,
  onSelectCamera,
  onToggleDock,
}) => {
  return (
    <>
      {/* Minimal Top-Right Title Only */}
      <header className="pointer-events-none fixed top-6 right-6 z-20 select-none">
        <h1 className="font-display text-2xl sm:text-[26px] font-normal tracking-tight text-[#2a241c]/85 leading-tight">
          חלל פנינה
        </h1>
      </header>

      {/* Collapsible Bottom Control Dock */}
      <div
        className="fixed bottom-5 left-1/2 z-20 w-[min(960px,95vw)] -translate-x-1/2 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
        style={{
          transform: dockCollapsed
            ? 'translate(-50%, calc(100% + 22px))'
            : 'translate(-50%, 0)',
        }}
      >
        <div className="flex justify-center mb-2">
          <button
            type="button"
            onClick={onToggleDock}
            className="flex items-center gap-1.5 px-3 py-1 text-[11px] font-medium text-[#5e564a] hover:text-[#24201b] bg-[#faf6ee]/95 border border-[#24201b]/10 rounded-md shadow-xs transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#24201b]"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>הצג פקדים</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>הסתר פקדים</span>
              </>
            )}
          </button>
        </div>

        <div className="bg-[#faf6ee]/95 border border-[#24201b]/10 rounded-lg shadow-[0_12px_32px_-12px_rgba(36,32,27,0.12)] px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
            {/* Camera Presets */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-[#6b6255] ml-1 whitespace-nowrap">
                מבט
              </span>
              <div className="flex items-center gap-0.5 p-0.5 bg-[#ede6d8] rounded-md">
                {CAMERA_PRESETS.map((preset) => {
                  const active = cameraPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onSelectCamera(preset.id)}
                      className={`px-2.5 py-1 text-xs rounded-[5px] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#24201b] ${
                        active
                          ? 'bg-[#faf6ee] text-[#24201b] font-medium shadow-xs'
                          : 'text-[#6b6255] hover:text-[#24201b]'
                      }`}
                    >
                      {preset.labelHe}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Unified Liquid Material Finishes */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-[#6b6255] ml-1 whitespace-nowrap">
                חומר
              </span>
              <div className="flex items-center gap-0.5 p-0.5 bg-[#ede6d8] rounded-md">
                {SUBSTANCE_PRESETS.map((preset) => {
                  const active = substance === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onSelectSubstance(preset.id)}
                      className={`flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-[5px] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#24201b] ${
                        active
                          ? 'bg-[#faf6ee] text-[#24201b] font-medium shadow-xs'
                          : 'text-[#6b6255] hover:text-[#24201b]'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-[2px] border border-[#24201b]/15 shrink-0"
                        style={{ backgroundColor: preset.swatchPrimary }}
                        aria-hidden="true"
                      />
                      <span>{preset.labelHe}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Overflow & Drainage Sequence Scrubber */}
            <div className="flex items-center gap-2.5">
              <label
                htmlFor="sequence-scrubber"
                className="text-[11px] text-[#6b6255] whitespace-nowrap"
              >
                שלב
              </label>
              <input
                id="sequence-scrubber"
                type="range"
                min={0}
                max={1}
                step={0.005}
                value={sequenceProgress}
                onChange={(e) => onScrubProgress(parseFloat(e.target.value))}
                className="gallery-slider w-24"
              />
              <span className="text-xs text-[#24201b] tabular-nums w-10 text-left whitespace-nowrap">
                {Math.round(sequenceProgress * 100)}%
              </span>
            </div>

            {/* Motion & Sequence Actions */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onReplay}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#24201b] bg-[#ede6d8] hover:bg-[#e3dac9] rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#24201b]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>התחל מחדש</span>
              </button>

              <button
                type="button"
                onClick={onTogglePlay}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#24201b] bg-[#ede6d8] hover:bg-[#e3dac9] rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#24201b]"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>השהיה</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>המשך</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onTriggerPulse}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#faf6ee] bg-[#24201b] hover:bg-[#3a342c] rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#24201b]"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>גל זרימה</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
