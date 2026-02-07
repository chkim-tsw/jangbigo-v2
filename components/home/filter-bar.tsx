"use client"

import { useState } from "react"
import { ChevronDown, SlidersHorizontal, X, Check } from "lucide-react"
import { cn } from "@/lib/utils"

interface FilterBarProps {
  selectedVehicle: string
  selectedRegion: string
  onVehicleChange: (vehicle: string) => void
  onRegionChange: (region: string) => void
}

const vehicles = ["전체", "1톤", "2.5톤", "3톤", "5톤", "11톤", "25톤"]
const regions = ["전체", "서울", "경기 시흥", "경기 수원", "인천", "부산", "대구"]

function FilterDropdown({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: string[]
  onChange: (value: string) => void
}) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className={cn(
          "flex items-center gap-1 px-3.5 py-2 rounded-full text-sm font-medium transition-all",
          "bg-card card-shadow hover:card-shadow-lg active:scale-[0.97]",
          value !== "전체" ? "text-primary" : "text-foreground",
        )}
      >
        <span>
          {label} {value !== "전체" && `(${value})`}
        </span>
        <ChevronDown className="w-4 h-4 text-muted-foreground" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50">
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/40 animate-fade-in" onClick={() => setOpen(false)} />
          {/* Sheet */}
          <div className="absolute bottom-0 left-0 right-0 bg-card rounded-t-[20px] animate-slide-up max-h-[60vh]">
            {/* Drag Handle */}
            <div className="pt-3 pb-2">
              <div className="drag-handle" />
            </div>
            {/* Header */}
            <div className="flex items-center justify-between px-5 pb-3 border-b border-border/50">
              <h3 className="text-lg font-bold">{label} 선택</h3>
              <button
                onClick={() => setOpen(false)}
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-muted transition-colors"
              >
                <X className="w-5 h-5 text-muted-foreground" />
              </button>
            </div>
            {/* Options */}
            <div className="p-4 grid grid-cols-3 gap-2 overflow-y-auto">
              {options.map((option) => (
                <button
                  key={option}
                  onClick={() => {
                    onChange(option)
                    setOpen(false)
                  }}
                  className={cn(
                    "flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl text-sm font-medium transition-all touch-feedback",
                    value === option
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-foreground hover:bg-muted/70",
                  )}
                >
                  {value === option && <Check className="w-4 h-4" />}
                  {option}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export function FilterBar({ selectedVehicle, selectedRegion, onVehicleChange, onRegionChange }: FilterBarProps) {
  return (
    <div className="flex items-center gap-2 px-4 py-3 bg-transparent overflow-x-auto scrollbar-hide">
      <FilterDropdown label="차량" value={selectedVehicle} options={vehicles} onChange={onVehicleChange} />
      <FilterDropdown label="지역" value={selectedRegion} options={regions} onChange={onRegionChange} />

      <button
        className={cn(
          "flex items-center justify-center w-9 h-9 rounded-full ml-auto shrink-0 transition-all",
          "bg-card card-shadow hover:card-shadow-lg active:scale-[0.95]",
        )}
      >
        <SlidersHorizontal className="w-4 h-4 text-muted-foreground" />
      </button>
    </div>
  )
}
