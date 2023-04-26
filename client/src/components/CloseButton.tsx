const CloseButton: React.FC<
  JSX.IntrinsicElements['div'] & { disabled?: boolean }
> = ({ disabled = false, className = '', ...props }) => (
  <div
    className={`flex h-8 w-8 cursor-pointer select-none items-center justify-center rounded-md transition ease-in-out hover:translate-y-1 hover:bg-slate-300 ${
      disabled && 'pointer-events-none opacity-50'
    } ${className}`}
    {...props}
  >
    ✖
  </div>
)
export default CloseButton
