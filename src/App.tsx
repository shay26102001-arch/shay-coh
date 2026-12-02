import { useCallback, useEffect, useState } from 'react';
import { TALL_RELIEF_CM } from './architecture/apartmentPlan';
import { ExhibitionHud } from './components/ExhibitionHud';
import { MemorySpaceCanvas } from './three/MemorySpaceCanvas';
import { CameraPresetId, SubstanceMode } from './types/simulation';

export default function App() {
  const [substance, setSubstance] = useState<SubstanceMode>('silver_liquid');
  const [sequenceProgress, setSequenceProgress] = useState<number>(0);
  const [reliefCm, setReliefCm] = useState<number>(TALL_RELIEF_CM);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [cameraPreset, setCameraPreset] =
    useState<CameraPresetId>('axonometric');
  const [cameraTrigger, setCameraTrigger] = useState<number>(0);
  const [pulseTrigger, setPulseTrigger] = useState<number>(0);
  const [replayTrigger, setReplayTrigger] = useState<number>(0);
  const [scrubCommand, setScrubCommand] = useState<{
    progress: number;
    seq: number;
  } | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) {
      setIsPlaying(false);
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'h' || e.key === 'H' || e.key === 'י') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSelectCamera = (id: CameraPresetId) => {
    setCameraPreset(id);
    setCameraTrigger((n) => n + 1);
  };

  const handleReplay = useCallback(() => {
    setSequenceProgress(0);
    setReliefCm(TALL_RELIEF_CM);
    setReplayTrigger((n) => n + 1);
    setIsPlaying(true);
  }, []);

  const handleScrubProgress = useCallback((progress: number) => {
    setSequenceProgress(progress);
    setScrubCommand((prev) => ({
      progress,
      seq: (prev?.seq ?? 0) + 1,
    }));
  }, []);

  const handleSequenceUpdate = useCallback((progress: number, cm: number) => {
    setSequenceProgress(progress);
    setReliefCm(cm);
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#f3ede1]">
      <MemorySpaceCanvas
        substance={substance}
        flowSpeed={1.0}
        isPlaying={isPlaying}
        cameraPreset={cameraPreset}
        cameraTrigger={cameraTrigger}
        pulseTrigger={pulseTrigger}
        replayTrigger={replayTrigger}
        scrubCommand={scrubCommand}
        onSequenceUpdate={handleSequenceUpdate}
      />

      <ExhibitionHud
        substance={substance}
        sequenceProgress={sequenceProgress}
        reliefCm={reliefCm}
        isPlaying={isPlaying}
        cameraPreset={cameraPreset}
        dockCollapsed={dockCollapsed}
        onSelectSubstance={setSubstance}
        onScrubProgress={handleScrubProgress}
        onReplay={handleReplay}
        onTogglePlay={() => setIsPlaying((p) => !p)}
        onTriggerPulse={() => setPulseTrigger((n) => n + 1)}
        onSelectCamera={handleSelectCamera}
        onToggleDock={() => setDockCollapsed((c) => !c)}
      />
    </main>
  );
}
