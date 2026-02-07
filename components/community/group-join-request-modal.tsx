"use client"

import React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Card } from "@/components/ui/card"
import { X, AlertTriangle, Truck } from "lucide-react"
import { useGroupStore, type Group } from "@/lib/group-store"
import { useAuthStore } from "@/lib/auth-store"
import { useVehicleStore, type Vehicle } from "@/lib/vehicle-store"

interface GroupJoinRequestModalProps {
  group: Group
  onClose: () => void
}

// 모임방 equipment 조건과 내 차량 매칭 확인
function checkEquipmentMatch(groupEquipment: string, vehicle: Vehicle): boolean {
  const vType = vehicle.equipmentType === "고소작업차" ? "sky" : "ladder"
  if (groupEquipment === "both") return true
  return groupEquipment === vType
}

function getEquipmentLabel(v: Vehicle): string {
  return v.equipmentType === "고소작업차" ? "스카이" : "사다리"
}

export function GroupJoinRequestModal({ group, onClose }: GroupJoinRequestModalProps) {
  const submitJoinRequest = useGroupStore((s) => s.submitJoinRequest)
  const user = useAuthStore((s) => s.user)
  const getVehiclesByOwner = useVehicleStore((s) => s.getVehiclesByOwner)

  const myVehicles = user ? getVehiclesByOwner(user.id) : []
  // 이 모임방의 장비 조건에 맞는 차량만 필터
  const matchingVehicles = myVehicles.filter((v) => checkEquipmentMatch(group.equipment, v))
  const hasNoVehicles = myVehicles.length === 0
  const hasNoMatch = myVehicles.length > 0 && matchingVehicles.length === 0

  // 선택된 차량 (매칭되는 차량이 있으면 첫 번째 자동 선택)
  const [selectedVehicleId, setSelectedVehicleId] = React.useState<string>(
    matchingVehicles.length > 0 ? matchingVehicles[0].id : ""
  )
  const selectedVehicle = myVehicles.find((v) => v.id === selectedVehicleId)

  // 차량이 없거나 매칭 안 되는 경우 수동 입력
  const [manualEquipment, setManualEquipment] = React.useState("")
  const [manualTonnage, setManualTonnage] = React.useState("")
  const [message, setMessage] = React.useState("")

  const isManualMode = hasNoVehicles || hasNoMatch || !selectedVehicle

  const canSubmit = isManualMode
    ? manualEquipment && manualTonnage
    : !!selectedVehicle

  const handleSubmit = () => {
    if (!user) return

    const equipment = isManualMode
      ? manualEquipment
      : getEquipmentLabel(selectedVehicle!)
    const tonnage = isManualMode
      ? manualTonnage
      : selectedVehicle!.tonnage

    if (!equipment || !tonnage) return

    submitJoinRequest({
      groupId: group.id,
      applicantId: user.id,
      applicantName: user.name,
      applicantPhone: user.phone || "",
      equipment,
      tonnage,
      message,
    })
    alert("가입 신청이 완료되었습니다.\n방장의 승인을 기다려주세요.")
    onClose()
  }

  const groupEquipmentLabel =
    group.equipment === "sky" ? "스카이" : group.equipment === "ladder" ? "사다리" : "스카이 & 사다리"

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-sm p-6 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-lg">가입 신청</h3>
          <button onClick={onClose}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-muted-foreground mb-2">
          <strong>{group.name}</strong>에 가입을 신청합니다.
        </p>
        <p className="text-xs text-muted-foreground mb-4">
          운영장비: <span className="font-medium text-foreground">{groupEquipmentLabel}</span>
        </p>

        {group.joinCondition && (
          <div className="bg-muted p-3 rounded-lg mb-4 text-sm">
            <span className="font-medium">가입 조건:</span> {group.joinCondition}
          </div>
        )}

        {/* 등록 차량 기반 자동 매칭 */}
        {!isManualMode && matchingVehicles.length > 0 && (
          <div className="space-y-3 mb-4">
            <label className="text-sm font-medium block">
              가입할 차량 선택 <span className="text-destructive">*</span>
            </label>
            {matchingVehicles.map((v) => (
              <button
                key={v.id}
                onClick={() => setSelectedVehicleId(v.id)}
                className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-colors ${
                  selectedVehicleId === v.id
                    ? "border-primary bg-primary/5"
                    : "border-border bg-card"
                }`}
              >
                <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center shrink-0">
                  <Truck className="w-5 h-5 text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm">{v.plateNumber}</p>
                  <p className="text-xs text-muted-foreground">
                    {getEquipmentLabel(v)} {v.tonnage}
                    {v.maxBoomLength ? ` / ${v.maxBoomLength}` : ""}
                    {v.maxFloor ? ` / ${v.maxFloor}` : ""}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* 차량 없음 또는 매칭 불가 경고 */}
        {hasNoVehicles && (
          <div className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-950/30 rounded-lg mb-4 text-sm">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-amber-700 dark:text-amber-400">등록된 차량이 없습니다</p>
              <p className="text-amber-600 dark:text-amber-500 text-xs mt-1">
                더보기 &gt; 차량관리에서 차량을 등록하면 자동으로 연동됩니다.
                아래에서 수동으로 입력해도 신청 가능합니다.
              </p>
            </div>
          </div>
        )}

        {hasNoMatch && (
          <div className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-950/30 rounded-lg mb-4 text-sm">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-amber-700 dark:text-amber-400">조건에 맞는 차량이 없습니다</p>
              <p className="text-amber-600 dark:text-amber-500 text-xs mt-1">
                이 모임방은 <strong>{groupEquipmentLabel}</strong> 장비가 필요합니다.
                아래에서 수동으로 입력하여 신청할 수 있습니다.
              </p>
            </div>
          </div>
        )}

        {/* 수동 입력 모드 */}
        {isManualMode && (
          <div className="space-y-4 mb-4">
            <div>
              <label className="text-sm font-medium mb-1 block">
                보유 장비 <span className="text-destructive">*</span>
              </label>
              <div className="flex gap-2">
                {["스카이", "사다리", "스카이&사다리"].map((eq) => (
                  <button
                    key={eq}
                    onClick={() => setManualEquipment(eq)}
                    className={`flex-1 py-2 rounded-lg border text-sm transition-colors ${
                      manualEquipment === eq
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-foreground"
                    }`}
                  >
                    {eq}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm font-medium mb-1 block">
                톤수 <span className="text-destructive">*</span>
              </label>
              <Input
                placeholder="예: 1톤, 2.5톤, 5톤이상"
                value={manualTonnage}
                onChange={(e) => setManualTonnage(e.target.value)}
              />
            </div>
          </div>
        )}

        <div className="mb-4">
          <label className="text-sm font-medium mb-1 block">가입 인사 (선택)</label>
          <Textarea
            placeholder="방장에게 전할 메시지를 입력하세요"
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </div>

        <div className="flex gap-3">
          <Button variant="outline" className="flex-1 bg-transparent" onClick={onClose}>
            취소
          </Button>
          <Button className="flex-1" onClick={handleSubmit} disabled={!canSubmit}>
            신청하기
          </Button>
        </div>
      </Card>
    </div>
  )
}
