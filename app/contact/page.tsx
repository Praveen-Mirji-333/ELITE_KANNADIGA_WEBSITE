import { ArrowUpRight, Mail, MessageSquare } from 'lucide-react'
import { LegalPage } from '../../components/layout/LegalPage'
import { CategoryMarker } from '../../components/ui/editorial'

export const metadata = {
  title: 'Contact Support | ELITE ಕನ್ನಡಿಗ',
  description: 'Get in touch with ELITE ಕನ್ನಡಿಗ community administrators',
}

export default function ContactPage() {
  return (
    <LegalPage
      kicker="Support"
      title="Contact & support"
      description="For tournament inquiries, sponsorships, account issues, or general community support, use one of the official channels below."
    >
      <div className="grid gap-8 md:grid-cols-[1.66fr_1fr] md:gap-[50px]">
        <div className="border border-ink bg-paper p-6 sm:p-8">
          <CategoryMarker accent="red">Direct email</CategoryMarker>
          <div className="mt-5 flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center border border-ink bg-surface text-ink">
              <Mail size={20} />
            </span>
            <h2 className="!mt-0 text-[24px] font-bold leading-[30px] text-ink">
              Email support
            </h2>
          </div>
          <p className="!mt-4 !text-base !leading-[24px] text-muted">
            Best for tournament registration disputes, prize verification,
            sponsorship inquiries, and account credential issues.
          </p>
          <a
            href="mailto:support@elitekannadiga.com"
            className="btn-primary mt-6 inline-flex"
          >
            <span>support@elitekannadiga.com</span>
            <ArrowUpRight size={16} />
          </a>
        </div>

        <div className="border border-rule-box bg-surface p-6 sm:p-8">
          <CategoryMarker accent="cobalt">Live chat</CategoryMarker>
          <div className="mt-5 flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center border border-ink bg-paper text-ink">
              <MessageSquare size={20} />
            </span>
            <h2 className="!mt-0 text-[24px] font-bold leading-[30px] text-ink">
              Community Discord
            </h2>
          </div>
          <p className="!mt-4 !text-base !leading-[24px] text-muted">
            Join the live player lobby for custom room announcements, squad
            check-ins, and match coordination.
          </p>
          <p className="!mt-6 border-t border-rule pt-4 !text-base font-bold text-ink">
            ELITE ಕನ್ನಡಿಗ Official
          </p>
        </div>
      </div>
    </LegalPage>
  )
}
