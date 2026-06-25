import { cn } from "@/lib/utils"

export function CodeBlock({
  code,
  filename,
  caption,
  tone = "neutral",
  className,
}: {
  code: string
  filename?: string
  caption?: string
  tone?: "neutral" | "bad" | "good"
  className?: string
}) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-lg border bg-card",
        tone === "bad" && "border-destructive/30",
        tone === "good" && "border-brand-primary/30",
        className
      )}
    >
      {(filename || caption) && (
        <div className="flex items-center justify-between border-b bg-muted/50 px-4 py-2">
          {filename && (
            <span className="font-mono text-xs text-muted-foreground">{filename}</span>
          )}
          {caption && (
            <span
              className={cn(
                "text-xs font-medium",
                tone === "bad" && "text-destructive",
                tone === "good" && "text-brand-primary",
                tone === "neutral" && "text-muted-foreground"
              )}
            >
              {caption}
            </span>
          )}
        </div>
      )}
      <pre className="overflow-x-auto p-4 text-[13px] leading-relaxed">
        <code className="font-mono">{code}</code>
      </pre>
    </div>
  )
}
