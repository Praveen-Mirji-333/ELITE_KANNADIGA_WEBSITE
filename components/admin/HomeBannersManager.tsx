'use client'

import { useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Edit2,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Link2,
  Monitor,
  Plus,
  RefreshCw,
  Smartphone,
  Trash2,
  Upload,
  AlertTriangle,
  ExternalLink,
  Trophy,
  X,
} from 'lucide-react'
import type { HomeBanner, Tournament } from '../../lib/types'
import {
  checkHomeBannersSetup,
  deleteHomeBanner,
  fetchCompletedSeasons,
  fetchHomeBanners,
  fetchHomeBannersConfig,
  reorderHomeBanners,
  updateHomeBannersConfig,
  uploadHomeBannerImage,
  upsertHomeBanner,
} from '../../lib/supabase'
import { toSeasonSlug } from '../../lib/utils'

interface HomeBannersManagerProps {
  onNotify: (text: string, type?: 'success' | 'error') => void
}

const LINK_PRESETS = [
  { label: 'Tournaments', href: '/tournaments' },
  { label: 'Live Arena', href: '/live' },
  { label: 'Leaderboard', href: '/leaderboard' },
  { label: 'Guilds', href: '/guilds' },
  { label: 'Achievements', href: '/achievements' },
]

function detectImageDimensions(
  src: string
): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !src) {
      resolve(null)
      return
    }
    const img = new window.Image()
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve({ width: img.naturalWidth, height: img.naturalHeight })
      } else {
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function formatAspectInfo(width?: number | null, height?: number | null) {
  if (!width || !height) return null
  const ratio = width / height
  const isOptimalTwoToOne = Math.abs(ratio - 2.0) <= 0.25
  return {
    ratioText: `${ratio.toFixed(2)}:1`,
    isOptimalTwoToOne,
  }
}

export function HomeBannersManager({ onNotify }: HomeBannersManagerProps) {
  const [banners, setBanners] = useState<HomeBanner[]>([])
  const [seasons, setSeasons] = useState<Tournament[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Global configuration
  const [bannersEnabled, setBannersEnabled] = useState(true)
  const [showOnMobileGlobal, setShowOnMobileGlobal] = useState(true)
  const [showOnDesktopGlobal, setShowOnDesktopGlobal] = useState(true)
  const [intervalMs, setIntervalMs] = useState(2000)

  // Supabase Bucket & Table setup check
  const [setupStatus, setSetupStatus] = useState<{
    checked: boolean
    bucketReady: boolean
    tableReady: boolean
    bucketError?: string
  }>({ checked: false, bucketReady: true, tableReady: true })

  // Form state (used for both Add and Edit)
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [mobileImageUrl, setMobileImageUrl] = useState('')
  const [imageWidth, setImageWidth] = useState<number | null>(null)
  const [imageHeight, setImageHeight] = useState<number | null>(null)
  const [linkUrl, setLinkUrl] = useState('')
  const [showCaptionBar, setShowCaptionBar] = useState(false)
  const [badgeText, setBadgeText] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [ctaLabel, setCtaLabel] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [showOnMobile, setShowOnMobile] = useState(true)
  const [showOnDesktop, setShowOnDesktop] = useState(true)

  const [uploadingDesktop, setUploadingDesktop] = useState(false)
  const [uploadingMobile, setUploadingMobile] = useState(false)
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop')

  const desktopFileRef = useRef<HTMLInputElement>(null)
  const mobileFileRef = useRef<HTMLInputElement>(null)

  const loadBannerState = async () => {
    setLoading(true)
    try {
      const [fetchedBanners, config, setup, seasonList] = await Promise.all([
        fetchHomeBanners(true),
        fetchHomeBannersConfig(),
        checkHomeBannersSetup(),
        fetchCompletedSeasons(),
      ])
      setBanners(fetchedBanners)
      setBannersEnabled(config.enabled)
      setShowOnMobileGlobal(config.showMobile)
      setShowOnDesktopGlobal(config.showDesktop)
      setIntervalMs(config.intervalMs)
      setSetupStatus({ checked: true, ...setup })
      setSeasons(seasonList)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadBannerState()
  }, [])

  const resetForm = () => {
    setEditingBannerId(null)
    setTitle('')
    setImageUrl('')
    setMobileImageUrl('')
    setImageWidth(null)
    setImageHeight(null)
    setLinkUrl('')
    setShowCaptionBar(false)
    setBadgeText('')
    setSubtitle('')
    setCtaLabel('')
    setIsActive(true)
    setShowOnMobile(true)
    setShowOnDesktop(true)
    if (desktopFileRef.current) desktopFileRef.current.value = ''
    if (mobileFileRef.current) mobileFileRef.current.value = ''
  }

  const startEditBanner = (banner: HomeBanner) => {
    setEditingBannerId(banner.id)
    setTitle(banner.title || '')
    setImageUrl(banner.image_url || '')
    setMobileImageUrl(banner.mobile_image_url || '')
    setImageWidth(banner.image_width ?? null)
    setImageHeight(banner.image_height ?? null)
    setLinkUrl(banner.link_url || '')
    setShowCaptionBar(Boolean(banner.show_caption_bar))
    setBadgeText(banner.badge_text || '')
    setSubtitle(banner.subtitle || '')
    setCtaLabel(banner.cta_label || '')
    setIsActive(banner.is_active !== false)
    setShowOnMobile(banner.show_on_mobile !== false)
    setShowOnDesktop(banner.show_on_desktop !== false)
  }

  const handleFileUpload = async (
    file: File | undefined,
    variant: 'desktop' | 'mobile'
  ) => {
    if (!file) return

    const localPreview = URL.createObjectURL(file)
    const dims = await detectImageDimensions(localPreview)
    URL.revokeObjectURL(localPreview)

    if (variant === 'desktop') {
      setUploadingDesktop(true)
      if (dims) {
        setImageWidth(dims.width)
        setImageHeight(dims.height)
      }
    } else {
      setUploadingMobile(true)
    }

    try {
      const res = await uploadHomeBannerImage(file, variant)
      if (res.success && res.url) {
        if (variant === 'desktop') {
          setImageUrl(res.url)
        } else {
          setMobileImageUrl(res.url)
        }
        onNotify(
          `${variant === 'desktop' ? 'Desktop' : 'Mobile'} banner uploaded to Supabase 'banners' bucket!`
        )
        const freshSetup = await checkHomeBannersSetup()
        setSetupStatus({ checked: true, ...freshSetup })
      } else {
        onNotify(res.error || 'Failed to upload banner image.', 'error')
        if (res.needsSqlMigration) {
          setSetupStatus((prev) => ({ ...prev, checked: true, bucketReady: false }))
        }
      }
    } finally {
      if (variant === 'desktop') setUploadingDesktop(false)
      else setUploadingMobile(false)
    }
  }

  const handleImageUrlBlur = async () => {
    const clean = imageUrl.trim()
    if (!clean) {
      setImageWidth(null)
      setImageHeight(null)
      return
    }
    const dims = await detectImageDimensions(clean)
    if (dims) {
      setImageWidth(dims.width)
      setImageHeight(dims.height)
    }
  }

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!imageUrl.trim()) {
      onNotify('Please upload a desktop banner image or paste an image URL.', 'error')
      return
    }

    setSaving(true)
    try {
      let resolvedWidth = imageWidth
      let resolvedHeight = imageHeight
      if (!resolvedWidth || !resolvedHeight) {
        const dims = await detectImageDimensions(imageUrl.trim())
        if (dims) {
          resolvedWidth = dims.width
          resolvedHeight = dims.height
        }
      }

      const existing = editingBannerId
        ? banners.find((b) => b.id === editingBannerId)
        : undefined

      const res = await upsertHomeBanner({
        id: editingBannerId || undefined,
        title: title.trim() || 'ELITE ಕನ್ನಡಿಗ Banner',
        image_url: imageUrl.trim(),
        mobile_image_url: mobileImageUrl.trim() || undefined,
        image_width: resolvedWidth,
        image_height: resolvedHeight,
        link_url: linkUrl.trim(),
        show_caption_bar: showCaptionBar,
        badge_text: badgeText.trim(),
        subtitle: subtitle.trim(),
        cta_label: ctaLabel.trim(),
        is_active: isActive,
        show_on_mobile: showOnMobile,
        show_on_desktop: showOnDesktop,
        display_order: existing ? existing.display_order : banners.length + 1,
      })

      if (res.success) {
        onNotify(
          editingBannerId
            ? 'Banner updated successfully!'
            : 'Banner published to Home screen!'
        )
        resetForm()
        await loadBannerState()
      } else {
        onNotify(res.error || 'Failed to save banner.', 'error')
      }
    } finally {
      setSaving(false)
    }
  }

  const handleToggleGlobalEnabled = async () => {
    const next = !bannersEnabled
    setBannersEnabled(next)
    const res = await updateHomeBannersConfig({ enabled: next })
    if (res.success) {
      onNotify(next ? 'Top Home banners enabled.' : 'Top Home banners hidden.')
    } else {
      setBannersEnabled(!next)
      onNotify(res.error || 'Failed to update banner visibility.', 'error')
    }
  }

  const handleToggleGlobalDevice = async (device: 'mobile' | 'desktop') => {
    if (device === 'mobile') {
      const next = !showOnMobileGlobal
      setShowOnMobileGlobal(next)
      const res = await updateHomeBannersConfig({ showMobile: next })
      if (res.success) {
        onNotify(
          next ? 'Home banners visible on Mobile.' : 'Home banners hidden on Mobile.'
        )
      } else {
        setShowOnMobileGlobal(!next)
        onNotify(res.error || 'Failed to update mobile visibility.', 'error')
      }
      return
    }

    const next = !showOnDesktopGlobal
    setShowOnDesktopGlobal(next)
    const res = await updateHomeBannersConfig({ showDesktop: next })
    if (res.success) {
      onNotify(
        next ? 'Home banners visible on Desktop.' : 'Home banners hidden on Desktop.'
      )
    } else {
      setShowOnDesktopGlobal(!next)
      onNotify(res.error || 'Failed to update desktop visibility.', 'error')
    }
  }

  const handleToggleBannerDevice = async (
    banner: HomeBanner,
    device: 'mobile' | 'desktop'
  ) => {
    const nextMobile =
      device === 'mobile'
        ? !(banner.show_on_mobile !== false)
        : banner.show_on_mobile !== false
    const nextDesktop =
      device === 'desktop'
        ? !(banner.show_on_desktop !== false)
        : banner.show_on_desktop !== false

    const res = await upsertHomeBanner({
      ...banner,
      show_on_mobile: nextMobile,
      show_on_desktop: nextDesktop,
    })
    if (res.success) {
      onNotify(
        `${device === 'mobile' ? 'Mobile' : 'Desktop'} visibility updated for "${banner.title}".`
      )
      await loadBannerState()
    } else {
      onNotify(res.error || 'Failed to update device visibility.', 'error')
    }
  }

  const handleIntervalChange = async (nextInterval: number) => {
    const prev = intervalMs
    setIntervalMs(nextInterval)
    const res = await updateHomeBannersConfig({ intervalMs: nextInterval })
    if (res.success) {
      onNotify(
        nextInterval === 0
          ? 'Banner auto-slide disabled (manual swipe/arrows).'
          : `Banner auto-slide set to ${nextInterval / 1000}s.`
      )
    } else {
      setIntervalMs(prev)
      onNotify(res.error || 'Failed to update slide timing.', 'error')
    }
  }

  const handleToggleBannerActive = async (banner: HomeBanner) => {
    const res = await upsertHomeBanner({
      ...banner,
      is_active: !banner.is_active,
    })
    if (res.success) {
      onNotify(banner.is_active ? 'Banner hidden from Home.' : 'Banner activated on Home.')
      await loadBannerState()
    } else {
      onNotify(res.error || 'Failed to update banner status.', 'error')
    }
  }

  const handleMoveBanner = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction
    if (targetIdx < 0 || targetIdx >= banners.length) return
    const nextOrder = [...banners]
    const [moved] = nextOrder.splice(index, 1)
    nextOrder.splice(targetIdx, 0, moved)
    setBanners(nextOrder)

    const res = await reorderHomeBanners(nextOrder)
    if (res.success) {
      onNotify('Banner display order updated.')
      await loadBannerState()
    } else {
      onNotify(res.error || 'Failed to reorder banners.', 'error')
      await loadBannerState()
    }
  }

  const handleDeleteBanner = async (banner: HomeBanner) => {
    const res = await deleteHomeBanner(banner)
    if (res.success) {
      if (editingBannerId === banner.id) resetForm()
      onNotify('Banner deleted and removed from storage.')
      await loadBannerState()
    } else {
      onNotify(res.error || 'Failed to delete banner.', 'error')
    }
  }

  const aspectInfo = formatAspectInfo(imageWidth, imageHeight)

  return (
    <div className="space-y-6">
      {/* Global Banner Strip Header & Controls */}
      <div className="flex flex-col gap-4 border border-ink border-l-4 border-l-brand-red bg-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-sans text-sm font-bold uppercase tracking-[0.12em] text-ink">
              Home Top Banners
            </h3>
            <span className={`badge ${bannersEnabled ? 'badge-brand' : 'badge-ink'}`}>
              {bannersEnabled ? 'Enabled' : 'Disabled'}
            </span>
            <span
              className={`badge ${
                bannersEnabled && showOnMobileGlobal ? 'badge-cobalt' : 'badge-ink'
              }`}
            >
              Mobile: {bannersEnabled && showOnMobileGlobal ? 'Visible' : 'Hidden'}
            </span>
            <span
              className={`badge ${
                bannersEnabled && showOnDesktopGlobal ? 'badge-cobalt' : 'badge-ink'
              }`}
            >
              Desktop: {bannersEnabled && showOnDesktopGlobal ? 'Visible' : 'Hidden'}
            </span>
            <span className="badge">2:1 Optimal · 1024×512</span>
          </div>
          <p className="mt-1 text-xs text-muted">
            Showcase championship posters, announcements, and events at the top of the Home screen. Control Mobile and Desktop visibility independently below.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleToggleGlobalDevice('mobile')}
            className={showOnMobileGlobal ? 'btn-cobalt btn-sm' : 'btn-secondary btn-sm'}
            title="Toggle top banner visibility on mobile screens (< 768px)"
          >
            <Smartphone size={14} />
            <span>{showOnMobileGlobal ? 'Mobile: On' : 'Mobile: Off'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleToggleGlobalDevice('desktop')}
            className={showOnDesktopGlobal ? 'btn-cobalt btn-sm' : 'btn-secondary btn-sm'}
            title="Toggle top banner visibility on desktop/tablet screens (768px+)"
          >
            <Monitor size={14} />
            <span>{showOnDesktopGlobal ? 'Desktop: On' : 'Desktop: Off'}</span>
          </button>

          <label className="flex items-center gap-2 border border-ink bg-paper px-3 py-1.5 text-xs font-bold text-ink">
            <span className="text-muted uppercase tracking-[0.06em]">Auto-slide</span>
            <select
              value={intervalMs}
              onChange={(e) => handleIntervalChange(Number(e.target.value))}
              className="bg-transparent font-bold text-ink focus:outline-none"
              aria-label="Banner auto-slide interval"
            >
              <option value={0}>Manual</option>
              <option value={2000}>2s</option>
              <option value={3000}>3s</option>
              <option value={4000}>4s</option>
              <option value={5000}>5s</option>
              <option value={7000}>7s</option>
              <option value={10000}>10s</option>
            </select>
          </label>

          <button
            type="button"
            onClick={handleToggleGlobalEnabled}
            className={bannersEnabled ? 'btn-secondary btn-sm' : 'btn-primary btn-sm'}
          >
            {bannersEnabled ? <EyeOff size={14} /> : <Eye size={14} />}
            <span>{bannersEnabled ? 'Hide all' : 'Enable all'}</span>
          </button>
        </div>
      </div>

      {/* Supabase Storage & Table Setup Status Notice */}
      {setupStatus.checked && (!setupStatus.bucketReady || !setupStatus.tableReady) && (
        <div className="flex flex-col gap-3 border border-ink border-l-4 border-l-brand-red bg-paper p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-brand-red" />
            <div className="space-y-1 text-xs">
              <p className="font-bold text-ink">
                Supabase Migration Required for Banners Storage
              </p>
              <p className="text-muted">
                Execute <code className="bg-surface px-1.5 py-0.5 text-ink">supabase/home_banners_migration.sql</code> in your Supabase SQL Editor to create the{' '}
                <code className="text-ink">banners</code> storage bucket ({setupStatus.bucketReady ? 'Ready' : 'Missing'}) and{' '}
                <code className="text-ink">home_banners</code> table ({setupStatus.tableReady ? 'Ready' : 'Using settings fallback'}).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadBannerState}
            className="btn-secondary btn-sm shrink-0"
          >
            <RefreshCw size={13} />
            <span>Re-check</span>
          </button>
        </div>
      )}

      {/* Add / Edit Banner Form + Live Dual Preview */}
      <div className="border border-ink bg-surface p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
          <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-ink">
            {editingBannerId ? (
              <>
                <Edit2 size={14} className="text-cobalt" /> Edit Top Banner
              </>
            ) : (
              <>
                <Plus size={14} className="text-brand-red" /> Add New Top Banner
              </>
            )}
          </h4>
          {editingBannerId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 border border-ink bg-paper px-2.5 py-1 text-[11px] font-bold text-ink hover:bg-ink hover:text-paper"
            >
              <X size={12} /> Cancel edit
            </button>
          )}
        </div>

        <form onSubmit={handleSaveBanner} className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
          {/* Left column: Upload & Metadata fields */}
          <div className="space-y-4">
            {/* Primary 2:1 Desktop Image */}
            <div className="border border-rule bg-paper p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold uppercase tracking-[0.08em] text-ink">
                  1. Banner Image (Recommended 1024 × 512 px · 2:1)
                </label>
                {imageWidth && imageHeight && aspectInfo && (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold ${
                      aspectInfo.isOptimalTwoToOne
                        ? 'bg-cobalt text-paper'
                        : 'bg-brand-red text-paper'
                    }`}
                  >
                    <CheckCircle2 size={11} />
                    {imageWidth} × {imageHeight} ({aspectInfo.ratioText})
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <label
                  className={`btn-primary btn-sm shrink-0 cursor-pointer ${
                    uploadingDesktop ? 'pointer-events-none opacity-60' : ''
                  }`}
                >
                  <Upload size={14} />
                  <span>{uploadingDesktop ? 'Uploading...' : 'Upload 2:1 Image'}</span>
                  <input
                    ref={desktopFileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    className="hidden"
                    disabled={uploadingDesktop}
                    onChange={(e) => handleFileUpload(e.target.files?.[0], 'desktop')}
                  />
                </label>

                <input
                  type="text"
                  placeholder="Or paste banner image URL (https://...)"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  onBlur={handleImageUrlBlur}
                  className="field"
                />
              </div>

              {aspectInfo && !aspectInfo.isOptimalTwoToOne && (
                <p className="text-[11px] font-medium text-brand-red">
                  Heads up: Detected {aspectInfo.ratioText} ratio. The Home banner slot is 2:1 (e.g. 1024×512). Wide text near edges may crop unless you use a 2:1 graphic or upload a separate mobile image below.
                </p>
              )}
            </div>

            {/* Optional Dedicated Mobile Image */}
            <div className="border border-rule bg-paper p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold uppercase tracking-[0.08em] text-muted">
                  2. Optional Mobile Image (&lt; 640px screens)
                </label>
                {mobileImageUrl && (
                  <button
                    type="button"
                    onClick={() => setMobileImageUrl('')}
                    className="text-[11px] font-bold text-brand-red hover:underline"
                  >
                    Remove mobile override
                  </button>
                )}
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <label
                  className={`btn-secondary btn-sm shrink-0 cursor-pointer ${
                    uploadingMobile ? 'pointer-events-none opacity-60' : ''
                  }`}
                >
                  <Smartphone size={14} />
                  <span>{uploadingMobile ? 'Uploading...' : 'Upload Mobile Asset'}</span>
                  <input
                    ref={mobileFileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    className="hidden"
                    disabled={uploadingMobile}
                    onChange={(e) => handleFileUpload(e.target.files?.[0], 'mobile')}
                  />
                </label>
                <input
                  type="text"
                  placeholder="Optional mobile URL (leave blank to scale 2:1 cleanly)"
                  value={mobileImageUrl}
                  onChange={(e) => setMobileImageUrl(e.target.value)}
                  className="field"
                />
              </div>
              <p className="text-[11px] text-muted">
                Leave empty for 2:1 banners like &quot;Champions Season 1&quot;—mobile renders the full 2:1 frame uncropped with controls underneath.
              </p>
            </div>

            {/* Title & Link */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                  Banner Title / Alt Text
                </label>
                <input
                  type="text"
                  placeholder="e.g. Season 1 Champions — Team Aliens"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                  Click Destination URL (Optional)
                </label>
                <div className="relative">
                  <Link2
                    size={14}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                  />
                  <input
                    type="text"
                    placeholder="/tournaments or https://..."
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    className="field pl-9"
                  />
                </div>
              </div>
            </div>

            {/* Quick Link Presets & Dynamic Season Selector */}
            <div className="space-y-2.5 border border-rule bg-paper p-3.5">
              {seasons.length > 0 && (
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-ink">
                    <Trophy size={12} className="text-brand-red" />
                    Link to Season Winner Page (Auto-opens Winners Banner + Top 2 Teams)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {seasons.map((s) => {
                      const seasonHref = `/seasons/${toSeasonSlug(s.title || s.slug || s.id)}`
                      const isSelected = linkUrl === seasonHref
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setLinkUrl(seasonHref)
                            if (!title.trim()) {
                              setTitle(`${s.title} — Champions`)
                            }
                          }}
                          className={`border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                            isSelected
                              ? 'border-brand-red bg-brand-red text-paper'
                              : 'border-ink bg-surface text-ink hover:bg-ink hover:text-paper'
                          }`}
                        >
                          {s.title} Winners →
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] font-bold uppercase tracking-[0.08em] text-muted">
                  Other pages:
                </span>
                {LINK_PRESETS.map((preset) => (
                  <button
                    key={preset.href}
                    type="button"
                    onClick={() => setLinkUrl(preset.href)}
                    className={`border px-2 py-1 text-[11px] font-bold transition-colors ${
                      linkUrl === preset.href
                        ? 'border-ink bg-ink text-paper'
                        : 'border-rule bg-paper text-ink hover:border-ink'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Device Visibility & Active Status */}
            <div className="border border-rule bg-paper p-3.5 space-y-3">
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-ink">
                  <input
                    type="checkbox"
                    checked={showOnMobile}
                    onChange={(e) => setShowOnMobile(e.target.checked)}
                    className="h-4 w-4 accent-cobalt"
                  />
                  <Smartphone size={13} className="text-cobalt" />
                  <span>Show on Mobile</span>
                </label>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-ink">
                  <input
                    type="checkbox"
                    checked={showOnDesktop}
                    onChange={(e) => setShowOnDesktop(e.target.checked)}
                    className="h-4 w-4 accent-cobalt"
                  />
                  <Monitor size={13} className="text-cobalt" />
                  <span>Show on Desktop</span>
                </label>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-ink">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 accent-brand-red"
                  />
                  <span>Active on Home</span>
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={saving || uploadingDesktop || uploadingMobile}
                className="btn-primary"
              >
                {saving
                  ? 'Saving...'
                  : editingBannerId
                  ? 'Save Banner Changes'
                  : 'Publish Banner to Home'}
              </button>
              {editingBannerId && (
                <button type="button" onClick={resetForm} className="btn-secondary">
                  Discard Changes
                </button>
              )}
            </div>
          </div>

          {/* Right column: Compact Sticky Preview & Specs (no stretched empty box) */}
          <div className="flex flex-col gap-4 self-start lg:sticky lg:top-4">
            <div className="rounded-xl border border-slate-200 bg-paper p-4 shadow-2xs">
              <div className="mb-3 flex items-center justify-between gap-2 border-b border-rule pb-2.5">
                <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
                  Live Responsive Preview
                </span>
                <div className="flex overflow-hidden rounded-lg border border-slate-300">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('desktop')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold ${
                      previewMode === 'desktop'
                        ? 'bg-ink text-paper'
                        : 'bg-paper text-ink hover:bg-surface'
                    }`}
                  >
                    <Monitor size={12} /> Desktop (2:1)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('mobile')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold ${
                      previewMode === 'mobile'
                        ? 'bg-ink text-paper'
                        : 'bg-paper text-ink hover:bg-surface'
                    }`}
                  >
                    <Smartphone size={12} /> Mobile (375px)
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-center rounded-lg bg-surface p-3">
              {previewMode === 'desktop' ? (
                <div className="w-full border border-ink bg-paper">
                  <div className="aspect-[2/1] w-full overflow-hidden bg-surface">
                    {imageUrl ? (
                      <img
                        src={imageUrl}
                        alt={title || 'Desktop banner preview'}
                        className="h-full w-full object-cover object-center"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted">
                        <ImageIcon size={28} />
                        <span className="text-xs font-bold uppercase tracking-[0.08em]">
                          1024 × 512 (2:1) Preview
                        </span>
                      </div>
                    )}
                  </div>
                  {showCaptionBar && (title || subtitle || ctaLabel) && (
                    <div className="flex items-center justify-between gap-3 border-t border-ink px-4 py-2.5">
                      <div className="min-w-0">
                        {badgeText && (
                          <span className="mr-2 bg-brand-red px-1.5 py-0.5 text-[10px] font-bold uppercase text-paper">
                            {badgeText}
                          </span>
                        )}
                        <span className="text-xs font-bold text-ink">{title}</span>
                      </div>
                      {ctaLabel && (
                        <span className="shrink-0 bg-ink px-2.5 py-1 text-[11px] font-bold text-paper">
                          {ctaLabel} →
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* 375px-proportioned mobile viewport preview */
                <div className="w-full max-w-[300px] border-2 border-ink bg-paper">
                  <div className="flex items-center justify-between border-b border-ink px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
                    <span>ELITE ಕನ್ನಡಿಗ</span>
                    <span>Mobile Header</span>
                  </div>
                  <div className="border-b border-ink">
                    <div
                      className={`relative ${
                        mobileImageUrl ? 'aspect-[4/3]' : 'aspect-[2/1]'
                      } w-full overflow-hidden bg-surface`}
                    >
                      {mobileImageUrl || imageUrl ? (
                        <img
                          src={mobileImageUrl || imageUrl}
                          alt={title || 'Mobile banner preview'}
                          className="h-full w-full object-cover object-center"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-muted">
                          <Smartphone size={22} />
                          <span className="text-[11px] font-bold">Mobile View</span>
                        </div>
                      )}
                      <div className="absolute bottom-2.5 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full border border-ink/10 bg-paper/95 px-1.5 py-[3px] shadow-sm">
                        <span className="h-1 w-3 rounded-full bg-ink" />
                        <span className="h-1 w-1 rounded-full bg-[#D4D4D8]" />
                        <span className="h-1 w-1 rounded-full bg-[#D4D4D8]" />
                      </div>
                    </div>
                  </div>
                  <div className="p-3">
                    <p className="text-lg font-extrabold leading-none text-ink">
                      ELITE <span className="text-brand-red">ಕನ್ನಡಿಗ</span>
                    </p>
                    <p className="mt-1 text-[10px] text-muted">Hero follows cleanly below</p>
                  </div>
                </div>
              )}
            </div>
            </div>

            {/* Structured Banner Specs & Status Card */}
            <div className="rounded-xl border border-slate-200 bg-paper p-4 shadow-2xs">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-slate-500">
                Banner Specifications &amp; Status
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  <span className="block text-[10px] font-bold uppercase text-slate-500">
                    Optimal Size
                  </span>
                  <strong className="font-mono text-slate-900">1024 × 512 px</strong>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  <span className="block text-[10px] font-bold uppercase text-slate-500">
                    Aspect Ratio
                  </span>
                  <strong className="font-mono text-slate-900">2:1 Landscape</strong>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  <span className="block text-[10px] font-bold uppercase text-slate-500">
                    Published
                  </span>
                  <strong className="text-slate-900">{banners.filter((b) => b.is_active).length} Active</strong>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  <span className="block text-[10px] font-bold uppercase text-slate-500">
                    Auto-Slide
                  </span>
                  <strong className="text-slate-900">{intervalMs === 0 ? 'Manual' : `${intervalMs / 1000}s`}</strong>
                </div>
              </div>
            </div>
          </div>
        </form>
      </div>

      {/* Existing Banners List */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
            Configured Home Banners ({banners.length})
          </h4>
          <button
            type="button"
            onClick={loadBannerState}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-muted hover:text-ink"
          >
            <RefreshCw size={12} /> Refresh
          </button>
        </div>

        {loading ? (
          <div className="border border-rule bg-surface p-8 text-center text-xs font-bold uppercase tracking-[0.1em] text-muted">
            Loading banners...
          </div>
        ) : banners.length === 0 ? (
          <div className="border border-rule bg-surface p-8 text-center">
            <p className="text-sm font-bold text-ink">No banners uploaded yet</p>
            <p className="mt-1 text-xs text-muted">
              Upload your first 1024 × 512 (2:1) banner above. While empty, the Home screen keeps its clean Hero layout with zero extra spacing.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {banners.map((banner, idx) => {
              const info = formatAspectInfo(banner.image_width, banner.image_height)
              return (
                <div
                  key={banner.id}
                  className={`flex flex-col gap-4 border bg-paper p-4 sm:flex-row sm:items-center sm:justify-between ${
                    banner.is_active ? 'border-ink' : 'border-rule opacity-75'
                  }`}
                >
                  <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
                    {/* 2:1 Thumbnail */}
                    <div className="w-full shrink-0 border border-ink bg-surface sm:w-48">
                      <div className="aspect-[2/1] w-full overflow-hidden">
                        <img
                          src={banner.image_url}
                          alt={banner.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    </div>

                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="bg-ink px-1.5 py-0.5 font-mono text-[10px] font-bold text-paper">
                          #{String(idx + 1).padStart(2, '0')}
                        </span>
                        <span
                          className={`badge ${
                            banner.is_active ? 'badge-brand' : 'badge-ink'
                          }`}
                        >
                          {banner.is_active ? 'Active' : 'Hidden'}
                        </span>
                        {banner.image_width && banner.image_height && (
                          <span className="badge">
                            {banner.image_width}×{banner.image_height}
                            {info ? ` · ${info.ratioText}` : ''}
                          </span>
                        )}
                        {banner.mobile_image_url && (
                          <span className="badge badge-cobalt">Custom Mobile</span>
                        )}
                        <span
                          className={`badge ${
                            banner.show_on_mobile !== false ? 'badge-cobalt' : 'badge-ink'
                          }`}
                        >
                          {banner.show_on_mobile !== false ? 'Mobile: On' : 'Mobile: Off'}
                        </span>
                        <span
                          className={`badge ${
                            banner.show_on_desktop !== false ? 'badge-cobalt' : 'badge-ink'
                          }`}
                        >
                          {banner.show_on_desktop !== false ? 'Desktop: On' : 'Desktop: Off'}
                        </span>
                      </div>

                      <p className="truncate text-sm font-bold text-ink">
                        {banner.title || 'Untitled Banner'}
                      </p>

                      {banner.link_url && (
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-xs font-medium text-cobalt">
                            Links to: {banner.link_url}
                          </p>
                          <a
                            href={banner.link_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-ink underline hover:text-brand-red"
                          >
                            Preview <ExternalLink size={10} />
                          </a>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Row Controls */}
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleMoveBanner(idx, -1)}
                      disabled={idx === 0}
                      className="grid h-9 w-9 place-items-center border border-rule text-ink transition-colors hover:border-ink hover:bg-surface disabled:opacity-35"
                      title="Move up"
                      aria-label="Move banner up"
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveBanner(idx, 1)}
                      disabled={idx === banners.length - 1}
                      className="grid h-9 w-9 place-items-center border border-rule text-ink transition-colors hover:border-ink hover:bg-surface disabled:opacity-35"
                      title="Move down"
                      aria-label="Move banner down"
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleBannerDevice(banner, 'mobile')}
                      className={`grid h-9 w-9 place-items-center border transition-colors ${
                        banner.show_on_mobile !== false
                          ? 'border-cobalt bg-cobalt text-paper hover:bg-paper hover:text-cobalt'
                          : 'border-rule bg-paper text-muted hover:border-ink hover:text-ink'
                      }`}
                      title={
                        banner.show_on_mobile !== false
                          ? 'Visible on Mobile (click to hide)'
                          : 'Hidden on Mobile (click to show)'
                      }
                      aria-label="Toggle banner on mobile"
                    >
                      <Smartphone size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleBannerDevice(banner, 'desktop')}
                      className={`grid h-9 w-9 place-items-center border transition-colors ${
                        banner.show_on_desktop !== false
                          ? 'border-cobalt bg-cobalt text-paper hover:bg-paper hover:text-cobalt'
                          : 'border-rule bg-paper text-muted hover:border-ink hover:text-ink'
                      }`}
                      title={
                        banner.show_on_desktop !== false
                          ? 'Visible on Desktop (click to hide)'
                          : 'Hidden on Desktop (click to show)'
                      }
                      aria-label="Toggle banner on desktop"
                    >
                      <Monitor size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleBannerActive(banner)}
                      className="grid h-9 w-9 place-items-center border border-rule text-ink transition-colors hover:border-ink hover:bg-surface"
                      title={banner.is_active ? 'Hide from Home' : 'Show on Home'}
                      aria-label={banner.is_active ? 'Hide banner' : 'Show banner'}
                    >
                      {banner.is_active ? <Eye size={14} /> : <EyeOff size={14} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditBanner(banner)}
                      className="grid h-9 w-9 place-items-center border border-rule text-ink transition-colors hover:border-ink hover:bg-surface"
                      title="Edit banner"
                      aria-label="Edit banner"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBanner(banner)}
                      className="grid h-9 w-9 place-items-center border border-rule text-muted transition-colors hover:border-brand-red hover:bg-brand-red hover:text-paper"
                      title="Delete banner"
                      aria-label="Delete banner"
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
