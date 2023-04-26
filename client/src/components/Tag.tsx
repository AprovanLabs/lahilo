import React from 'react'

const Tag: React.FC<
  React.PropsWithChildren<JSX.IntrinsicElements['button']>
> = ({
  children,
  className = '',
  ...props
}: React.PropsWithChildren<any>) => (
  <span
    className={`${className} font-bold" mx-auto mt-2 w-fit select-none whitespace-nowrap rounded-full bg-slate-500 px-2 text-center text-[10px]`}
    {...props}
  >
    {children}
  </span>
)

export default Tag
