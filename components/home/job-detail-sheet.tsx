"use client"

import { useState } from "react"
import { Copy, Lock, Trophy, ChevronLeft, AlertCircle, X, CheckCircle } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import type { Job } from "./job-card"
import { cn } from "@/lib/utils"
import { useOrderStore } from "@/lib/order-store"
import { useCashStore } from "@/lib/cash-store"

interface JobDetailSheetProps {
  job: Job | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onCashCharge?: () => void
  onMatchingSuccess?: () => void // 매칭 성공 시 내작업 탭으로 이동
  onEditOrder?: (job: Job) => void // 내발주 수정
  onCancelOrder?: (jobId: string) => void // 발주 취소
  isMyOrder?: boolean // 내가 등록한 발주인지
}

export function JobDetailSheet({ job, open, onOpenChange, onCashCharge, onMatchingSuccess, onEditOrder, onCancelOrder, isMyOrder }: JobDetailSheetProps) {
  const { approveMatching, addNotification } = useOrderStore()
  const userCashPoints = useCashStore((state) => state.getAvailableCash())
  const [showCashPopup, setShowCashPopup] = useState(false)
  const [showConfirmPopup, setShowConfirmPopup] = useState(false)
  const [showAlreadyMatchedPopup, setShowAlreadyMatchedPopup] = useState(false)
  const [showSuccessPopup, setShowSuccessPopup] = useState(false)
  const [isApproving, setIsApproving] = useState(false)
  const [showCancelConfirmPopup, setShowCancelConfirmPopup] = useState(false)
  const [showCannotEditPopup, setShowCannotEditPopup] = useState(false)

  if (!job || !open) return null

  const tierConfig = {
    premium: { label: "신단가", priceColor: "text-primary" },
    standard: { label: "중단가", priceColor: "text-accent" },
    economy: { label: "구단가", priceColor: "text-muted-foreground" },
  }

  const tier = tierConfig[job.priceTier]
  // 발주 시 설정된 수수료 사용 (없으면 기본 30000)
  const requiredPoints = (job as any).feeAmount || 30000
  const hasEnoughPoints = userCashPoints >= requiredPoints

  const handleMatchingApprove = () => {
    if (!hasEnoughPoints) {
      setShowCashPopup(true)
      return
    }
    // 포인트 확인 팝업 표시
    setShowConfirmPopup(true)
  }

  const confirmMatching = () => {
    setShowConfirmPopup(false)
    setIsApproving(true)

    // 매칭 승인 처리
    setTimeout(() => {
      const result = approveMatching(job.id)
      setIsApproving(false)

      if (result.success) {
        setShowSuccessPopup(true)
      } else if (result.error === "이미 매칭이 완료 되었습니다.") {
        setShowAlreadyMatchedPopup(true)
      } else {
        setShowCashPopup(true)
      }
    }, 1000)
  }

  return (
    <div className="fixed inset-0 z-50">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 animate-fade-in" onClick={() => onOpenChange(false)} />

      {/* Sheet */}
      <div className="absolute bottom-0 left-0 right-0 h-[90vh] bg-background rounded-t-[20px] animate-slide-up flex flex-col">
        <div className="pt-3 pb-2 shrink-0">
          <div className="drag-handle" />
        </div>

        <header className="flex items-center justify-between px-4 py-2 border-b border-border/50 shrink-0">
          <div className="flex items-center gap-2">
            <button
              onClick={() => onOpenChange(false)}
              className="w-10 h-10 flex items-center justify-center -ml-2 rounded-full hover:bg-muted transition-colors"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <span className="font-bold text-lg">오더 상세</span>
          </div>
          <button className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-muted transition-colors">
            <Trophy className="w-5 h-5 text-muted-foreground" />
          </button>
        </header>

        <div className="bg-primary/5 border-b border-primary/10 px-4 py-3 shrink-0">
          <p className="text-primary text-sm flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold">
              i
            </span>
            1건 발주시 수주 확률이 84%로 올라갑니다
            <span className="ml-auto text-primary/70">›</span>
          </p>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto pb-40">
          <div className="flex items-center justify-between px-4 py-4 border-b border-border/50">
            <div className="flex items-center gap-3">
              <Avatar className="w-10 h-10">
                <AvatarImage src={job.dispatcherAvatar || "/placeholder.svg"} />
                <AvatarFallback className="bg-primary/10 text-primary text-sm font-medium">
                  {job.ordererName?.slice(0, 2) || "GO"}
                </AvatarFallback>
              </Avatar>
              <span className="font-semibold">{job.ordererName}</span>
            </div>
            <div className="text-right text-sm text-muted-foreground">
              <p>#{job.orderNumber}</p>
              <p>{job.postedAt}</p>
            </div>
          </div>

          <div className="mx-4 mt-4 p-5 bg-card rounded-2xl card-shadow">
            <div className="space-y-6">
              {/* Vehicle */}
              <div>
                <p className="text-xs text-muted-foreground font-medium mb-1">차량</p>
                <p className="text-3xl font-bold">
                  {job.tonnage} {job.length || job.workFloors}
                </p>
              </div>

              {/* Schedule */}
              <div>
                <p className="text-xs text-muted-foreground font-medium mb-1">일정</p>
                <div className="flex items-baseline gap-3">
                  <div>
                    <p className="text-2xl font-bold">
                      {job.workDate}({job.workDay})
                    </p>
                    <p className="text-lg text-muted-foreground">{job.arrivalTime}</p>
                  </div>
                  <span className="text-muted-foreground text-xl">»</span>
                  <p className="text-2xl font-bold">{job.workDuration}</p>
                </div>
              </div>

              {/* Address */}
              <div>
                <p className="text-xs text-muted-foreground font-medium mb-1">주소</p>
                <div className="flex items-start gap-2">
                  <Badge variant="secondary" className="mt-0.5 shrink-0 rounded-md text-xs font-medium">
                    {job.district}
                  </Badge>
                  <p className="flex-1 text-base font-medium leading-snug">{job.location}</p>
                  <button className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full hover:bg-muted transition-colors">
                    <Copy className="w-4 h-4 text-muted-foreground" />
                  </button>
                </div>
              </div>

              {/* Price */}
              <div>
                <p className="text-xs text-muted-foreground font-medium mb-1">총액</p>
                <p className={cn("text-2xl font-bold", tier.priceColor)}>
                  {job.price.toLocaleString()}만원
                </p>
              </div>
            </div>
          </div>

          <div className="mx-4 mt-4 bg-card rounded-2xl card-shadow divide-y divide-border/50">
            <div className="flex justify-between items-center p-4">
              <span className="text-muted-foreground text-sm">작업 내용</span>
              <span className="font-medium">{job.workContent}</span>
            </div>
            <div className="flex justify-between items-start p-4">
              <span className="text-muted-foreground text-sm">전달사항</span>
              <span className="font-medium text-right max-w-[200px] text-sm">{job.notes || "-"}</span>
            </div>
            <div className="flex justify-between items-center p-4">
              <span className="text-muted-foreground text-sm">수수료</span>
              <span className="font-medium flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-muted flex items-center justify-center text-xs font-bold">
                  C
                </span>
                {(requiredPoints / 10000).toFixed(1)}만
              </span>
            </div>
            <div className="flex justify-between items-center p-4">
              <span className="text-muted-foreground text-sm">점수</span>
              <span className="font-medium text-sm">발주 3점 / 수주 -3점</span>
            </div>
            <div className="flex justify-between items-center p-4">
              <span className="text-muted-foreground text-sm">결제</span>
              <span className="font-medium">{job.paymentType}</span>
            </div>
            {job.assignedTo && (
              <>
                <div className="flex justify-between items-center p-4">
                  <span className="text-muted-foreground text-sm">수주자</span>
                  <span className="font-medium text-primary">{job.assignedTo}</span>
                </div>
              </>
            )}
          </div>

          <div className="mx-4 mt-4 p-4 bg-muted/50 rounded-2xl flex items-center justify-center gap-2">
            <Lock className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">수주자에게만 공개되는 정보가 있습니다.</span>
          </div>

          <div className="mx-4 mt-6 pt-5 border-t-4 border-muted">
            <h3 className="font-bold text-base mb-3">작업 이력</h3>
            <div className="bg-card rounded-2xl card-shadow p-4 text-center">
              <p className="text-muted-foreground text-sm">작업 이력이 없습니다.</p>
            </div>
          </div>
        </div>

        <div className="absolute bottom-20 left-0 right-0 bg-background border-t border-border">
          <div className="p-4">
            {isMyOrder ? (
              // 내 발주인 경우
              job.matchingStatus === "completed" ? (
                // 매칭 완료된 내 발주
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-center gap-3 py-3 bg-green-50 rounded-xl">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                    <span className="font-medium text-green-700">매칭 완료</span>
                  </div>
                  <Button
                    variant="outline"
                    className="w-full h-12 text-base font-semibold rounded-xl bg-transparent text-muted-foreground"
                    onClick={() => setShowCannotEditPopup(true)}
                  >
                    수정하기
                  </Button>
                </div>
              ) : (
                // 매칭 전 내 발주 - 수정/취소 가능
                <div className="flex flex-col gap-2">
                  <div className="flex gap-3">
                    <Button
                      variant="outline"
                      className="flex-1 h-14 text-lg font-bold rounded-xl bg-transparent"
                      onClick={() => {
                        onEditOrder?.(job)
                        onOpenChange(false)
                      }}
                    >
                      수정하기
                    </Button>
                    <Button
                      className="flex-1 h-14 text-lg font-bold rounded-xl"
                      onClick={handleMatchingApprove}
                      disabled={isApproving}
                    >
                      {isApproving ? "승인 중..." : "직접 수주"}
                    </Button>
                  </div>
                  <Button
                    variant="ghost"
                    className="w-full h-10 text-destructive hover:text-destructive hover:bg-destructive/10"
                    onClick={() => setShowCancelConfirmPopup(true)}
                  >
                    발주 취소
                  </Button>
                </div>
              )
            ) : job.matchingStatus === "matched" ? (
              <Button
                className="w-full h-14 text-lg font-bold rounded-xl"
                onClick={handleMatchingApprove}
                disabled={isApproving}
              >
                {isApproving ? "승인 중..." : "매칭 승인"}
              </Button>
            ) : job.matchingStatus === "completed" ? (
              <div className="flex items-center justify-center gap-3 py-3 bg-muted rounded-xl">
                <span className="font-medium text-muted-foreground">매칭 완료</span>
                <span className="text-muted-foreground/50">-</span>
                <span className="font-bold">{job.assignedTo || "미배정"}</span>
              </div>
            ) : (
              <Button
                className="w-full h-14 text-lg font-bold rounded-xl"
                onClick={handleMatchingApprove}
                disabled={isApproving}
              >
                {isApproving ? "승인 중..." : "매칭 승인"}
              </Button>
            )}
          </div>
        </div>
      </div>

      {showConfirmPopup && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" />
          <div className="relative bg-background rounded-2xl w-[90%] max-w-sm overflow-hidden shadow-xl">
            <div className="p-6">
              <h3 className="text-center text-xl font-bold mb-4">매칭 승인</h3>
              <p className="text-center mb-1">
                <span className="text-primary font-bold">{requiredPoints.toLocaleString()}P</span>
                <span className="text-foreground"> 포인트를 지급하고</span>
              </p>
              <p className="text-center mb-2">매칭을 승인하시겠습니까?</p>
              <p className="text-center text-sm text-muted-foreground mb-4">
                (내 보유 포인트: <span className="font-semibold text-foreground">{userCashPoints.toLocaleString()}P</span>)
              </p>
              
              {/* 발주 정보 요약 */}
              <div className="bg-muted/50 rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-semibold text-primary underline">{job.ordererName}</span>
                  <span className="text-xs text-muted-foreground">{job.postedAt}</span>
                </div>
                <p className="text-sm text-foreground">
                  {job.workDate}({job.workDay}) {job.arrivalTime} {job.workDuration}
                </p>
                <p className="text-sm text-muted-foreground">
                  {job.tonnage} {job.equipmentType === "sky" ? job.length : job.workFloors} · {job.workContent}
                </p>
              </div>
            </div>
            
            <div className="flex border-t border-border">
              <button
                className="flex-1 py-4 text-center font-medium text-muted-foreground hover:bg-muted transition-colors"
                onClick={() => setShowConfirmPopup(false)}
              >
                취소
              </button>
              <button
                className="flex-1 py-4 text-center font-medium text-primary hover:bg-primary/5 transition-colors border-l border-border"
                onClick={confirmMatching}
              >
                확인
              </button>
            </div>
          </div>
        </div>
      )}

      {showAlreadyMatchedPopup && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" />
          <div className="relative bg-background rounded-2xl w-[90%] max-w-sm overflow-hidden p-6">
            <p className="text-center text-lg font-medium mb-6">이미 매칭이 완료 되었습니다.</p>
            <Button
              className="w-full h-12 rounded-xl"
              onClick={() => {
                setShowAlreadyMatchedPopup(false)
                onOpenChange(false)
              }}
            >
              확인
            </Button>
          </div>
        </div>
      )}

      {showSuccessPopup && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" />
          <div className="relative bg-background rounded-2xl w-[90%] max-w-sm overflow-hidden p-6">
            <div className="flex items-center justify-center mb-4">
              <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
                <CheckCircle className="w-8 h-8 text-green-600" />
              </div>
            </div>
            <p className="text-center text-lg font-medium mb-2">매칭이 완료되었습니다!</p>
            <p className="text-center text-sm text-muted-foreground mb-4">내작업 페이지에서 작업 내용을 확인하세요.</p>
            <div className="bg-muted/50 rounded-xl p-3 mb-4 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">수수료 차감</span>
                <span className="font-semibold text-destructive">-{requiredPoints.toLocaleString()}원</span>
              </div>
            </div>
            <Button
              className="w-full h-12 rounded-xl"
              onClick={() => {
                setShowSuccessPopup(false)
                onOpenChange(false)
                onMatchingSuccess?.()
              }}
            >
              내작업으로 이동
            </Button>
          </div>
        </div>
      )}

      {/* 발주 취소 확인 팝업 */}
      {showCancelConfirmPopup && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" />
          <div className="relative bg-background rounded-2xl w-[90%] max-w-sm overflow-hidden p-6">
            <div className="flex items-center justify-center mb-4">
              <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center">
                <AlertCircle className="w-8 h-8 text-destructive" />
              </div>
            </div>
            <p className="text-center text-lg font-bold mb-2">발주를 취소하시겠습니까?</p>
            <p className="text-center text-sm text-muted-foreground mb-6">취소된 발주는 복구할 수 없습니다.</p>
            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1 h-12 rounded-xl bg-transparent"
                onClick={() => setShowCancelConfirmPopup(false)}
              >
                아니오
              </Button>
              <Button
                variant="destructive"
                className="flex-1 h-12 rounded-xl"
                onClick={() => {
                  onCancelOrder?.(job.id)
                  setShowCancelConfirmPopup(false)
                  onOpenChange(false)
                }}
              >
                예, 취소합니다
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 수정 불가 팝업 (매칭 완료된 발주) */}
      {showCannotEditPopup && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" />
          <div className="relative bg-background rounded-2xl w-[90%] max-w-sm overflow-hidden p-6">
            <div className="flex items-center justify-center mb-4">
              <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center">
                <Lock className="w-8 h-8 text-muted-foreground" />
              </div>
            </div>
            <p className="text-center text-lg font-bold mb-2">수정할 수 없습니다</p>
            <p className="text-center text-sm text-muted-foreground mb-6">이미 매칭된 발주는 수정할 수 없습니다.</p>
            <Button
              className="w-full h-12 rounded-xl"
              onClick={() => setShowCannotEditPopup(false)}
            >
              확인
            </Button>
          </div>
        </div>
      )}

      {/* 포인트 부족 팝업 */}
      {showCashPopup && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" />
          <div className="relative bg-background rounded-2xl w-[90%] max-w-sm overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-border">
              <h3 className="font-bold text-lg">포인트 부족</h3>
              <button
                onClick={() => setShowCashPopup(false)}
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-muted"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6">
              <div className="flex items-center justify-center mb-6">
                <div className="w-16 h-16 rounded-full bg-amber-100 flex items-center justify-center">
                  <AlertCircle className="w-8 h-8 text-amber-600" />
                </div>
              </div>
              <p className="text-center text-muted-foreground mb-4">매칭 승인을 위한 포인트가 부족합니다.</p>
              <div className="bg-muted/50 rounded-xl p-4 space-y-2 mb-6">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">필요 포인트</span>
                  <span className="font-bold">{requiredPoints.toLocaleString()}P</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">보유 포인트</span>
                  <span className="font-bold text-destructive">{userCashPoints.toLocaleString()}P</span>
                </div>
                <div className="border-t border-border pt-2 flex justify-between text-sm">
                  <span className="text-muted-foreground">부족 포인트</span>
                  <span className="font-bold text-primary">{(requiredPoints - userCashPoints).toLocaleString()}P</span>
                </div>
              </div>
            </div>
            <div className="p-4 border-t border-border flex gap-3">
              <Button
                variant="outline"
                className="flex-1 h-12 rounded-xl bg-transparent"
                onClick={() => setShowCashPopup(false)}
              >
                취소
              </Button>
              <Button
                className="flex-1 h-12 rounded-xl"
                onClick={() => {
                  setShowCashPopup(false)
                  onCashCharge?.()
                }}
              >
                충전하기
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
