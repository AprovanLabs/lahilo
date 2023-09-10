import { XIcon } from 'lucide-react'

const CloseButton: React.FC<
  JSX.IntrinsicElements['div'] & { disabled?: boolean }
> = ({
  children,
  disabled = false,
  className = '',
  ...props
}) => (
  <div
    className={`flex h-8 cursor-pointer select-none items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm transition ease-in-out hover:translate-y-1 hover:bg-slate-300 ${
      disabled && 'pointer-events-none opacity-50'
    } ${children ? 'px-2' : 'w-8'} ${className}`}
    {...props}
  >
    <span>
      <XIcon />
    </span>
    {children}
  </div>
)
export default CloseButton
