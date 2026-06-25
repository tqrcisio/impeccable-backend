import { cn } from "@/lib/utils"

/** Centered page container matching the source's per-breakpoint widths. */
export function Container({
  className,
  children,
  id,
}: {
  className?: string
  children: React.ReactNode
  id?: string
}) {
  return (
    <div
      id={id}
      className={cn(
        "mx-auto w-full sm:max-w-[640px] md:max-w-[768px] lg:max-w-[924px] xl:max-w-[1180px] 2xl:max-w-[1536px]",
        className
      )}
    >
      {children}
    </div>
  )
}
