import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Music2,
  Pause,
  Play,
  Plus,
  Save,
  Trash2,
  CopyPlus,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import {
  PLATFORMS,
  SLIDE_THEMES,
  VIDEO_PRESETS,
  createDefaultSlides,
  generateCaptionKit,
  getPresetById,
} from '../lib/platforms';
import {
  exportSlideshowVideo,
  preloadSlideImages,
  renderSlideFrame,
} from '../lib/videoEngine';
import { saveVideoProject } from '../lib/supabase';
import {
  calculateGenerationCost,
  debitGenerationCredits,
  isVipActive,
  refundGenerationCredits,
  type MemberProfile,
} from '../lib/membership';
import { t, type Lang } from '../lib/i18n';
import type {
  AudioMode,
  PlatformId,
  StudioSeed,
  TransitionId,
  VideoProjectRow,
  VideoSlide,
} from '../types';

interface VideoStudioProps {
  lang: Lang;
  profile: MemberProfile | null;
  seed: StudioSeed | null;
  loadedProject: VideoProjectRow | null;
  onProjectSaved: () => void;
  onCreditsChanged: () => void;
  onOpenMembership: () => void;
}

export function VideoStudio({
  lang,
  profile,
  seed,
  loadedProject,
  onProjectSaved,
  onCreditsChanged,
  onOpenMembership,
}: VideoStudioProps) {
  const [projectId, setProjectId] = useState<number | undefined>(undefined);
  const [projectTitle, setProjectTitle] = useState('Multi-Platform Promo Reel');
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [presetId, setPresetId] = useState('tiktok');
  const [targetPlatforms, setTargetPlatforms] = useState<Array<Exclude<PlatformId, 'other'>>>([
    'tiktok',
    'instagram',
    'shopee',
    'rednote',
  ]);
  const [slides, setSlides] = useState<VideoSlide[]>(createDefaultSlides);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [showSafeZone, setShowSafeZone] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);
  const [audioMode, setAudioMode] = useState<AudioMode>('pulse');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [copiedPlatform, setCopiedPlatform] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageMapRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const playbackRef = useRef({ elapsedSec: 0, lastTs: 0 });

  const preset = useMemo(() => getPresetById(presetId), [presetId]);
  const totalDurationSec = useMemo(
    () => slides.reduce((sum, s) => sum + Math.max(1, s.durationSec), 0),
    [slides]
  );
  const activeSlide = slides[selectedIndex] ?? slides[0];
  const captionKit = useMemo(
    () => generateCaptionKit(projectTitle, slides, targetPlatforms),
    [projectTitle, slides, targetPlatforms]
  );
  const vip = isVipActive(profile);
  const cost = useMemo(
    () => calculateGenerationCost(preset, slides.length, audioMode, vip),
    [preset, slides.length, audioMode, vip]
  );

  // Hydrate from URL Hub "Remake in Studio" seed
  useEffect(() => {
    if (!seed) return;
    setProjectId(undefined);
    setProjectTitle(seed.title);
    setPresetId(seed.presetId);
    setSourceUrl(seed.sourceUrl ?? null);
    setSlides(seed.slides);
    setSelectedIndex(0);
    playbackRef.current.elapsedSec = 0;
    const p = getPresetById(seed.presetId).platform;
    setTargetPlatforms((prev) => (prev.includes(p) ? prev : [p, ...prev]));
  }, [seed]);

  // Hydrate from Library saved project
  useEffect(() => {
    if (!loadedProject) return;
    setProjectId(loadedProject.id);
    setProjectTitle(loadedProject.title);
    setSourceUrl(loadedProject.source_url);
    const matchingPreset = VIDEO_PRESETS.find(
      (p) => p.aspectRatio === loadedProject.aspect_ratio
    );
    if (matchingPreset) setPresetId(matchingPreset.id);
    const validTargets = loadedProject.target_platforms.filter(
      (t): t is Exclude<PlatformId, 'other'> => t !== 'other'
    );
    if (validTargets.length > 0) setTargetPlatforms(validTargets);
    if (Array.isArray(loadedProject.slides) && loadedProject.slides.length > 0) {
      setSlides(loadedProject.slides);
      setSelectedIndex(0);
    }
    playbackRef.current.elapsedSec = 0;
  }, [loadedProject]);

  // Preload uploaded slide images whenever slides change
  useEffect(() => {
    let active = true;
    preloadSlideImages(slides).then((map) => {
      if (active) imageMapRef.current = map;
    });
    return () => {
      active = false;
    };
  }, [slides]);

  // Live preview render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || slides.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    playbackRef.current.lastTs = performance.now();

    const draw = (ts: number) => {
      const dt = Math.min(0.1, Math.max(0, (ts - playbackRef.current.lastTs) / 1000));
      playbackRef.current.lastTs = ts;

      let slideIndex = Math.min(selectedIndex, slides.length - 1);
      let localProgress = 0.65;
      let totalProgress = 0;

      if (isPlaying) {
        playbackRef.current.elapsedSec =
          (playbackRef.current.elapsedSec + dt) % Math.max(1, totalDurationSec);
        const cur = playbackRef.current.elapsedSec;
        totalProgress = cur / Math.max(1, totalDurationSec);

        let acc = 0;
        for (let i = 0; i < slides.length; i += 1) {
          const d = Math.max(1, slides[i].durationSec);
          if (cur < acc + d) {
            slideIndex = i;
            localProgress = (cur - acc) / d;
            break;
          }
          acc += d;
        }
      } else {
        const prefix = slides
          .slice(0, slideIndex)
          .reduce((acc, s) => acc + Math.max(1, s.durationSec), 0);
        totalProgress = (prefix + Math.max(1, slides[slideIndex].durationSec) * 0.65) / Math.max(1, totalDurationSec);
      }

      renderSlideFrame({
        ctx,
        width: canvas.width,
        height: canvas.height,
        slide: slides[slideIndex],
        preset,
        localProgress,
        totalProgress,
        slideIndex,
        totalSlides: slides.length,
        imageMap: imageMapRef.current,
        showSafeZone,
      });

      if (isPlaying) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [slides, selectedIndex, isPlaying, preset, showSafeZone, totalDurationSec]);

  function updateSlide(patch: Partial<VideoSlide>) {
    setSlides((prev) =>
      prev.map((slide, idx) => (idx === selectedIndex ? { ...slide, ...patch } : slide))
    );
  }

  function addSlide() {
    const next: VideoSlide = {
      id: `slide-${Date.now()}`,
      badge: `STEP ${slides.length + 1}`,
      headline: 'New slide headline',
      subtitle: 'Keep it crisp and scannable inside the safe zone.',
      cta: 'Next →',
      durationSec: 3,
      transition: 'slide-up',
      themeId: SLIDE_THEMES[slides.length % SLIDE_THEMES.length].id,
    };
    setSlides((prev) => [...prev, next]);
    setSelectedIndex(slides.length);
  }

  function duplicateSlide() {
    if (!activeSlide) return;
    const copy: VideoSlide = { ...activeSlide, id: `slide-copy-${Date.now()}` };
    const next = [...slides];
    next.splice(selectedIndex + 1, 0, copy);
    setSlides(next);
    setSelectedIndex(selectedIndex + 1);
  }

  function deleteSlide(idx: number) {
    if (slides.length <= 1) return;
    const next = slides.filter((_, i) => i !== idx);
    setSlides(next);
    setSelectedIndex(Math.max(0, Math.min(idx, next.length - 1)));
  }

  function moveSlide(dir: -1 | 1) {
    const target = selectedIndex + dir;
    if (target < 0 || target >= slides.length) return;
    const next = [...slides];
    const [item] = next.splice(selectedIndex, 1);
    next.splice(target, 0, item);
    setSlides(next);
    setSelectedIndex(target);
  }

  function handleImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateSlide({ imageDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  function handleAudioUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      setAudioFile(file);
      setAudioMode('upload');
    }
    e.target.value = '';
  }

  function toggleTargetPlatform(pid: Exclude<PlatformId, 'other'>) {
    setTargetPlatforms((prev) => {
      if (prev.includes(pid)) {
        return prev.length > 1 ? prev.filter((x) => x !== pid) : prev;
      }
      return [...prev, pid];
    });
  }

  async function handleExport() {
    setExporting(true);
    setExportProgress(0);
    setExportMessage(null);
    let debitTxId: number | undefined;

    try {
      if (profile) {
        if (profile.credits_balance < cost.activeCost) {
          setExportMessage(t(lang, 'insufficientCredits'));
          setExporting(false);
          onOpenMembership();
          return;
        }
        const debit = await debitGenerationCredits(
          cost.activeCost,
          `Export: ${projectTitle.slice(0, 80)} (${preset.label})`
        );
        if (!debit.ok) {
          throw new Error(debit.error || t(lang, 'insufficientCredits'));
        }
        debitTxId = debit.transactionId;
        onCreditsChanged();
      }

      const { blob, extension } = await exportSlideshowVideo({
        slides,
        preset,
        audioMode,
        audioFile,
        onProgress: setExportProgress,
      });
      const slug = projectTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'snapstudio-video';
      const downloadUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `${slug}-${preset.id}.${extension}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(downloadUrl), 4000);
      const mb = (blob.size / (1024 * 1024)).toFixed(2);
      const costNote = profile ? ` · -${cost.activeCost} ${t(lang, 'credits')}` : '';
      setExportMessage(`Exported ${extension.toUpperCase()} (${mb} MB) · ${preset.exportWidth}×${preset.exportHeight}${costNote}`);
    } catch (err) {
      if (debitTxId) {
        await refundGenerationCredits(debitTxId, 'Automatic refund: export failed');
        onCreditsChanged();
        setExportMessage(
          `${err instanceof Error ? err.message : 'Export failed.'} — ${t(lang, 'autoRefundNote')}`
        );
      } else {
        setExportMessage(err instanceof Error ? err.message : 'Export failed.');
      }
    } finally {
      setExporting(false);
    }
  }

  async function handleSaveProject() {
    setSaving(true);
    setSaveMessage(null);
    const { row, error } = await saveVideoProject({
      id: projectId,
      title: projectTitle.trim() || 'Untitled Video Project',
      target_platforms: targetPlatforms,
      aspect_ratio: preset.aspectRatio,
      resolution: `${preset.width}x${preset.height}`,
      fps: preset.fps,
      duration_seconds: totalDurationSec,
      slides,
      caption_kit: captionKit,
      source_url: sourceUrl,
    });
    setSaving(false);
    if (error || !row) {
      setSaveMessage(error || 'Could not save to Supabase.');
      return;
    }
    setProjectId(row.id);
    setSaveMessage('Saved to Supabase library');
    onProjectSaved();
    setTimeout(() => setSaveMessage(null), 3500);
  }

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPlatform(key);
      setTimeout(() => setCopiedPlatform(null), 1800);
    } catch {
      // ignore
    }
  }

  return (
    <div className="studio-container">
      {/* Studio Top Bar */}
      <div className="studio-toolbar">
        <div className="studio-title-wrap">
          <input
            type="text"
            className="studio-title-input"
            value={projectTitle}
            onChange={(e) => setProjectTitle(e.target.value)}
            aria-label="Project title"
          />
          <span className="meta-mono">
            {preset.aspectRatio} · {preset.width}×{preset.height} · {totalDurationSec}s ·{' '}
            {t(lang, 'exportCostLabel')}: {cost.activeCost} {t(lang, 'credits')}
            {!vip && ` (VIP: ${cost.vipCost})`}
          </span>
        </div>
        <div className="studio-toolbar-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={handleSaveProject}
            disabled={saving}
          >
            {saving ? <Loader2 size={15} className="spin" /> : <Save size={15} />}
            <span>{saveMessage || (projectId ? 'Update Cloud' : 'Save Project')}</span>
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={handleExport}
            disabled={exporting}
          >
            {exporting ? (
              <>
                <Loader2 size={16} className="spin" />
                <span>Rendering {exportProgress}%</span>
              </>
            ) : (
              <>
                <Download size={16} />
                <span>Export Video</span>
              </>
            )}
          </button>
        </div>
      </div>

      {exportMessage && (
        <div className="studio-notice" role="status">
          <Check size={15} />
          <span>{exportMessage}</span>
        </div>
      )}

      {/* Main 3-Column Studio Workbench */}
      <div className="studio-grid">
        {/* Column 1: Preset & Slide List */}
        <aside className="studio-panel">
          <div className="panel-group">
            <label className="panel-label" htmlFor="preset-select">
              Format Preset
            </label>
            <select
              id="preset-select"
              className="studio-select"
              value={presetId}
              onChange={(e) => setPresetId(e.target.value)}
            >
              {VIDEO_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} ({p.aspectRatio} · {p.width}×{p.height})
                </option>
              ))}
            </select>
            <p className="panel-hint">{preset.safeZone.note}</p>
          </div>

          <div className="panel-group">
            <div className="panel-label-row">
              <span className="panel-label">Slides ({slides.length})</span>
              <button type="button" className="btn-mini" onClick={addSlide}>
                <Plus size={13} />
                Add
              </button>
            </div>
            <div className="slides-list">
              {slides.map((s, idx) => (
                <div
                  key={s.id}
                  className={`slide-row ${idx === selectedIndex ? 'active' : ''}`}
                >
                  <button
                    type="button"
                    className="slide-row-btn"
                    onClick={() => {
                      setSelectedIndex(idx);
                      setIsPlaying(false);
                    }}
                  >
                    <span className="slide-index">0{idx + 1}</span>
                    <span className="slide-row-text">
                      <strong>{s.headline || 'Untitled slide'}</strong>
                      <small>
                        {s.durationSec}s · {s.transition}
                      </small>
                    </span>
                  </button>
                  {slides.length > 1 && (
                    <button
                      type="button"
                      className="icon-btn-muted"
                      onClick={() => deleteSlide(idx)}
                      title="Delete slide"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="panel-group">
            <span className="panel-label">Audio Track</span>
            <div className="segmented">
              <button
                type="button"
                className={audioMode === 'none' ? 'active' : ''}
                onClick={() => setAudioMode('none')}
              >
                None
              </button>
              <button
                type="button"
                className={audioMode === 'pulse' ? 'active' : ''}
                onClick={() => setAudioMode('pulse')}
              >
                Pulse Beat
              </button>
              <label className={`seg-upload ${audioMode === 'upload' ? 'active' : ''}`}>
                <Music2 size={13} />
                <span>File</span>
                <input type="file" accept="audio/*" hidden onChange={handleAudioUpload} />
              </label>
            </div>
            {audioFile && audioMode === 'upload' && (
              <p className="panel-hint">Track: {audioFile.name}</p>
            )}
          </div>
        </aside>

        {/* Column 2: Live Canvas Stage */}
        <section className="studio-stage" aria-label="Video preview stage">
          <div className="stage-controls">
            <button
              type="button"
              className="btn-mini"
              onClick={() => setIsPlaying((p) => !p)}
            >
              {isPlaying ? <Pause size={14} /> : <Play size={14} />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              className={`btn-mini ${showSafeZone ? 'active' : ''}`}
              onClick={() => setShowSafeZone((s) => !s)}
            >
              {showSafeZone ? <Eye size={14} /> : <EyeOff size={14} />}
              <span>Safe Zone</span>
            </button>
          </div>

          <div className="canvas-frame">
            <canvas
              ref={canvasRef}
              width={preset.exportWidth}
              height={preset.exportHeight}
              className="preview-canvas"
              style={{
                aspectRatio: `${preset.exportWidth} / ${preset.exportHeight}`,
              }}
            />
          </div>

          <p className="stage-footnote">
            Safe-zone guides appear only in preview and are stripped automatically on export.
          </p>
        </section>

        {/* Column 3: Slide Editor */}
        <aside className="studio-panel">
          {activeSlide && (
            <>
              <div className="panel-label-row">
                <span className="panel-label">Edit Slide 0{selectedIndex + 1}</span>
                <div className="mini-group">
                  <button
                    type="button"
                    className="icon-btn-muted"
                    onClick={() => moveSlide(-1)}
                    disabled={selectedIndex === 0}
                    title="Move earlier"
                  >
                    <ChevronLeft size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn-muted"
                    onClick={() => moveSlide(1)}
                    disabled={selectedIndex === slides.length - 1}
                    title="Move later"
                  >
                    <ChevronRight size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn-muted"
                    onClick={duplicateSlide}
                    title="Duplicate slide"
                  >
                    <CopyPlus size={14} />
                  </button>
                </div>
              </div>

              <div className="field">
                <label htmlFor="slide-badge">Hook / Promo Badge</label>
                <input
                  id="slide-badge"
                  type="text"
                  value={activeSlide.badge}
                  onChange={(e) => updateSlide({ badge: e.target.value })}
                  placeholder="e.g. RM29 PROMO"
                />
              </div>

              <div className="field">
                <label htmlFor="slide-headline">Headline</label>
                <textarea
                  id="slide-headline"
                  rows={2}
                  value={activeSlide.headline}
                  onChange={(e) => updateSlide({ headline: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="slide-subtitle">Subtitle</label>
                <textarea
                  id="slide-subtitle"
                  rows={2}
                  value={activeSlide.subtitle}
                  onChange={(e) => updateSlide({ subtitle: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="slide-cta">Call to Action</label>
                <input
                  id="slide-cta"
                  type="text"
                  value={activeSlide.cta}
                  onChange={(e) => updateSlide({ cta: e.target.value })}
                  placeholder="Link in bio / Beg kuning"
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="slide-duration">Duration (s)</label>
                  <input
                    id="slide-duration"
                    type="number"
                    min={1}
                    max={15}
                    step={0.5}
                    value={activeSlide.durationSec}
                    onChange={(e) =>
                      updateSlide({
                        durationSec: Math.max(1, Math.min(15, Number(e.target.value) || 3)),
                      })
                    }
                  />
                </div>
                <div className="field">
                  <label htmlFor="slide-transition">Transition</label>
                  <select
                    id="slide-transition"
                    value={activeSlide.transition}
                    onChange={(e) =>
                      updateSlide({ transition: e.target.value as TransitionId })
                    }
                  >
                    <option value="zoom">Zoom</option>
                    <option value="slide-up">Slide Up</option>
                    <option value="fade">Fade</option>
                    <option value="cut">Hard Cut</option>
                  </select>
                </div>
              </div>

              <div className="field">
                <label>Editorial Theme</label>
                <div className="theme-swatches">
                  {SLIDE_THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`swatch ${activeSlide.themeId === t.id ? 'active' : ''}`}
                      style={{
                        background: `linear-gradient(135deg, ${t.bgStart}, ${t.bgEnd})`,
                      }}
                      title={t.name}
                      onClick={() => updateSlide({ themeId: t.id })}
                    >
                      <span style={{ backgroundColor: t.accent }} />
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label>Background Image</label>
                <div className="upload-row">
                  <label className="btn-secondary upload-label">
                    <ImagePlus size={15} />
                    <span>{activeSlide.imageDataUrl ? 'Replace Photo' : 'Upload Photo'}</span>
                    <input type="file" accept="image/*" hidden onChange={handleImageUpload} />
                  </label>
                  {activeSlide.imageDataUrl && (
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => updateSlide({ imageDataUrl: undefined })}
                    >
                      <X size={14} />
                      <span>Clear</span>
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </aside>
      </div>

      {/* Multi-Platform Caption & Hashtag Kit */}
      <section className="caption-kit-section" aria-labelledby="caption-kit-heading">
        <div className="section-header">
          <h2 id="caption-kit-heading">Multi-platform caption &amp; hashtag kit</h2>
          <p>Toggle target channels to generate ready-to-paste copy tailored to each platform.</p>
        </div>

        <div className="target-chips">
          {PLATFORMS.map((p) => {
            const on = targetPlatforms.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                className={`platform-chip ${on ? 'active' : ''}`}
                style={
                  on
                    ? { borderColor: p.accent, backgroundColor: p.accentSoft, color: p.accent }
                    : undefined
                }
                onClick={() => toggleTargetPlatform(p.id)}
              >
                <span className="platform-dot" style={{ backgroundColor: p.accent }} />
                {p.name}
              </button>
            );
          })}
        </div>

        <div className="captions-grid">
          {Object.values(captionKit).map((item) => {
            const spec = PLATFORMS.find((p) => p.id === item.platform);
            const fullText = `${item.caption}\n\n${item.hashtags}`;
            return (
              <div key={item.platform} className="caption-card">
                <div className="caption-card-top">
                  <span className="spec-name">
                    <span className="platform-dot" style={{ backgroundColor: spec?.accent }} />
                    {spec?.name}
                  </span>
                  <button
                    type="button"
                    className="btn-mini"
                    onClick={() => copyText(item.platform, fullText)}
                  >
                    {copiedPlatform === item.platform ? <Check size={13} /> : <Copy size={13} />}
                    <span>{copiedPlatform === item.platform ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <p className="caption-body">{item.caption}</p>
                <p className="caption-tags">{item.hashtags}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
