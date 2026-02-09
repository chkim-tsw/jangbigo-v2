"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { CheckCircle2, ChevronRight, XCircle } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

export type PriceTier = "premium" | "standard" | "economy"
export type EquipmentType = "sky" | "ladder"
export type DispatchType = "same-day" | "urgent" | "advance"
export type MatchingStatus = "pending" | "matched" | "completed" | "working" | "expired"
export type OrderType = "normal" | "urgent" | "designated"

export interface Job {
  id: string
  orderNumber: string
  ordererName: string
  ordererId?: string // 발주자 ID (알림 전송용)
  equipmentType: EquipmentType
  equipmentSubType?: string
  postedAt: string
  workDate: string
  workDay: string
  relativeDays: string
  arrivalTime: string
  workDuration: string
  tonnage: string
  length?: string
  workFloors?: string
  workContent: string
  location: string
  district: string
  price: number
  priceTier: PriceTier
  paymentType: string
  contactPhone?: string // 현장담당자 연락처
  notes?: string
  equipmentOptions?: string[]
  dispatchType: DispatchType
  distanceFromMe?: number
  distanceFromGarage?: number
  isMyEquipment: boolean
  matchingStatus: MatchingStatus
  assignedTo?: string
  matchingRequests?: Array<{ vehicleType: string; vehicleNumber: string }>
  hasEnoughPoints: boolean
  fee?: number
  feeAmount?: number // 발주 시 설정한 수수료
  groupId?: string
  groupName?: string
  orderType?: OrderType
  isDesignated?: boolean
  designatedTo?: string
  acceptDeadline?: number
  isGroupOrder?: boolean
  // 모임방 발주 확장 필드
  sourceGroupId?: string              // 최초 발주한 모임방 ID
  sourceGroupName?: string            // 최초 발주한 모임방 이름
  sourceGroupFeeTable?: Record<string, string>  // 최초 모임방의 수수료 규칙 스냅샷
  currentGroupId?: string             // 현재 매칭 시도 중인 모임방 ID
  groupFeeAmount?: number             // 모임방 수수료 금액
  // 전체발주 전환 관련
  expandToPublicChecked?: boolean     // 발주 시 "매칭 실패시 전체발주" 체크 여부
  expandedToPublic?: boolean          // 실제 전체발주로 전환되었는지 여부
  publicFallbackFee?: number          // 전체발주 전환 시 예상 수수료
  // 연합모임방 전파 관련
  allianceGroupIds?: string[]         // 전파될 연합 모임방 ID 목록
  alliancePhase?: number              // 현재 연합 전파 단계 (0: 원래 모임방, 1: 연합1순위 ...)
  groupMatchingDeadline?: string      // 모임방 매칭 마감 시간 (ISO string)
}

type CardVariant = "blue" | "orange" | "gray"

interface JobCardProps {
  job: Job
  onViewDetails: (job: Job) => void
  onMatchingApprove?: (job: Job, e: React.MouseEvent) => void
  variant?: CardVariant
  showDistance?: boolean
}

const tierConfig = {
  premium: { label: "신", fullLabel: "신단가" },
  standard: { label: "중", fullLabel: "중단가" },
  economy: { label: "구", fullLabel: "구단가" },
}

function maskPhoneNumber(text: string): string {
  return text.replace(/(\d{3})-?(\d{4})-?(\d{4})/g, "$1-****-$3")
}

function getMatchingStatusText(job: Job): { text: string; type: "success" | "working" | "expired" | "designated_pending" } | null {
  if (job.matchingStatus === "expired") {
    return { text: "수주자 없이 종료", type: "expired" }
  }
  
  // 지정발주 대기중 상태 (매칭 전)
  if ((job.orderType === "designated" || job.isDesignated) && job.matchingStatus === "pending") {
    return { text: `지정발주 대기중 - ${job.designatedTo || ""}`, type: "designated_pending" }
  }

  if (job.matchingStatus === "completed" || job.matchingStatus === "working") {
    const assignee = job.assignedTo || "수주자"

    if (job.matchingStatus === "working") {
      return { text: `작업완료 - ${assignee}`, type: "working" }
    }

    if (job.orderType === "urgent" || job.dispatchType === "urgent") {
      return { text: `긴급 - ${assignee}`, type: "success" }
    }

    if (job.orderType === "designated" || job.isDesignated) {
      return { text: `지정 - ${assignee}`, type: "success" }
    }

    return { text: `매칭완료 - ${assignee}`, type: "success" }
  }

  return null
}

function CountdownTimer({ deadline }: { deadline: number }) {
  const [remaining, setRemaining] = useState(deadline)

  useEffect(() => {
    if (remaining <= 0) return

    const timer = setInterval(() => {
      setRemaining((prev) => Math.max(0, prev - 1))
    }, 1000)

    return () => clearInterval(timer)
  }, [remaining])

  const minutes = Math.floor(remaining / 60)
  const seconds = remaining % 60
  const formattedTime = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
  const isUrgentTime = remaining <= 60

  return (
    <div
      className={cn(
        "px-2 py-1 rounded-lg text-sm font-bold",
        remaining <= 60 ? "bg-red-500 text-white" : "bg-red-100 text-red-600",
        isUrgentTime && "animate-pulse",
      )}
    >
      {formattedTime}
    </div>
  )
}

export function JobCard({
  job,
  onViewDetails,
  onMatchingApprove,
  variant = "blue",
  showDistance = true,
}: JobCardProps) {
  const tier = tierConfig[job.priceTier]
  const isCompleted = job.matchingStatus === "completed" || job.matchingStatus === "working"
  const isExpired = job.matchingStatus === "expired"
  const isUrgent = job.dispatchType === "urgent" || job.orderType === "urgent"
  const isDesignated = job.isDesignated || job.orderType === "designated"
  const displayDistance = job.dispatchType === "advance" ? job.distanceFromGarage : job.distanceFromMe
  const maskedNotes = job.notes ? maskPhoneNumber(job.notes) : undefined

const statusDisplay = getMatchingStatusText(job)
  
  const handleMatchingApprove = (e: React.MouseEvent) => {
    e.stopPropagation()
    onMatchingApprove?.(job, e)
  }

  return (
    <div
      className={cn(
        "bg-card rounded-xl overflow-hidden transition-all card-shadow",
        "border border-border/60",
        (isCompleted || isExpired) && "opacity-60",
      )}
    >
      {/* Header */}
      <button className="w-full text-left" onClick={() => onViewDetails(job)}>
        <div className="px-4 pt-4 pb-3">
          {/* Top row - 발주대상 & 시간 */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              {job.isGroupOrder && job.groupName ? (
                <>
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                    <span className="text-xs font-bold text-primary">{job.groupName.slice(0, 2)}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-primary font-semibold text-sm">{job.groupName}</span>
                    <span className="text-xs text-muted-foreground">{job.ordererName}</span>
                  </div>
                </>
              ) : (
                <>
                  <span className="text-primary font-semibold text-sm">{job.ordererName}</span>
                  <ChevronRight className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    {job.equipmentType === "sky" ? "스카이" : "사다리"}
                    {job.equipmentSubType && `(${job.equipmentSubType})`}
                  </span>
                </>
              )}
              {isDesignated && (
                <Badge variant="outline" className="text-xs px-1.5 py-0 border-amber-500 text-amber-600">
                  지정
                </Badge>
              )}
            </div>
            {job.isGroupOrder && job.acceptDeadline && job.acceptDeadline > 0 && job.matchingStatus === "pending" ? (
              <CountdownTimer deadline={job.acceptDeadline} />
            ) : (
              <span className="text-xs text-muted-foreground">{job.postedAt}</span>
            )}
          </div>

          {/* Work schedule - 작업일정 */}
          {job.isGroupOrder && (
            <div className="flex items-center gap-2 mb-2">
              <span className="text-sm text-muted-foreground">
                {job.equipmentType === "sky" ? "스카이" : "사다리"}
                {job.equipmentSubType && `(${job.equipmentSubType})`}
              </span>
            </div>
          )}

          <div className="mb-3">
            <div className="flex items-baseline gap-2">
              {isUrgent ? (
                <Badge variant="destructive" className="rounded-md text-xs px-2 py-0.5 font-medium">
                  긴급
                </Badge>
              ) : (
                <span className="text-sm text-muted-foreground">{job.relativeDays}</span>
              )}
              <span className={cn("text-lg font-bold", isUrgent && "text-destructive")}>
                {job.workDate}({job.workDay}) {job.arrivalTime}
              </span>
              <span className="text-sm text-muted-foreground">{job.workDuration}</span>
            </div>
          </div>

          {/* Equipment info - 장비정보 */}
          <div className="flex items-center gap-3 mb-3">
            <span className="text-2xl font-bold">{job.tonnage}</span>
            {job.equipmentType === "sky" && job.length && (
              <span className="text-xl font-semibold text-foreground/80">{job.length}</span>
            )}
            {job.equipmentType === "ladder" && job.workFloors && (
              <span className="text-xl font-semibold text-foreground/80">{job.workFloors}</span>
            )}
            <span className="text-lg font-medium text-foreground/80">{job.workContent}</span>
          </div>

          {/* Location & Price */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              {showDistance && displayDistance && (
                <span className="text-primary font-medium">
                  ({job.dispatchType === "advance" ? "차고지" : "현장"} 약{displayDistance}km)
                </span>
              )}
              <span className="truncate max-w-[160px]">{job.location}</span>
            </div>
            <div className="text-right">
              <span className="text-lg font-bold text-primary">{job.price.toLocaleString()}만원</span>
            </div>
          </div>

          {/* Notes - 전달사항 */}
          {((job.equipmentOptions && job.equipmentOptions.length > 0) || maskedNotes) && (
            <div className="mt-3 p-3 bg-muted/50 rounded-lg">
              <p className="text-sm text-muted-foreground leading-relaxed">
                {job.equipmentOptions && job.equipmentOptions.length > 0 && (
                  <span className="text-primary font-medium">[{job.equipmentOptions.join("/")}] </span>
                )}
                {maskedNotes}
              </p>
            </div>
          )}
        </div>
      </button>

      <div className="border-t border-border/60">
        {isExpired ? (
          <div className="flex items-center justify-center gap-2 py-4 px-4 bg-muted/30">
            <XCircle className="w-5 h-5 text-muted-foreground" />
            <span className="text-sm font-medium text-muted-foreground">수주자 없이 종료</span>
          </div>
        ) : statusDisplay ? (
<div
  className={cn(
  "flex items-center justify-center gap-2 py-4 px-4",
  statusDisplay.type === "expired" && "bg-muted/30",
  statusDisplay.type === "working" && "bg-green-50",
  statusDisplay.type === "success" && "bg-primary/5",
  statusDisplay.type === "designated_pending" && "bg-yellow-50",
  )}
  >
  <CheckCircle2
  className={cn(
  "w-5 h-5",
  statusDisplay.type === "expired" && "text-muted-foreground",
  statusDisplay.type === "working" && "text-green-600",
  statusDisplay.type === "success" && "text-primary",
  statusDisplay.type === "designated_pending" && "text-yellow-600",
  )}
  />
  <span
  className={cn(
  "text-sm font-medium",
  statusDisplay.type === "expired" && "text-muted-foreground",
  statusDisplay.type === "working" && "text-green-600",
  statusDisplay.type === "success" && "text-primary",
  statusDisplay.type === "designated_pending" && "text-yellow-600",
  )}
  >
  {statusDisplay.text}
  </span>
  </div>
        ) : job.matchingStatus === "pending" ? (
          <button
            onClick={handleMatchingApprove}
            className={cn(
              "w-full py-4 px-4 text-center font-bold text-base",
              "bg-primary text-primary-foreground",
              "hover:bg-primary/90 active:bg-primary/80 transition-colors",
            )}
          >
            매칭 승인
          </button>
        ) : (
          <div className="py-3 px-4">
            <div className="text-center text-sm font-medium text-foreground mb-2">매칭 요청</div>
            {job.matchingRequests?.map((req, idx) => (
              <div key={idx} className="flex items-center justify-center text-sm text-muted-foreground">
                {req.vehicleType}/{req.vehicleNumber}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
