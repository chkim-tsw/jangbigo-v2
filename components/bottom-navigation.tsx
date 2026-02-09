"use client"

import { Home, Users, CheckSquare, FileText, Menu } from "lucide-react"
import { cn } from "@/lib/utils"

type TabType = "home" | "schedule" | "order" | "community" | "profile"

interface BottomNavigationProps {
  activeTab: TabType
  onTabChange: (tab: TabType) => void
  onResetTab?: (tab: TabType) => void
  disabledTabs?: TabType[]
}

const tabs = [
  { id: "home" as const, label: "홈", icon: Home },
  { id: "community" as const, label: "모임방", icon: Users },
  { id: "order" as const, label: "발주하기", icon: CheckSquare },
  { id: "schedule" as const, label: "내작업", icon: FileText },
  { id: "profile" as const, label: "더보기", icon: Menu },
]

export function BottomNavigation({ activeTab, onTabChange, onResetTab, disabledTabs = [] }: BottomNavigationProps) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 safe-area-bottom">
      <div className="absolute inset-0 bg-card border-t border-border/30 shadow-[0_-4px_20px_rgba(0,0,0,0.05)]" />

      <div className="relative flex items-center justify-around h-16 max-w-lg mx-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          const isDisabled = disabledTabs.includes(tab.id)

          return (
            <button
              key={tab.id}
              disabled={isDisabled}
              onClick={() => {
                if (isDisabled) return
                onTabChange(tab.id)
                onResetTab?.(tab.id)
              }}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 flex-1 py-2 transition-all",
                isDisabled ? "opacity-40 cursor-not-allowed" : "active:scale-95",
              )}
            >
              <div
                className={cn(
                  "w-6 h-6 flex items-center justify-center transition-colors",
                  isActive ? "text-primary" : "text-muted-foreground",
                )}
              >
                <Icon className={cn("w-5 h-5", isActive && "stroke-[2.5px]")} />
              </div>
              <span
                className={cn(
                  "text-[10px] font-medium transition-colors",
                  isActive ? "text-primary" : "text-muted-foreground",
                )}
              >
                {tab.label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
