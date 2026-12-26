import * as Dialog from '@radix-ui/react-dialog'
import * as Tip from '@radix-ui/react-tooltip'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { useT } from '@/i18n/provider'
export function Modal({
  title,
  description,
  className = '',
  close,
  children,
  drawer = false,
}: {
  title: ReactNode
  description?: string
  className?: string
  close: () => void
  children: ReactNode
  drawer?: boolean
}) {
  const t = useT()
  return (
    <Dialog.Root
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          {...(!description && { 'aria-describedby': undefined })}
          className={drawer ? 'drawer' : ('modal ' + className).trim()}
        >
          <div className={drawer ? 'sr-only' : 'flex justify-between items-center mb-4'}>
            {description ? (
              <div>
                <Dialog.Title>{title}</Dialog.Title>
                <Dialog.Description>{description}</Dialog.Description>
              </div>
            ) : (
              <Dialog.Title>{title}</Dialog.Title>
            )}
            <Dialog.Close aria-label={t('Close')} className="icon-btn">
              <X />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
export function Hint({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tip.Root>
      <Tip.Trigger asChild>{children}</Tip.Trigger>
      <Tip.Portal>
        <Tip.Content sideOffset={6} className="tip">
          {label}
        </Tip.Content>
      </Tip.Portal>
    </Tip.Root>
  )
}
export const Tooltips = Tip.Provider
