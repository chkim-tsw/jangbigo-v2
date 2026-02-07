"use client"

import { useState, useMemo } from "react"
import { X, ChevronRight, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

// 톤수별 길이 데이터 (전체 길이 순서대로)
const allLengths = [
  "16M", "18M", "20M", "21M",        // 1톤
  "22M", "24M", "25M",                // 2.5톤
  "26M", "28M", "30M", "32M", "34M",  // 3.5톤
  "38M", "40M", "45M", "50M", "54M",  // 5톤
  "58M", "60M", "65M", "70M",         // 18톤
  "75M",                              // 19톤
  "3.5톤", "5톤", "60M", "70M"        // 굴절 (가격표 기준)
]

const tonnageData = [
  { ton: "1톤", lengths: ["16M", "18M", "20M", "21M"], startIndex: 0 },
  { ton: "2.5톤", lengths: ["22M", "24M", "25M"], startIndex: 4 },
  { ton: "3.5톤", lengths: ["26M", "28M", "30M", "32M", "34M"], startIndex: 7 },
  { ton: "5톤", lengths: ["38M", "40M", "45M", "50M", "54M"], startIndex: 12 },
  { ton: "18톤", lengths: ["58M", "60M", "65M", "70M"], startIndex: 17 },
  { ton: "19톤", lengths: ["75M"], startIndex: 21 },
  { ton: "굴절", lengths: ["3.5톤", "5톤", "60M", "70M"], startIndex: 22, isSpecial: true },
]

const optionsList = ["윈찌", "인버터", "단축"]

interface EquipmentSelectorProps {
  onClose: () => void
  onConfirm: (selection: {
    tonnages: string[]
    lengths: string[]
    options: string[]
    maxHeight?: string
  }) => void
}

export function EquipmentSelector({ onClose, onConfirm }: EquipmentSelectorProps) {
  // 선택된 길이들 (인덱스 기반)
  const [selectedLengthIndices, setSelectedLengthIndices] = useState<Set<number>>(new Set())
  // 선택된 옵션들
  const [selectedOptions, setSelectedOptions] = useState<Set<string>>(new Set())
  // 전고 선택
  const [maxHeight, setMaxHeight] = useState("")

  // 길이의 전체 인덱스 구하기
  const getLengthGlobalIndex = (length: string) => {
    return allLengths.indexOf(length)
  }

  // 톤수 클릭 핸들러 - 해당 톤수의 모든 길이부터 마지막까지 선택
  // 굴절은 전체선택 기능 없음
  const handleTonnageClick = (tonnage: typeof tonnageData[0]) => {
    // 굴절은 톤수 버튼 클릭 시 전체선택 기능 없음
    if (tonnage.isSpecial) return
    
    const newSelected = new Set(selectedLengthIndices)
    const tonnageStartIndex = tonnage.startIndex
    const isAllSelected = tonnage.lengths.every(
      (_, i) => selectedLengthIndices.has(tonnageStartIndex + i)
    )

    if (isAllSelected) {
      // 이미 모두 선택된 경우 - 해당 톤수부터 끝까지 모두 해제
      for (let i = tonnageStartIndex; i < allLengths.length; i++) {
        newSelected.delete(i)
      }
    } else {
      // 선택되지 않은 경우 - 해당 톤수의 길이들만 선택
      tonnage.lengths.forEach((_, i) => {
        newSelected.add(tonnageStartIndex + i)
      })
    }

    setSelectedLengthIndices(newSelected)
  }

  // 길이 클릭 핸들러 - 클릭한 길이부터 해당 톤수의 마지막 길이까지 선택
  // 굴절은 개별 선택만 가능
  const handleLengthClick = (tonnage: typeof tonnageData[0], lengthIndex: number) => {
    const newSelected = new Set(selectedLengthIndices)
    const globalIndex = tonnage.startIndex + lengthIndex
    
    // 현재 클릭한 길이가 선택되어 있는지 확인
    const isCurrentSelected = selectedLengthIndices.has(globalIndex)
    
    // 굴절은 단일 선택만 가능 (하나만 선택 가능)
    if (tonnage.isSpecial) {
      // 먼저 굴절의 모든 선택을 해제
      tonnage.lengths.forEach((_, i) => {
        newSelected.delete(tonnage.startIndex + i)
      })
      // 클릭한 것이 이미 선택되어 있지 않았다면 선택
      if (!isCurrentSelected) {
        newSelected.add(globalIndex)
      }
      setSelectedLengthIndices(newSelected)
      return
    }
    
    if (isCurrentSelected) {
      // 클릭한 길이부터 해당 톤수 끝까지 해제
      for (let i = lengthIndex; i < tonnage.lengths.length; i++) {
        newSelected.delete(tonnage.startIndex + i)
      }
    } else {
      // 클릭한 길이부터 해당 톤수 끝까지 선택
      for (let i = lengthIndex; i < tonnage.lengths.length; i++) {
        newSelected.add(tonnage.startIndex + i)
      }
    }

    setSelectedLengthIndices(newSelected)
  }

  // 옵션 클릭 핸들러
  const handleOptionClick = (option: string) => {
    const newOptions = new Set(selectedOptions)
    if (newOptions.has(option)) {
      newOptions.delete(option)
    } else {
      newOptions.add(option)
    }
    setSelectedOptions(newOptions)
  }

  // 선택된 톤수/길이 계산
  const selectedInfo = useMemo(() => {
    const tonnages: string[] = []
    const lengths: string[] = []

    tonnageData.forEach((tonnage) => {
      const selectedInTonnage = tonnage.lengths.filter((_, i) => 
        selectedLengthIndices.has(tonnage.startIndex + i)
      )
      
      if (selectedInTonnage.length > 0) {
        tonnages.push(tonnage.ton)
        lengths.push(...selectedInTonnage)
      }
    })

    return { tonnages, lengths }
  }, [selectedLengthIndices])

  // 장비대금 계산 (예시)
  const equipmentPrice = useMemo(() => {
    const basePrice = 100000
    const pricePerLength = selectedInfo.lengths.length * 50000
    return basePrice + pricePerLength
  }, [selectedInfo.lengths])

  // 확인 핸들러
  const handleConfirm = () => {
    onConfirm({
      tonnages: selectedInfo.tonnages,
      lengths: selectedInfo.lengths,
      options: Array.from(selectedOptions),
      maxHeight: maxHeight || undefined,
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background">
      {/* 헤더 */}
      <div className="flex items-center justify-between p-4 border-b">
        <div className="w-10" />
        <h1 className="text-lg font-bold">장비기종</h1>
        <button onClick={onClose} className="p-2">
          <X className="w-6 h-6" />
        </button>
      </div>

      {/* 장비대금 배너 */}
      {selectedInfo.lengths.length > 0 && (
        <div className="mx-4 mt-4 p-4 bg-yellow-400 rounded-xl flex items-center gap-3">
          <div className="w-8 h-8 bg-yellow-300 rounded-full flex items-center justify-center">
            <Check className="w-5 h-5 text-yellow-700" />
          </div>
          <div className="flex-1">
            <p className="font-bold text-yellow-900">
              장비대금 : {(equipmentPrice / 10000).toLocaleString()}만원
            </p>
            <p className="text-sm text-yellow-800">소요시간 : 1일</p>
          </div>
          <button className="text-yellow-700">
            <X className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* 스크롤 영역 */}
      <div className="flex-1 overflow-y-auto p-4 pb-48">
        {/* 기종선택 */}
        <p className="font-semibold mb-4">기종선택</p>
        
        <div className="space-y-3">
          {tonnageData.map((tonnage) => {
            // 해당 톤수에서 선택된 길이가 있는지
            const hasSelectedInTonnage = tonnage.lengths.some((_, i) => 
              selectedLengthIndices.has(tonnage.startIndex + i)
            )
            
            return (
              <div key={tonnage.ton} className="flex items-center gap-2 flex-wrap">
                {/* 톤수 버튼 */}
                <button
                  onClick={() => handleTonnageClick(tonnage)}
                  className={cn(
                    "min-w-[80px] px-3 py-3 rounded-xl border-2 font-bold text-lg flex items-center justify-center gap-1 transition-colors",
                    hasSelectedInTonnage
                      ? "bg-yellow-400 border-yellow-500 text-yellow-900"
                      : "bg-background border-border text-foreground",
                    tonnage.isSpecial && "cursor-default"
                  )}
                >
                  {tonnage.ton}
                  {!tonnage.isSpecial && <ChevronRight className="w-4 h-4" />}
                </button>
                
                {/* 길이 버튼들 */}
                {tonnage.lengths.map((length, lengthIndex) => {
                  const globalIndex = tonnage.startIndex + lengthIndex
                  const isSelected = selectedLengthIndices.has(globalIndex)
                  
                  return (
                    <button
                      key={length}
                      onClick={() => handleLengthClick(tonnage, lengthIndex)}
                      className={cn(
                        "min-w-[56px] px-3 py-3 rounded-xl border-2 font-semibold transition-colors",
                        isSelected
                          ? "bg-yellow-200 border-yellow-400 text-yellow-900"
                          : "bg-muted border-border text-foreground"
                      )}
                    >
                      {length}
                    </button>
                  )
                })}
              </div>
            )
          })}
        </div>

        {/* 옵션선택 */}
        <p className="font-semibold mt-8 mb-4">옵션선택</p>
        
        <div className="flex gap-2 flex-wrap">
          {optionsList.map((option) => (
            <button
              key={option}
              onClick={() => handleOptionClick(option)}
              className={cn(
                "flex-1 min-w-[80px] max-w-[120px] py-3 rounded-xl border-2 font-medium transition-colors",
                selectedOptions.has(option)
                  ? "bg-yellow-200 border-yellow-400 text-yellow-900"
                  : "bg-muted border-border text-foreground"
              )}
            >
              {option}
            </button>
          ))}
          
          {/* 전고 드롭다운 */}
          <select
            value={maxHeight}
            onChange={(e) => setMaxHeight(e.target.value)}
            className={cn(
              "flex-1 min-w-[80px] max-w-[120px] py-3 px-3 rounded-xl border-2 font-medium transition-colors appearance-none bg-no-repeat bg-right",
              maxHeight
                ? "bg-yellow-200 border-yellow-400 text-yellow-900"
                : "bg-muted border-border text-foreground"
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
        </div>
      </div>

      {/* 하단 완료 버튼 */}
      <div className="fixed bottom-0 left-0 right-0 p-4 pb-24 bg-background border-t">
        <Button
          onClick={handleConfirm}
          disabled={selectedInfo.lengths.length === 0}
          className="w-full h-14 rounded-xl text-lg font-bold bg-primary hover:bg-primary/90 text-primary-foreground disabled:bg-muted disabled:text-muted-foreground"
        >
          확인 ({selectedInfo.lengths.length}개 선택됨)
        </Button>
      </div>
    </div>
  )
}
