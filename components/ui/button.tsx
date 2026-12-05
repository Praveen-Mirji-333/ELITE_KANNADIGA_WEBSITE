import { Button as ButtonPrimitive } from '@base-ui/react/button'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center gap-2 rounded-none border bg-clip-padding text-base sm:text-lg font-bold leading-6 whitespace-nowrap transition-colors duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          'border-ink bg-ink text-paper hover:bg-paper hover:text-ink',
        secondary:
          'border-ink bg-paper text-ink hover:bg-ink/5',
        brand:
          'border-brand-red bg-brand-red text-paper hover:bg-paper hover:text-brand-red',
        cobalt:
          'border-cobalt bg-cobalt text-paper hover:bg-paper hover:text-cobalt',
        outline:
          'border-ink bg-paper text-ink hover:bg-ink/5',
        ghost:
          'border-transparent bg-transparent text-ink hover:border-rule hover:bg-surface',
        destructive:
          'border-brand-red bg-paper text-brand-red hover:bg-brand-red hover:text-paper',
        link: 'border-transparent bg-transparent px-0 text-cobalt underline-offset-4 hover:underline',
      },
      size: {
        default: 'min-h-[47px] min-w-[44px] px-6 py-2.5',
        xs: 'min-h-[36px] min-w-[36px] px-3 py-1.5 text-xs leading-4',
        sm: 'min-h-[44px] min-w-[44px] px-4 py-2 text-sm leading-5',
        lg: 'min-h-[52px] min-w-[44px] px-7 py-3 text-lg leading-6',
        icon: 'size-11',
        'icon-xs': 'size-9',
        'icon-sm': 'size-10',
        'icon-lg': 'size-12',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

function Button({
  className,
  variant = 'default',
  size = 'default',
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
