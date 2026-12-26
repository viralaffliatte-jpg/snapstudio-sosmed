import type { AudioMode, VideoSlide } from '../types';
import { getThemeById, type VideoPreset } from './platforms';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      if (lines.length >= maxLines - 1) {
        current = words.slice(i).join(' ');
        break;
      }
      current = words[i];
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

export async function preloadSlideImages(
  slides: VideoSlide[]
): Promise<Map<string, HTMLImageElement>> {
  const map = new Map<string, HTMLImageElement>();
  await Promise.all(
    slides.map(
      (slide) =>
        new Promise<void>((resolve) => {
          if (!slide.imageDataUrl) {
            resolve();
            return;
          }
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            map.set(slide.id, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = slide.imageDataUrl;
        })
    )
  );
  return map;
}

export interface RenderFrameOptions {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  slide: VideoSlide;
  preset: VideoPreset;
  localProgress: number; // 0..1 inside current slide
  totalProgress: number; // 0..1 across whole video
  slideIndex: number;
  totalSlides: number;
  imageMap: Map<string, HTMLImageElement>;
  showSafeZone: boolean;
}

export function renderSlideFrame({
  ctx,
  width,
  height,
  slide,
  preset,
  localProgress,
  totalProgress,
  slideIndex,
  totalSlides,
  imageMap,
  showSafeZone,
}: RenderFrameOptions): void {
  const theme = getThemeById(slide.themeId);
  const clampedLocal = Math.max(0, Math.min(1, localProgress));
  const easeOut = 1 - Math.pow(1 - Math.min(1, clampedLocal * 4), 3);

  ctx.save();

  // Base gradient background
  const grad = ctx.createLinearGradient(0, 0, width * 0.85, height);
  grad.addColorStop(0, theme.bgStart);
  grad.addColorStop(1, theme.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle geometric editorial glow shapes
  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = theme.accent;
  ctx.beginPath();
  ctx.arc(width * 0.86, height * 0.18, Math.min(width, height) * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.08;
  ctx.beginPath();
  ctx.arc(width * 0.12, height * 0.84, Math.min(width, height) * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Optional uploaded image with Ken Burns cover-crop
  const bgImg = imageMap.get(slide.id);
  if (bgImg && bgImg.naturalWidth > 0 && bgImg.naturalHeight > 0) {
    const scaleBase = Math.max(width / bgImg.naturalWidth, height / bgImg.naturalHeight);
    const kenBurns = slide.transition === 'zoom' ? 1.03 + clampedLocal * 0.09 : 1.02 + clampedLocal * 0.04;
    const drawW = bgImg.naturalWidth * scaleBase * kenBurns;
    const drawH = bgImg.naturalHeight * scaleBase * kenBurns;
    const dx = (width - drawW) / 2;
    const dy = (height - drawH) / 2;
    ctx.drawImage(bgImg, dx, dy, drawW, drawH);

    // Legibility gradient scrim over image
    const scrim = ctx.createLinearGradient(0, 0, 0, height);
    scrim.addColorStop(0, 'rgba(10, 12, 16, 0.35)');
    scrim.addColorStop(0.5, 'rgba(10, 12, 16, 0.42)');
    scrim.addColorStop(1, 'rgba(10, 12, 16, 0.78)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);
  }

  // Transition transform for foreground content
  let offsetY = 0;
  let contentAlpha = 1;
  if (slide.transition === 'fade') {
    contentAlpha = Math.min(1, clampedLocal * 5);
  } else if (slide.transition === 'slide-up') {
    offsetY = (1 - easeOut) * (height * 0.055);
    contentAlpha = Math.min(1, clampedLocal * 5.5);
  } else if (slide.transition === 'zoom') {
    offsetY = (1 - easeOut) * (height * 0.025);
  }

  const safeLeft = (preset.safeZone.leftPct / 100) * width;
  const safeRight = (preset.safeZone.rightPct / 100) * width;
  const safeTop = (preset.safeZone.topPct / 100) * height;
  const safeBottom = (preset.safeZone.bottomPct / 100) * height;
  const contentX = safeLeft + width * 0.02;
  const contentWidth = width - contentX - safeRight - width * 0.02;
  const minDim = Math.min(width, height);
  const scaleFactor = minDim / 720;

  ctx.save();
  ctx.globalAlpha = contentAlpha;
  ctx.translate(0, offsetY);

  // Top progress rail
  const barGap = 6 * scaleFactor;
  const barY = Math.max(22 * scaleFactor, safeTop * 0.48);
  const barW = (width - safeLeft * 2 - barGap * (totalSlides - 1)) / Math.max(1, totalSlides);
  for (let i = 0; i < totalSlides; i += 1) {
    const bx = safeLeft + i * (barW + barGap);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    drawRoundedRect(ctx, bx, barY, barW, 4 * scaleFactor, 3 * scaleFactor);
    ctx.fill();
    if (i < slideIndex) {
      ctx.fillStyle = theme.accent;
      drawRoundedRect(ctx, bx, barY, barW, 4 * scaleFactor, 3 * scaleFactor);
      ctx.fill();
    } else if (i === slideIndex) {
      ctx.fillStyle = theme.accent;
      drawRoundedRect(ctx, bx, barY, barW * clampedLocal, 4 * scaleFactor, 3 * scaleFactor);
      ctx.fill();
    }
  }

  // Editorial text card positioning
  const useLightText = Boolean(bgImg) || theme.id !== 'warm-ivory';
  const mainTextColor = useLightText ? (bgImg ? '#FFFFFF' : theme.text) : theme.text;
  const subTextColor = useLightText ? (bgImg ? '#E5E7EB' : theme.subtext) : theme.subtext;

  // Center-lower anchor inside safe area
  const safeCenterY = safeTop + (height - safeTop - safeBottom) * 0.52;

  const badgeText = slide.badge.trim().toUpperCase();
  const headlineSize = Math.round((preset.aspectRatio === '16:9' ? 54 : 52) * scaleFactor);
  const subSize = Math.round((preset.aspectRatio === '16:9' ? 24 : 25) * scaleFactor);
  const badgeSize = Math.round(18 * scaleFactor);
  const ctaSize = Math.round(20 * scaleFactor);

  ctx.font = `700 ${headlineSize}px "Space Grotesk", sans-serif`;
  const headlineLines = wrapText(ctx, slide.headline, contentWidth - 40 * scaleFactor, 4);

  ctx.font = `500 ${subSize}px "Plus Jakarta Sans", sans-serif`;
  const subLines = wrapText(ctx, slide.subtitle, contentWidth - 40 * scaleFactor, 3);

  const badgeH = badgeText ? 38 * scaleFactor : 0;
  const headlineBlockH = headlineLines.length * headlineSize * 1.12;
  const subBlockH = subLines.length * subSize * 1.38;
  const ctaH = slide.cta.trim() ? 48 * scaleFactor : 0;
  const totalBlockH =
    badgeH +
    (badgeH ? 22 * scaleFactor : 0) +
    headlineBlockH +
    (subBlockH ? 18 * scaleFactor + subBlockH : 0) +
    (ctaH ? 28 * scaleFactor + ctaH : 0);

  let cursorY = Math.max(safeTop + 18 * scaleFactor, safeCenterY - totalBlockH / 2);

  // Subtle card backing if image is used
  if (bgImg) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 12, 16, 0.45)';
    drawRoundedRect(
      ctx,
      contentX - 18 * scaleFactor,
      cursorY - 24 * scaleFactor,
      contentWidth + 36 * scaleFactor,
      totalBlockH + 48 * scaleFactor,
      20 * scaleFactor
    );
    ctx.fill();
    ctx.restore();
  }

  // Badge pill
  if (badgeText) {
    ctx.font = `700 ${badgeSize}px "JetBrains Mono", monospace`;
    const bw = Math.min(contentWidth, ctx.measureText(badgeText).width + 30 * scaleFactor);
    ctx.fillStyle = theme.accent;
    drawRoundedRect(ctx, contentX, cursorY, bw, badgeH, badgeH / 2);
    ctx.fill();

    ctx.fillStyle = theme.accent === '#FFE599' || theme.accent === '#7DD3FC' || theme.accent === '#F5C451' || theme.accent === '#F8D49A'
      ? '#111318'
      : '#FFFFFF';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, contentX + 15 * scaleFactor, cursorY + badgeH / 2 + 1);
    cursorY += badgeH + 22 * scaleFactor;
  }

  // Headline
  ctx.font = `700 ${headlineSize}px "Space Grotesk", sans-serif`;
  ctx.fillStyle = mainTextColor;
  ctx.textBaseline = 'top';
  for (const line of headlineLines) {
    ctx.fillText(line, contentX, cursorY);
    cursorY += headlineSize * 1.12;
  }

  // Subtitle
  if (subLines.length > 0) {
    cursorY += 18 * scaleFactor;
    ctx.font = `500 ${subSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = subTextColor;
    for (const line of subLines) {
      ctx.fillText(line, contentX, cursorY);
      cursorY += subSize * 1.38;
    }
  }

  // CTA button pill
  if (slide.cta.trim()) {
    cursorY += 28 * scaleFactor;
    ctx.font = `600 ${ctaSize}px "Plus Jakarta Sans", sans-serif`;
    const cw = Math.min(contentWidth, ctx.measureText(slide.cta.trim()).width + 38 * scaleFactor);
    ctx.fillStyle = useLightText ? 'rgba(255,255,255,0.16)' : 'rgba(17,19,24,0.09)';
    ctx.strokeStyle = useLightText ? 'rgba(255,255,255,0.42)' : 'rgba(17,19,24,0.28)';
    ctx.lineWidth = Math.max(1.5, 2 * scaleFactor);
    drawRoundedRect(ctx, contentX, cursorY, cw, ctaH, 12 * scaleFactor);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = mainTextColor;
    ctx.textBaseline = 'middle';
    ctx.fillText(slide.cta.trim(), contentX + 19 * scaleFactor, cursorY + ctaH / 2 + 1);
  }

  ctx.restore();

  // Footer watermark/branding (tiny, subtle, inside bottom-left margin)
  ctx.save();
  ctx.font = `600 ${Math.round(14 * scaleFactor)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = useLightText ? 'rgba(255,255,255,0.52)' : 'rgba(17,19,24,0.45)';
  ctx.textBaseline = 'bottom';
  ctx.fillText(
    `${preset.platform.toUpperCase()} · ${preset.aspectRatio} · ${slideIndex + 1}/${totalSlides}`,
    safeLeft,
    height - 16 * scaleFactor
  );
  ctx.restore();

  // Safe-zone preview overlay (NEVER drawn during final video export)
  if (showSafeZone) {
    ctx.save();
    ctx.strokeStyle = 'rgba(229, 72, 46, 0.85)';
    ctx.fillStyle = 'rgba(229, 72, 46, 0.14)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.fillRect(0, 0, width, safeTop);
    ctx.fillRect(0, height - safeBottom, width, safeBottom);
    ctx.fillRect(0, safeTop, safeLeft, height - safeTop - safeBottom);
    ctx.fillRect(width - safeRight, safeTop, safeRight, height - safeTop - safeBottom);
    ctx.strokeRect(safeLeft, safeTop, width - safeLeft - safeRight, height - safeTop - safeBottom);

    ctx.setLineDash([]);
    ctx.font = `600 ${Math.round(13 * scaleFactor)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('SAFE ZONE', safeLeft + 8, safeTop + 18 * scaleFactor);
    ctx.restore();
  }

  // Tiny overall progress hairline at very bottom edge
  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, height - 4 * scaleFactor, width * Math.max(0, Math.min(1, totalProgress)), 4 * scaleFactor);

  ctx.restore();
}

export function pickSupportedMimeType(): { mimeType: string; extension: 'mp4' | 'webm' } {
  const candidates: Array<{ mimeType: string; extension: 'mp4' | 'webm' }> = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', extension: 'mp4' },
    { mimeType: 'video/mp4', extension: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm' },
    { mimeType: 'video/webm', extension: 'webm' },
  ];
  for (const c of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: 'video/webm', extension: 'webm' };
}

function startPulseAudio(
  audioCtx: AudioContext,
  dest: MediaStreamAudioDestinationNode,
  durationSec: number
): void {
  const now = audioCtx.currentTime;
  const beatSec = 0.5; // 120 BPM subtle editorial pulse
  const beats = Math.ceil(durationSec / beatSec);
  const notes = [220, 261.63, 293.66, 329.63];

  for (let i = 0; i < beats; i += 1) {
    const start = now + i * beatSec;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = i % 4 === 0 ? 'triangle' : 'sine';
    const freq = i % 4 === 0 ? 110 : notes[i % notes.length];
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(i % 4 === 0 ? 0.14 : 0.055, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.36);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(start);
    osc.stop(start + 0.4);
  }
}

export interface ExportVideoOptions {
  slides: VideoSlide[];
  preset: VideoPreset;
  audioMode: AudioMode;
  audioFile?: File | null;
  onProgress?: (pct: number) => void;
}

export async function exportSlideshowVideo({
  slides,
  preset,
  audioMode,
  audioFile,
  onProgress,
}: ExportVideoOptions): Promise<{ blob: Blob; extension: 'mp4' | 'webm'; mimeType: string }> {
  if (slides.length === 0) {
    throw new Error('Add at least one slide before exporting.');
  }

  const canvas = document.createElement('canvas');
  canvas.width = preset.exportWidth;
  canvas.height = preset.exportHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is not available in this browser.');
  }

  const imageMap = await preloadSlideImages(slides);
  const totalDurationSec = slides.reduce((acc, s) => acc + Math.max(1, s.durationSec), 0);
  const totalMs = totalDurationSec * 1000;

  const stream = canvas.captureStream(preset.fps);
  let audioCtx: AudioContext | null = null;
  let audioElement: HTMLAudioElement | null = null;

  try {
    if (audioMode === 'pulse' || (audioMode === 'upload' && audioFile)) {
      audioCtx = new AudioContext();
      const dest = audioCtx.createMediaStreamDestination();
      if (audioMode === 'pulse') {
        startPulseAudio(audioCtx, dest, totalDurationSec);
      } else if (audioMode === 'upload' && audioFile) {
        audioElement = new Audio(URL.createObjectURL(audioFile));
        audioElement.loop = true;
        const srcNode = audioCtx.createMediaElementSource(audioElement);
        srcNode.connect(dest);
        await audioElement.play().catch(() => {});
      }
      for (const track of dest.stream.getAudioTracks()) {
        stream.addTrack(track);
      }
    }
  } catch {
    // Proceed silently without audio if Web Audio is blocked
  }

  const { mimeType, extension } = pickSupportedMimeType();
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 3_500_000,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  return new Promise((resolve, reject) => {
    recorder.onerror = () => reject(new Error('Video recording failed.'));
    recorder.onstop = () => {
      if (audioElement) {
        audioElement.pause();
        URL.revokeObjectURL(audioElement.src);
      }
      if (audioCtx) {
        void audioCtx.close();
      }
      onProgress?.(100);
      resolve({
        blob: new Blob(chunks, { type: mimeType }),
        extension,
        mimeType,
      });
    };

    const startTime = performance.now();
    recorder.start(250);

    const tick = () => {
      const elapsedMs = performance.now() - startTime;
      const elapsedSec = elapsedMs / 1000;
      const totalProgress = Math.min(1, elapsedMs / totalMs);

      let accSec = 0;
      let slideIndex = slides.length - 1;
      let localProgress = 1;
      for (let i = 0; i < slides.length; i += 1) {
        const dur = Math.max(1, slides[i].durationSec);
        if (elapsedSec < accSec + dur) {
          slideIndex = i;
          localProgress = (elapsedSec - accSec) / dur;
          break;
        }
        accSec += dur;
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
        imageMap,
        showSafeZone: false,
      });

      onProgress?.(Math.min(99, Math.round(totalProgress * 100)));

      if (elapsedMs < totalMs) {
        requestAnimationFrame(tick);
      } else {
        setTimeout(() => {
          if (recorder.state !== 'inactive') {
            recorder.stop();
          }
        }, 120);
      }
    };

    requestAnimationFrame(tick);
  });
}
