'use client'

import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Image as ImageIcon, Plus, Trash2, Upload } from 'lucide-react'
import {
  fetchFeaturedArenaSlides,
  saveFeaturedArenaSlides,
  supabase,
  type FeaturedArenaSlide,
} from '../../lib/supabase'

interface FeaturedArenaManagerProps {
  onNotify: (msg: string, type?: 'success' | 'error') => void
}

export function FeaturedArenaManager({ onNotify }: FeaturedArenaManagerProps) {
  const [slides, setSlides] = useState<FeaturedArenaSlide[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [imageUrlInput, setImageUrlInput] = useState('')
  const [captionInput, setCaptionInput] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      const data = await fetchFeaturedArenaSlides()
      if (active) {
        setSlides(data)
        setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [])

  async function persistSlides(nextSlides: FeaturedArenaSlide[], successMsg: string) {
    setSlides(nextSlides)
    const res = await saveFeaturedArenaSlides(nextSlides)
    if (res.success) {
      onNotify(successMsg)
    } else {
      onNotify(res.error || 'Failed to update Featured Arena slides.', 'error')
    }
  }

  async function uploadSingleFile(file: File): Promise<string | null> {
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('type', 'images')

      const res = await fetch('/api/upload', { method: 'POST', body: fd })
      const json = await res.json()
      if (json?.success && json?.url) {
        return json.url
      }

      const fileExt = file.name.split('.').pop() || 'jpg'
      const fileName = `featured_arena/${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${fileExt}`
      const { data: uploadData, error: uploadErr } = await supabase.storage
        .from('avatars')
        .upload(fileName, file, { cacheControl: '3600', upsert: true })
      if (!uploadErr && uploadData) {
        const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(fileName)
        if (urlData?.publicUrl) return urlData.publicUrl
      }
    } catch {
      // Ignore and return null
    }
    return null
  }

  async function handleFilesSelected(files: FileList | null) {
    if (!files || files.length === 0) return
    setUploading(true)
    const uploadedSlides: FeaturedArenaSlide[] = []

    for (const file of Array.from(files)) {
      const url = await uploadSingleFile(file)
      if (url) {
        uploadedSlides.push({
          id: `arena-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          image_url: url,
          caption: file.name.replace(/\.[^/.]+$/, ''),
          created_at: new Date().toISOString(),
        })
      }
    }

    setUploading(false)
    if (uploadedSlides.length > 0) {
      const next = [...slides, ...uploadedSlides]
      await persistSlides(
        next,
        `Added ${uploadedSlides.length} Featured Arena ${uploadedSlides.length === 1 ? 'slide' : 'slides'} (16:9)!`
      )
    } else {
      onNotify('Failed to upload selected image(s).', 'error')
    }
  }

  async function handleAddByUrl(e: React.FormEvent) {
    e.preventDefault()
    const cleanUrl = imageUrlInput.trim()
    if (!cleanUrl) return

    const newSlide: FeaturedArenaSlide = {
      id: `arena-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      image_url: cleanUrl,
      caption: captionInput.trim() || undefined,
      created_at: new Date().toISOString(),
    }

    setImageUrlInput('')
    setCaptionInput('')
    await persistSlides([...slides, newSlide], 'Featured Arena slide added!')
  }

  async function handleDelete(id: string) {
    const next = slides.filter((s) => s.id !== id)
    await persistSlides(next, 'Featured Arena slide removed.')
  }

  async function handleMove(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= slides.length) return
    const copy = [...slides]
    const [moved] = copy.splice(index, 1)
    copy.splice(target, 0, moved)
    await persistSlides(copy, 'Slide order updated.')
  }

  return (
    <div className="space-y-6 border-t-2 border-ink pt-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-sans text-sm font-bold uppercase tracking-[0.12em] text-ink">
            Featured Arena Match Slider (16:9)
          </h3>
          <p className="mt-1 text-xs text-muted">
            Upload any number of 16:9 gameplay/match images. Slides automatically every 2 seconds on the Home Page monitor.
          </p>
        </div>
        <span className="badge-brand">2s Auto-Slide · {slides.length} Custom</span>
      </div>

      {/* Upload & URL Form */}
      <div className="space-y-4 border border-ink bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="btn-primary btn-sm cursor-pointer">
            <Upload size={14} />
            <span>{uploading ? 'Uploading 16:9 images...' : 'Upload 16:9 image(s)'}</span>
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={uploading}
              className="sr-only"
              onChange={(e) => {
                handleFilesSelected(e.target.files)
                e.target.value = ''
              }}
            />
          </label>
          <span className="text-xs font-bold uppercase tracking-[0.06em] text-muted">
            Select 1 or multiple 16:9 images
          </span>
        </div>

        <form onSubmit={handleAddByUrl} className="grid gap-3 border-t border-rule pt-4 sm:grid-cols-[1fr_180px_auto]">
          <input
            type="text"
            placeholder="Or paste 16:9 image URL (e.g. /images/featured-arena-slide-1.jpg)"
            value={imageUrlInput}
            onChange={(e) => setImageUrlInput(e.target.value)}
            className="field text-xs"
          />
          <input
            type="text"
            placeholder="Optional caption"
            value={captionInput}
            onChange={(e) => setCaptionInput(e.target.value)}
            className="field text-xs"
          />
          <button type="submit" className="btn-secondary btn-sm">
            <Plus size={14} /> Add URL
          </button>
        </form>
      </div>

      {/* Slides Grid */}
      {loading ? (
        <p className="text-xs text-muted">Loading Featured Arena slides...</p>
      ) : slides.length === 0 ? (
        <div className="border border-dashed border-ink/30 bg-paper p-6 text-center">
          <ImageIcon size={22} className="mx-auto text-brand-red" />
          <p className="mt-2 text-sm font-bold text-ink">Using default 16:9 Arena slides</p>
          <p className="mt-1 text-xs text-muted">
            Upload images above to replace the default slides with your own custom 16:9 match screenshots.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {slides.map((slide, idx) => (
            <div key={slide.id} className="border border-ink bg-paper p-3">
              <div className="relative aspect-video w-full overflow-hidden border border-rule bg-ink">
                <img
                  src={slide.image_url}
                  alt={slide.caption || `Arena slide ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
                <span className="absolute left-2 top-2 bg-ink/85 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-paper">
                  #{idx + 1} · 16:9
                </span>
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2">
                <p className="truncate text-xs font-bold text-ink">
                  {slide.caption || `Slide ${idx + 1}`}
                </p>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMove(idx, -1)}
                    className="btn-ghost btn-icon !h-7 !w-7 disabled:opacity-30"
                    title="Move left"
                  >
                    <ArrowLeft size={13} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === slides.length - 1}
                    onClick={() => handleMove(idx, 1)}
                    className="btn-ghost btn-icon !h-7 !w-7 disabled:opacity-30"
                    title="Move right"
                  >
                    <ArrowRight size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(slide.id)}
                    className="btn-danger btn-icon !h-7 !w-7"
                    title="Remove slide"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
