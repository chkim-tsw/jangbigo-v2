"use client"

import { useLoadingStore } from "@/lib/loading-store"
import { cn } from "@/lib/utils"

export function LoadingBar() {
  const isLoading = useLoadingStore((state) => state.isLoading)

  if (!isLoading) return null

  return (
    <div className="fixed inset-0 z-[100] pointer-events-none">
      {/* Top progress bar */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-primary/20 overflow-hidden">
        <div 
          className={cn(
            "h-full bg-primary",
            "animate-loading-bar"
          )}
        />
      </div>
      
      {/* Optional: Subtle overlay */}
      <div className="absolute inset-0 bg-background/30 backdrop-blur-[1px] pointer-events-auto" />
      
      {/* Center spinner */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    </div>
  )
}
