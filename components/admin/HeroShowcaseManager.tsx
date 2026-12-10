'use client'

import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Edit2,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import type { HeroShowcaseSlide } from '../../lib/types'
import {
  addHeroShowcaseSlide,
  checkHeroShowcaseSetup,
  deleteHeroShowcaseSlide,
  fetchHeroShowcaseConfig,
  fetchHeroShowcaseSlides,
  reorderHeroShowcaseSlides,
  updateHeroShowcaseConfig,
  updateHeroShowcaseSlide,
  uploadHeroShowcaseImage,
} from '../../lib/supabase'
import { HeroShowcase } from '../home/HeroShowcase'

interface HeroShowcaseManagerProps {
  onNotify: (text: string, type?: 'success' | 'error') => void
}

const TARGET_WIDTH = 1200
const TARGET_HEIGHT = 900
const TARGET_ASPECT = TARGET_WIDTH / TARGET_HEIGHT

type FourByThreeMode = 'cover' | 'contain'

function processImageToFourByThree(
  file: File,
  mode: FourByThreeMode = 'cover'
): Promise<{ file: File; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('Image processing is only available in the browser.'))
      return
    }

    const objectUrl = URL.createObjectURL(file)
    const img = new window.Image()

    img.onload = () => {
      try {
        const srcW = img.naturalWidth
        const srcH = img.naturalHeight
        if (!srcW || !srcH) {
          URL.revokeObjectURL(objectUrl)
          reject(new Error(`Unable to read dimensions of ${file.name}.`))
          return
        }

        const canvas = document.createElement('canvas')
        canvas.width = TARGET_WIDTH
        canvas.height = TARGET_HEIGHT
        const ctx = canvas.getContext('2d')

        if (!ctx) {
          URL.revokeObjectURL(objectUrl)
          reject(new Error('Browser canvas context unavailable.'))
          return
        }

        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'

        // Keep PNG transparency when PNG, otherwise fill dark ink backdrop for contain mode
        const outputMime =
          file.type === 'image/png'
            ? 'image/png'
            : file.type === 'image/webp'
              ? 'image/webp'
              : 'image/jpeg'

        if (outputMime === 'image/jpeg' || mode === 'contain') {
          ctx.fillStyle = '#0B0B0D'
          ctx.fillRect(0, 0, TARGET_WIDTH, TARGET_HEIGHT)
        }

        const srcAspect = srcW / srcH

        if (mode === 'cover') {
          // Center-crop source image to exact 4:3 aspect ratio, then draw at 1200x900
          let sx = 0
          let sy = 0
          let sWidth = srcW
          let sHeight = srcH

          if (srcAspect > TARGET_ASPECT) {
            sWidth = srcH * TARGET_ASPECT
            sx = (srcW - sWidth) / 2
          } else if (srcAspect < TARGET_ASPECT) {
            sHeight = srcW / TARGET_ASPECT
            sy = (srcH - sHeight) / 2
          }

          ctx.drawImage(
            img,
            sx,
            sy,
            sWidth,
            sHeight,
            0,
            0,
            TARGET_WIDTH,
            TARGET_HEIGHT
          )
        } else {
          // Fit entire image inside 1200x900 4:3 frame without cropping edges
          let drawW = TARGET_WIDTH
          let drawH = TARGET_HEIGHT
          let dx = 0
          let dy = 0

          if (srcAspect > TARGET_ASPECT) {
            drawW = TARGET_WIDTH
            drawH = TARGET_WIDTH / srcAspect
            dy = (TARGET_HEIGHT - drawH) / 2
          } else {
            drawH = TARGET_HEIGHT
            drawW = TARGET_HEIGHT * srcAspect
            dx = (TARGET_WIDTH - drawW) / 2
          }

          ctx.drawImage(img, 0, 0, srcW, srcH, dx, dy, drawW, drawH)
        }

        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl)
            if (!blob) {
              reject(new Error(`Failed to convert ${file.name} to 4:3 image.`))
              return
            }
            const ext =
              outputMime === 'image/png'
                ? 'png'
                : outputMime === 'image/webp'
                  ? 'webp'
                  : 'jpg'
            const baseName = file.name.replace(/\.[^.]+$/, '') || 'hero-slide'
            const processedFile = new File([blob], `${baseName}-4x3.${ext}`, {
              type: outputMime,
              lastModified: Date.now(),
            })
            resolve({
              file: processedFile,
              width: TARGET_WIDTH,
              height: TARGET_HEIGHT,
            })
          },
          outputMime,
          outputMime === 'image/png' ? undefined : 0.92
        )
      } catch (err) {
        URL.revokeObjectURL(objectUrl)
        reject(err)
      }
    }

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error(`Could not load ${file.name} as an image.`))
    }

    img.src = objectUrl
  })
}

function titleFromFilename(name: string): string {
  const withoutExt = name.replace(/\.[^.]+$/, '')
  const cleaned = withoutExt.replace(/[_-]+/g, ' ').trim()
  return cleaned || 'ELITE ಕನ್ನಡಿಗ — Showcase'
}

export function HeroShowcaseManager({ onNotify }: HeroShowcaseManagerProps) {
  const [slides, setSlides] = useState<HeroShowcaseSlide[]>([])
  const [loading, setLoading] = useState(true)
  const [intervalMs, setIntervalMs] = useState(2000)

  const [setupStatus, setSetupStatus] = useState<{
    checked: boolean
    bucketReady: boolean
    tableReady: boolean
    bucketError?: string
  }>({ checked: false, bucketReady: true, tableReady: true })

  // Multi-file upload state
  const [customTitle, setCustomTitle] = useState('')
  const [fitMode, setFitMode] = useState<FourByThreeMode>('cover')
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<{ current: number; total: number } | null>(
    null
  )
  const [isDragging, setIsDragging] = useState(false)

  // Inline title editing state
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingTitle, setEditingTitle] = useState('')
  const [savingTitleId, setSavingTitleId] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)

  const loadState = async () => {
    setLoading(true)
    try {
      const [fetchedSlides, config, setup] = await Promise.all([
        fetchHeroShowcaseSlides(true),
        fetchHeroShowcaseConfig(),
        checkHeroShowcaseSetup(),
      ])
      setSlides(fetchedSlides)
      setIntervalMs(config.intervalMs)
      setSetupStatus({ checked: true, ...setup })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadState()
  }, [])

  const handleFilesSelected = async (fileList: FileList | File[] | null | undefined) => {
    if (!fileList || fileList.length === 0) return
    const files = Array.from(fileList)

    setUploading(true)
    setUploadProgress({ current: 0, total: files.length })

    let successCount = 0
    let lastError = ''
    let needsSql = false

    try {
      for (let i = 0; i < files.length; i++) {
        const rawFile = files[i]
        setUploadProgress({ current: i + 1, total: files.length })

        let processed: { file: File; width: number; height: number }
        try {
          processed = await processImageToFourByThree(rawFile, fitMode)
        } catch (procErr: any) {
          lastError = procErr?.message || `Failed to process ${rawFile.name} to 4:3.`
          continue
        }

        const uploadRes = await uploadHeroShowcaseImage(processed.file)
        if (!uploadRes.success || !uploadRes.url) {
          lastError = uploadRes.error || `Failed to upload ${rawFile.name}`
          if (uploadRes.needsSqlMigration) needsSql = true
          continue
        }

        const resolvedTitle =
          customTitle.trim() && files.length === 1
            ? customTitle.trim()
            : customTitle.trim()
              ? `${customTitle.trim()} (${i + 1})`
              : titleFromFilename(rawFile.name)

        const saveRes = await addHeroShowcaseSlide({
          title: resolvedTitle,
          image_url: uploadRes.url,
          image_width: processed.width,
          image_height: processed.height,
          is_active: true,
        })

        if (saveRes.success) {
          successCount++
        } else {
          lastError = saveRes.error || `Failed to save ${rawFile.name}`
        }
      }

      if (fileInputRef.current) fileInputRef.current.value = ''
      if (successCount > 0) {
        setCustomTitle('')
        onNotify(
          successCount === 1
            ? 'Image added to Hero Showcase carousel (previous images preserved).'
            : `${successCount} images added to Hero Showcase carousel (previous images preserved).`
        )
        await loadState()
      }

      if (lastError) {
        onNotify(lastError, 'error')
        if (needsSql) {
          setSetupStatus((prev) => ({ ...prev, checked: true, bucketReady: false }))
        }
      }
    } finally {
      setUploading(false)
      setUploadProgress(null)
    }
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    if (uploading) return
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesSelected(e.dataTransfer.files)
    }
  }

  const handleIntervalChange = async (nextInterval: number) => {
    const prev = intervalMs
    setIntervalMs(nextInterval)
    const res = await updateHeroShowcaseConfig({ intervalMs: nextInterval })
    if (res.success) {
      onNotify(
        nextInterval === 0
          ? 'Hero carousel auto-slide paused (static first slide).'
          : `Hero carousel auto-slide set to ${nextInterval / 1000}s.`
      )
    } else {
      setIntervalMs(prev)
      onNotify(res.error || 'Failed to update hero carousel timing.', 'error')
    }
  }

  const handleToggleActive = async (slide: HeroShowcaseSlide) => {
    const res = await updateHeroShowcaseSlide({
      id: slide.id,
      is_active: !slide.is_active,
    })
    if (res.success) {
      onNotify(
        slide.is_active ? 'Slide hidden from Hero carousel.' : 'Slide shown in Hero carousel.'
      )
      await loadState()
    } else {
      onNotify(res.error || 'Failed to update slide visibility.', 'error')
    }
  }

  const handleMoveSlide = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction
    if (targetIdx < 0 || targetIdx >= slides.length) return
    const nextOrder = [...slides]
    const [moved] = nextOrder.splice(index, 1)
    nextOrder.splice(targetIdx, 0, moved)
    setSlides(nextOrder)

    const res = await reorderHeroShowcaseSlides(nextOrder)
    if (res.success) {
      onNotify('Hero carousel slide order updated.')
      await loadState()
    } else {
      onNotify(res.error || 'Failed to reorder slides.', 'error')
      await loadState()
    }
  }

  const handleDeleteSlide = async (slide: HeroShowcaseSlide) => {
    const res = await deleteHeroShowcaseSlide(slide)
    if (res.success) {
      if (editingId === slide.id) {
        setEditingId(null)
        setEditingTitle('')
      }
      onNotify('Hero showcase slide deleted.')
      await loadState()
    } else {
      onNotify(res.error || 'Failed to delete slide.', 'error')
    }
  }

  const handleSaveTitle = async (slide: HeroShowcaseSlide) => {
    setSavingTitleId(slide.id)
    try {
      const res = await updateHeroShowcaseSlide({
        id: slide.id,
        title: editingTitle.trim() || 'ELITE ಕನ್ನಡಿಗ — Showcase',
      })
      if (res.success) {
        onNotify('Slide title updated.')
        setEditingId(null)
        setEditingTitle('')
        await loadState()
      } else {
        onNotify(res.error || 'Failed to update slide title.', 'error')
      }
    } finally {
      setSavingTitleId(null)
    }
  }

  const activePreviewSlides = slides
    .filter((s) => s.is_active !== false)
    .map((s) => ({
      id: s.id,
      image: s.image_url,
      title: s.title || 'ELITE ಕನ್ನಡಿಗ — Showcase',
    }))

  return (
    <div className="space-y-6 border-t-2 border-ink pt-8">
      {/* Section Header & Auto-slide Timing */}
      <div className="flex flex-col gap-4 border border-ink border-l-4 border-l-cobalt bg-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-sans text-sm font-bold uppercase tracking-[0.12em] text-ink">
              Hero Showcase Carousel
            </h3>
            <span className="badge badge-cobalt">
              {activePreviewSlides.length} Active / {slides.length} Total
            </span>
            <span className="badge">4:3 Auto-Sized · 1200×900 · Unlimited Slides</span>
          </div>
          <p className="mt-1 text-xs text-muted">
            Upload images from your device for the main Home Hero right-side 4:3 carousel. New uploads always preserve and append to your previous slides.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label className="flex items-center gap-2 border border-ink bg-paper px-3 py-1.5 text-xs font-bold text-ink">
            <span className="uppercase tracking-[0.06em] text-muted">Auto-slide</span>
            <select
              value={intervalMs}
              onChange={(e) => handleIntervalChange(Number(e.target.value))}
              className="bg-transparent font-bold text-ink focus:outline-none"
              aria-label="Hero showcase auto-slide interval"
            >
              <option value={0}>Paused</option>
              <option value={2000}>2s</option>
              <option value={3000}>3s</option>
              <option value={4000}>4s</option>
              <option value={5000}>5s</option>
              <option value={7000}>7s</option>
              <option value={10000}>10s</option>
            </select>
          </label>
        </div>
      </div>

      {/* Setup Notice if SQL migration not run */}
      {setupStatus.checked && (!setupStatus.bucketReady || !setupStatus.tableReady) && (
        <div className="flex flex-col gap-3 border border-ink border-l-4 border-l-brand-red bg-paper p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-brand-red" />
            <div className="space-y-1 text-xs">
              <p className="font-bold text-ink">
                Supabase Migration Notice for Hero Showcase Carousel
              </p>
              <p className="text-muted">
                Execute{' '}
                <code className="bg-surface px-1.5 py-0.5 text-ink">
                  supabase/hero_showcase_migration.sql
                </code>{' '}
                in your Supabase SQL Editor ({setupStatus.tableReady ? 'Table Ready' : 'Using settings fallback'} ·{' '}
                {setupStatus.bucketReady ? 'Bucket Ready' : 'Bucket Missing'}).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadState}
            className="btn-secondary btn-sm shrink-0"
          >
            <RefreshCw size={13} />
            <span>Re-check</span>
          </button>
        </div>
      )}

      {/* Upload Dropzone + Live Sculpted Preview */}
      <div className="grid gap-6 border border-ink bg-surface p-4 sm:p-6 lg:grid-cols-[1.15fr_1fr]">
        {/* Left: Multi-image Device Upload */}
        <div className="flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-rule pb-2.5">
              <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-ink">
                <Plus size={14} className="text-brand-red" /> Upload Images from Device
              </h4>
              <span className="text-[11px] font-bold text-muted">
                JPG, PNG, WebP, AVIF · Max 10 MB each
              </span>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                Optional Slide Title / Caption (Auto-filled from filename if blank)
              </label>
              <input
                type="text"
                placeholder="e.g. ELITE ಕನ್ನಡಿಗ — Championship Arena"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                className="field"
                disabled={uploading}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border border-rule bg-paper p-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.06em] text-ink">
                  4:3 Image Framing (1200 × 900)
                </p>
                <p className="text-[11px] text-muted">
                  Every uploaded image is automatically converted to 4:3 size before upload.
                </p>
              </div>
              <div className="flex border border-ink">
                <button
                  type="button"
                  onClick={() => setFitMode('cover')}
                  disabled={uploading}
                  className={`px-2.5 py-1 text-[11px] font-bold transition-colors ${
                    fitMode === 'cover'
                      ? 'bg-ink text-paper'
                      : 'bg-paper text-ink hover:bg-surface'
                  }`}
                >
                  Fill 4:3 (Crop)
                </button>
                <button
                  type="button"
                  onClick={() => setFitMode('contain')}
                  disabled={uploading}
                  className={`px-2.5 py-1 text-[11px] font-bold transition-colors ${
                    fitMode === 'contain'
                      ? 'bg-ink text-paper'
                      : 'bg-paper text-ink hover:bg-surface'
                  }`}
                >
                  Fit 4:3 (No Crop)
                </button>
              </div>
            </div>

            {/* Drag & Drop + Multi-File Picker */}
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setIsDragging(true)
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`flex flex-col items-center justify-center border-2 border-dashed p-6 text-center transition-colors ${
                isDragging
                  ? 'border-brand-red bg-paper'
                  : 'border-ink/40 bg-paper hover:border-ink'
              }`}
            >
              <Upload size={26} className="mb-2 text-brand-red" />
              <p className="text-sm font-bold text-ink">
                {uploading && uploadProgress
                  ? `Uploading image ${uploadProgress.current} of ${uploadProgress.total}...`
                  : 'Select one or multiple images from your device'}
              </p>
              <p className="mt-1 text-xs text-muted">
                Drag &amp; drop files here, or click below. Auto-sized to 4:3 (1200×900) while preserving all previous slides.
              </p>

              <label
                className={`btn-primary btn-sm mt-4 cursor-pointer ${
                  uploading ? 'pointer-events-none opacity-60' : ''
                }`}
              >
                <Upload size={14} />
                <span>
                  {uploading && uploadProgress
                    ? `Uploading (${uploadProgress.current}/${uploadProgress.total})...`
                    : 'Choose Images from Device'}
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="hidden"
                  disabled={uploading}
                  onChange={(e) => handleFilesSelected(e.target.files)}
                />
              </label>
            </div>
          </div>

          <p className="border-t border-rule pt-3 text-[11px] text-muted">
            All uploaded images are automatically formatted to <strong className="text-ink">4:3 (1200 × 900 px)</strong> to match the rectangular Home Hero frame cleanly. You can upload as many slides as you want and reorder or remove individual slides anytime below.
          </p>
        </div>

        {/* Right: Exact Live Sculpted Carousel Preview */}
        <div className="flex flex-col border border-ink bg-paper p-4">
          <div className="mb-3 flex items-center justify-between border-b border-rule pb-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
              Live Home Hero Carousel Preview
            </span>
            <span className="text-[11px] font-bold text-ink">
              {activePreviewSlides.length} {activePreviewSlides.length === 1 ? 'slide' : 'slides'}
            </span>
          </div>

          <div className="flex flex-1 items-center justify-center bg-surface p-4">
            <div className="w-full max-w-[380px]">
              <HeroShowcase
                slides={activePreviewSlides}
                intervalMs={intervalMs}
                loading={loading}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Uploaded Slides List */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
            Uploaded Carousel Images ({slides.length})
          </h4>
          <button
            type="button"
            onClick={loadState}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-muted hover:text-ink"
          >
            <RefreshCw size={12} /> Refresh
          </button>
        </div>

        {loading ? (
          <div className="border border-rule bg-surface p-8 text-center text-xs font-bold uppercase tracking-[0.1em] text-muted">
            Loading hero carousel slides...
          </div>
        ) : slides.length === 0 ? (
          <div className="border border-rule bg-surface p-8 text-center">
            <ImageIcon size={26} className="mx-auto mb-2 text-muted" />
            <p className="text-sm font-bold text-ink">No carousel images uploaded yet</p>
            <p className="mt-1 text-xs text-muted">
              Upload one or more images from your device above to display them in the Home Hero carousel.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {slides.map((slide, idx) => {
              const isEditing = editingId === slide.id
              return (
                <div
                  key={slide.id}
                  className={`flex flex-col gap-4 border bg-paper p-4 sm:flex-row sm:items-center sm:justify-between ${
                    slide.is_active ? 'border-ink' : 'border-rule opacity-75'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center">
                    {/* 4:3 Thumbnail */}
                    <div className="w-full shrink-0 border border-ink bg-surface sm:w-36">
                      <div className="aspect-[4/3] w-full overflow-hidden">
                        <img
                          src={slide.image_url}
                          alt={slide.title || 'Hero showcase slide'}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="bg-ink px-1.5 py-0.5 font-mono text-[10px] font-bold text-paper">
                          #{String(idx + 1).padStart(2, '0')}
                        </span>
                        <span
                          className={`badge ${
                            slide.is_active ? 'badge-brand' : 'badge-ink'
                          }`}
                        >
                          {slide.is_active ? 'Active' : 'Hidden'}
                        </span>
                        {slide.image_width && slide.image_height && (
                          <span className="badge">
                            {slide.image_width}×{slide.image_height}
                          </span>
                        )}
                      </div>

                      {isEditing ? (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <input
                            type="text"
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            className="field !py-1.5 text-xs sm:max-w-xs"
                            placeholder="Slide title / alt text"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveTitle(slide)}
                            disabled={savingTitleId === slide.id}
                            className="btn-primary btn-sm"
                          >
                            <Check size={13} />
                            <span>Save</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(null)
                              setEditingTitle('')
                            }}
                            className="btn-secondary btn-sm"
                          >
                            <X size={13} />
                            <span>Cancel</span>
                          </button>
                        </div>
                      ) : (
                        <p className="truncate text-sm font-bold text-ink">
                          {slide.title || 'Untitled Slide'}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Row Controls */}
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleMoveSlide(idx, -1)}
                      disabled={idx === 0}
                      className="grid h-9 w-9 place-items-center border border-rule text-ink transition-colors hover:border-ink hover:bg-surface disabled:opacity-35"
                      title="Move up"
                      aria-label="Move slide up"
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveSlide(idx, 1)}
                      disabled={idx === slides.length - 1}
                      className="grid h-9 w-9 place-items-center border border-rule text-ink transition-colors hover:border-ink hover:bg-surface disabled:opacity-35"
                      title="Move down"
                      aria-label="Move slide down"
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(slide)}
                      className="grid h-9 w-9 place-items-center border border-rule text-ink transition-colors hover:border-ink hover:bg-surface"
                      title={slide.is_active ? 'Hide from Hero carousel' : 'Show in Hero carousel'}
                      aria-label={slide.is_active ? 'Hide slide' : 'Show slide'}
                    >
                      {slide.is_active ? <Eye size={14} /> : <EyeOff size={14} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(slide.id)
                        setEditingTitle(slide.title || '')
                      }}
                      className="grid h-9 w-9 place-items-center border border-rule text-ink transition-colors hover:border-ink hover:bg-surface"
                      title="Edit slide title"
                      aria-label="Edit slide title"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSlide(slide)}
                      className="grid h-9 w-9 place-items-center border border-rule text-muted transition-colors hover:border-brand-red hover:bg-brand-red hover:text-paper"
                      title="Delete slide"
                      aria-label="Delete slide"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
