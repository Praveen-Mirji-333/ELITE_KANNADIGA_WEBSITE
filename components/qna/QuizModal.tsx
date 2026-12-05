'use client'

import { useState, useEffect } from 'react'
import { HelpCircle, CheckCircle2, XCircle, X, Sparkles } from 'lucide-react'
import { QnAQuestion } from '../../lib/types'
import { fetchQnAs, submitQnAAnswer } from '../../lib/supabase'
import { AntonBadge, StatusBanner } from '../ui/editorial'

interface QuizModalProps {
  isOpen: boolean
  onClose: () => void
  onXPClaimed?: () => void
}

export function QuizModal({ isOpen, onClose, onXPClaimed }: QuizModalProps) {
  const [questions, setQuestions] = useState<QnAQuestion[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [selectedOption, setSelectedOption] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<{
    submitted: boolean
    correct: boolean
    msg: string
    xpEarned: number
  } | null>(null)

  useEffect(() => {
    if (isOpen) {
      loadQuestions()
    }
  }, [isOpen])

  async function loadQuestions() {
    const data = await fetchQnAs()
    setQuestions(data)
    setCurrentIndex(0)
    setSelectedOption(null)
    setResult(null)
  }

  if (!isOpen) return null

  const currentQ = questions[currentIndex]

  const handleSubmitAnswer = async () => {
    if (selectedOption === null || !currentQ) return
    setSubmitting(true)

    const res = await submitQnAAnswer(currentQ.id, selectedOption)
    setSubmitting(false)

    if (res.success) {
      setResult({
        submitted: true,
        correct: !!res.correct,
        msg: res.message || (res.correct ? 'Correct answer!' : 'Incorrect answer!'),
        xpEarned: res.xp_earned || 0,
      })
      if (res.correct && onXPClaimed) {
        onXPClaimed()
      }
    } else {
      setResult({
        submitted: true,
        correct: false,
        msg: res.error || 'Failed to submit answer',
        xpEarned: 0,
      })
    }
  }

  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1)
      setSelectedOption(null)
      setResult(null)
    } else {
      onClose()
    }
  }

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Free Fire QnA Arena">
      <div className="modal-panel relative max-w-xl p-5 sm:p-7">
        <button
          type="button"
          onClick={onClose}
          className="btn-ghost btn-icon absolute right-4 top-4"
          aria-label="Close quiz"
        >
          <X size={18} />
        </button>

        <div className="mb-5 flex items-center justify-between border-b border-ink pb-4 pr-10">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center border border-ink bg-brand-red text-paper">
              <HelpCircle size={20} />
            </span>
            <div>
              <h3 className="font-sans text-lg font-bold uppercase tracking-tight text-ink sm:text-xl">
                Free Fire QnA Arena
              </h3>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-brand-red">
                Server-validated XP quiz
              </p>
            </div>
          </div>
          {questions.length > 0 && (
            <AntonBadge variant="black" size="sm">
              {currentIndex + 1}/{questions.length}
            </AntonBadge>
          )}
        </div>

        {!currentQ ? (
          <div className="border border-rule bg-surface py-12 text-center text-sm font-medium text-muted">
            Loading quiz questions...
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <span className="badge badge-ink">{currentQ.category}</span>
              <span className="badge badge-cobalt">
                <Sparkles size={12} /> +{currentQ.xp_reward} XP
              </span>
            </div>

            <h4 className="font-sans text-lg font-bold leading-snug text-ink sm:text-xl">
              {currentQ.question}
            </h4>

            <div className="space-y-2.5">
              {currentQ.options.map((option, idx) => {
                const isSelected = selectedOption === idx
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={result?.submitted}
                    onClick={() => setSelectedOption(idx)}
                    className={`flex w-full items-center gap-3 border p-3.5 text-left text-sm font-semibold transition-colors sm:p-4 ${
                      isSelected
                        ? 'border-ink bg-ink text-paper'
                        : 'border-rule bg-paper text-ink hover:border-ink hover:bg-surface'
                    } disabled:cursor-default`}
                  >
                    <span
                      className={`grid h-7 w-7 shrink-0 place-items-center font-display text-xs tracking-wider ${
                        isSelected
                          ? 'bg-brand-red text-paper'
                          : 'border border-ink bg-surface text-ink'
                      }`}
                    >
                      0{idx + 1}
                    </span>
                    <span className="min-w-0 flex-1">{option}</span>
                  </button>
                )
              })}
            </div>

            {result && (
              <StatusBanner tone={result.correct ? 'success' : 'error'}>
                <div className="flex items-start gap-2.5">
                  {result.correct ? (
                    <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
                  ) : (
                    <XCircle size={18} className="mt-0.5 shrink-0" />
                  )}
                  <div>
                    <p className="font-bold">{result.msg}</p>
                    {currentQ.explanation && (
                      <p className="mt-1 text-xs opacity-85">{currentQ.explanation}</p>
                    )}
                  </div>
                </div>
              </StatusBanner>
            )}

            <div className="flex justify-end gap-3 border-t border-rule pt-4">
              {!result?.submitted ? (
                <button
                  type="button"
                  onClick={handleSubmitAnswer}
                  disabled={selectedOption === null || submitting}
                  className="btn-primary"
                >
                  {submitting ? 'Validating...' : 'Submit answer'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleNext}
                  className="btn-cobalt"
                >
                  {currentIndex < questions.length - 1 ? 'Next question' : 'Close quiz'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
