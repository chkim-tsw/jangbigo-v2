"use client"

import { useState } from "react"
import { X, ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  ladderFloorData,
  ladderTonnageList,
  getAvailableTonnagesForFloor,
  getTonnageFloorRange,
} from "@/lib/data/ladder-spec"

interface LadderSelectorProps {
  onClose: () => void
  onConfirm: (selection: {
    floor: string
    height: string
    tonnage: string
    options: {
      height?: string
      support?: string
      distance?: string
      hasDump?: boolean
    }
  }) => void
}

export function LadderSelector({ onClose, onConfirm }: LadderSelectorProps) {
  const [selectedFloorNum, setSelectedFloorNum] = useState<number | null>(null)
  const [selectedTonnages, setSelectedTonnages] = useState<Set<string>>(new Set())
  
  // 옵션 상태
  const [selectedHeight, setSelectedHeight] = useState("")
  const [selectedSupport, setSelectedSupport] = useState("")
  const [selectedDistance, setSelectedDistance] = useState("")
  const [hasDump, setHasDump] = useState(false)

  // 층수 선택 핸들러 - 가능한 톤수가 모두 선택된 상태로 시작
  const handleFloorSelect = (floorNum: number) => {
    setSelectedFloorNum(floorNum)
    const availableTons = getAvailableTonnagesForFloor(floorNum)
    setSelectedTonnages(new Set(availableTons))
  }

  // 톤수 토글 핸들러 (선택/해제)
  const handleTonnageToggle = (tonnage: string) => {
    setSelectedTonnages(prev => {
      const newSet = new Set(prev)
      if (newSet.has(tonnage)) {
        newSet.delete(tonnage)
      } else {
        newSet.add(tonnage)
      }
      return newSet
    })
  }

  // 확인 핸들러
  const handleConfirm = () => {
    if (selectedFloorNum !== null) {
      const floorInfo = ladderFloorData.find(f => f.floor === selectedFloorNum)
      onConfirm({
        floor: floorInfo?.label || `${selectedFloorNum}층`,
        height: floorInfo?.height || "",
        tonnage: selectedTonnages.size > 0 ? Array.from(selectedTonnages).join(", ") : "",
        options: {
          height: selectedHeight || undefined,
          support: selectedSupport || undefined,
          distance: selectedDistance || undefined,
          hasDump,
        },
      })
    }
  }

  // 선택된 층수에 따른 가능한 톤수
  const availableTonnages = selectedFloorNum !== null
    ? getAvailableTonnagesForFloor(selectedFloorNum)
    : []

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background">
      {/* 헤더 */}
      <div className="flex items-center justify-between p-4 border-b">
        <button onClick={onClose} className="p-2">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <div className="flex items-center gap-2">
          <h1 className="text-lg font-bold">기종/옵션</h1>
          <ChevronRight className="w-4 h-4 text-muted-foreground" />
        </div>
        <button onClick={onClose} className="p-2">
          <X className="w-6 h-6" />
        </button>
      </div>

      {/* 스크롤 영역 */}
      <div className="flex-1 overflow-y-auto p-4 pb-40">
        {/* 층수/톤수 선택 영역 */}
        <div className="flex gap-4 mb-8">
          {/* 층수선택 */}
          <div className="flex-1 flex flex-col">
            <p className="text-sm font-semibold mb-3 text-center">층수선택</p>
            <div className="border rounded-xl p-2 h-[320px] overflow-y-auto">
              {ladderFloorData.map((item) => {
                const isSelected = selectedFloorNum === item.floor
                return (
                  <button
                    key={item.floor}
                    onClick={() => handleFloorSelect(item.floor)}
                    className={cn(
                      "w-full py-3 px-4 text-center font-medium transition-colors rounded-lg",
                      isSelected
                        ? "bg-primary/20 border-2 border-primary"
                        : "hover:bg-muted"
                    )}
                  >
                    {item.label} ({item.height})
                  </button>
                )
              })}
            </div>
          </div>

          {/* 톤수선택 */}
          <div className="flex-1 flex flex-col">
            <p className="text-sm font-semibold mb-3 text-center">장비 톤수선택</p>
            <div className="space-y-2 h-[320px] overflow-y-auto">
              {ladderTonnageList.map((ton) => {
                const isAvailable = selectedFloorNum !== null ? availableTonnages.includes(ton) : false
                const isSelected = selectedTonnages.has(ton)
                return (
                  <button
                    key={ton}
                    onClick={() => isAvailable && handleTonnageToggle(ton)}
                    disabled={!isAvailable}
                    className={cn(
                      "w-full py-3 px-4 rounded-xl border-2 font-semibold transition-colors",
                      isSelected
                        ? "bg-primary/20 border-primary text-foreground"
                        : isAvailable
                          ? "bg-background border-border hover:border-primary/50"
                          : "bg-muted/50 border-border/50 text-muted-foreground cursor-not-allowed"
                    )}
                  >
                    {ton}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* 옵션선택 */}
        <p className="text-sm font-semibold mb-3">옵션선택</p>
        <div className="flex flex-wrap gap-2 mb-4">
          {/* 전고 드롭다운 (4.0~2.3) */}
          <select
            value={selectedHeight}
            onChange={(e) => setSelectedHeight(e.target.value)}
            className={cn(
              "flex-1 min-w-[100px] py-3 px-3 rounded-xl border-2 font-medium transition-colors appearance-none bg-no-repeat",
              selectedHeight
                ? "bg-primary/10 border-primary/30"
                : "bg-muted border-border"
            )}
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
              backgroundPosition: "right 8px center",
              backgroundSize: "16px",
            }}
          >
            <option value="">전고</option>
            {Array.from({ length: 18 }, (_, i) => {
              const height = (2.3 + i * 0.1).toFixed(1)
              return (
                <option key={height} value={`${height}m`}>
                  {height}m
                </option>
              )
            })}
          </select>

          {/* 짐짜주기 드롭다운 */}
          <select
            value={selectedSupport}
            onChange={(e) => setSelectedSupport(e.target.value)}
            className={cn(
              "flex-1 min-w-[100px] py-3 px-3 rounded-xl border-2 font-medium transition-colors appearance-none bg-no-repeat",
              selectedSupport
                ? "bg-primary/10 border-primary/30"
                : "bg-muted border-border"
            )}
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
              backgroundPosition: "right 8px center",
              backgroundSize: "16px",
            }}
          >
            <option value="">짐짜주기없음</option>
            <option value="상차">상차</option>
            <option value="하차">하차</option>
            <option value="상하차">상하차</option>
          </select>

          {/* 이동거리 드롭다운 */}
          <select
            value={selectedDistance}
            onChange={(e) => setSelectedDistance(e.target.value)}
            className={cn(
              "flex-1 min-w-[100px] py-3 px-3 rounded-xl border-2 font-medium transition-colors appearance-none bg-no-repeat",
              selectedDistance
                ? "bg-primary/10 border-primary/30"
                : "bg-muted border-border"
            )}
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
              backgroundPosition: "right 8px center",
              backgroundSize: "16px",
            }}
          >
            <option value="">이동거리</option>
            <option value="관내">관내</option>
            <option value="관외">관외</option>
          </select>
        </div>

        {/* 덤프 버튼 */}
        <button
          onClick={() => setHasDump(!hasDump)}
          className={cn(
            "py-3 px-6 rounded-xl border-2 font-medium transition-colors",
            hasDump
              ? "bg-primary/10 border-primary/30"
              : "bg-muted border-border"
          )}
        >
          덤프
        </button>
      </div>

      {/* 하단 완료 버튼 */}
      <div className="fixed bottom-20 left-0 right-0 p-4 bg-background border-t">
        <Button
          onClick={handleConfirm}
          disabled={selectedFloorNum === null}
          className="w-full h-14 rounded-xl text-lg font-bold bg-primary hover:bg-primary/90 text-primary-foreground disabled:bg-muted disabled:text-muted-foreground"
        >
          완료
        </Button>
      </div>
    </div>
  )
}
