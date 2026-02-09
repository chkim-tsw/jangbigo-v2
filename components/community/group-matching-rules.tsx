"use client"

import React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { ChevronLeft, ChevronRight, Settings } from "lucide-react"
import { useGroupMatchingRules, useGroupActions } from "@/hooks/use-groups"

interface Group { id: string; name: string }

const SKY_WORK_TIMES = ["1시간(기본)", "4시간(반나절)", "8시간(하루)", "월대"]
const SKY_PRICE_TYPES = ["신단가", "중단가", "구단가"]
const LADDER_WORK_TIMES = ["기본~하루", "월대"]
const LADDER_PRICE_TYPES = ["현장", "사다리"]

interface GroupMatchingRulesProps {
  group: Group
  onBack: () => void
}

type SubView = "main" | "admin" | "orderScore" | "acceptDeduction" | "feeTable"

export function GroupMatchingRules({ group, onBack }: GroupMatchingRulesProps) {
  const { matchingRules: rule, mutate } = useGroupMatchingRules(group.id)
  const { updateMatchingRules } = useGroupActions()

  const [subView, setSubView] = React.useState<SubView>("main")
  const [scoreTableTab, setScoreTableTab] = React.useState<"sky" | "ladder">("sky")

  // 점수 테이블 state
  const [orderScoreTable, setOrderScoreTable] = React.useState<Record<string, Record<string, Record<string, number>>>>(
    (rule as unknown as Record<string, unknown>)?.orderScoreTable as Record<string, Record<string, Record<string, number>>> || {}
  )
  const [acceptDeductionTable, setAcceptDeductionTable] = React.useState<Record<string, Record<string, Record<string, number>>>>(
    (rule as unknown as Record<string, unknown>)?.acceptDeductionTable as Record<string, Record<string, Record<string, number>>> || {}
  )
  const [feeTable, setFeeTable] = React.useState<Record<string, string>>(
    (rule as unknown as Record<string, unknown>)?.feeTable as Record<string, string> || {}
  )

  const getFeeValue = (key: string) => feeTable[key] || ""
  const setFeeValue = (key: string, value: string) => {
    setFeeTable((prev) => ({ ...prev, [key]: value }))
  }

  const getScoreValue = (table: Record<string, Record<string, Record<string, number>>>, equipment: string, time: string, priceType: string) => {
    return table[equipment]?.[time]?.[priceType] ?? ""
  }
  const setScoreValue = (
    table: Record<string, Record<string, Record<string, number>>>,
    setTable: React.Dispatch<React.SetStateAction<Record<string, Record<string, Record<string, number>>>>>,
    equipment: string, time: string, priceType: string, value: string
  ) => {
    const numVal = Number(value) || 0
    setTable({
      ...table,
      [equipment]: {
        ...(table[equipment] || {}),
        [time]: {
          ...(table[equipment]?.[time] || {}),
          [priceType]: numVal,
        },
      },
    })
  }

  const matchingMethod = (rule as unknown as Record<string, unknown>)?.matchingMethod as string || "score"
  const matchingPeriod = (rule as unknown as Record<string, unknown>)?.matchingPeriod as string || "1month"
  const priorityRecoveryDays = (rule as unknown as Record<string, unknown>)?.priorityRecoveryDays as number || 3
  const thisMonthPriority = (rule as unknown as Record<string, unknown>)?.thisMonthPriority as string || "5일"
  const matchingTimeNormal = (rule as unknown as Record<string, unknown>)?.matchingTimeNormal as number || 3
  const matchingTimeUrgent = (rule as unknown as Record<string, unknown>)?.matchingTimeUrgent as number || 1
  const designatedDispatch = (rule as unknown as Record<string, unknown>)?.designatedDispatch as boolean ?? true
  const middlePriceAllowed = (rule as unknown as Record<string, unknown>)?.middlePriceAllowed as boolean ?? true
  const oldPriceAllowed = (rule as unknown as Record<string, unknown>)?.oldPriceAllowed as boolean ?? false
  const multiVehicleLimit = (rule as unknown as Record<string, unknown>)?.multiVehicleLimit as number || 3
  const multiVehicleScoring = (rule as unknown as Record<string, unknown>)?.multiVehicleScoring as string || "shared"
  const useCashPoint = (rule as unknown as Record<string, unknown>)?.useCashPoint as boolean ?? true
  const eventAlert = (rule as unknown as Record<string, unknown>)?.eventAlert as boolean ?? true
  const extensionFee = (rule as unknown as Record<string, unknown>)?.extensionFee as boolean ?? true
  const lastMonthPriority = (rule as unknown as Record<string, unknown>)?.lastMonthPriority as string

  const [adminRules, setAdminRules] = React.useState({
    managers: ["김철수", "김영희"],
    useLocation: true,
    useAttendance: true,
    attendanceTime: "08:00",
    joinFee: "100000",
    useMonthlyFee: true,
    monthlyFee: "50000",
    monthlyFeeBank: "국민은행",
    monthlyFeeAccount: "0000-0000-0000",
    monthlyFeeHolder: "홍길동",
    matchingMethod: matchingMethod,
    matchingPeriod: matchingPeriod,
    priorityRecoveryDays: String(priorityRecoveryDays),
    thisMonthPriority: true,
    thisMonthPriorityDays: thisMonthPriority,
    matchingTimeNormal: String(matchingTimeNormal),
    matchingTimeUrgent: String(matchingTimeUrgent),
    allowDesignatedDispatch: designatedDispatch,
    allowMiddlePrice: middlePriceAllowed,
    allowOldPrice: oldPriceAllowed,
    multiVehicleLimit: String(multiVehicleLimit),
    multiVehicleScoring: multiVehicleScoring,
    useCashPoint: useCashPoint,
    useEventAlert: eventAlert,
    useExtensionFee: extensionFee,
  })

  // Score table sub-views
  if (subView === "orderScore" || subView === "acceptDeduction") {
    const title = subView === "orderScore" ? "발주 획득 점수 설정" : "수주 차감 점수 설정"
    const currentTable = subView === "orderScore" ? orderScoreTable : acceptDeductionTable
    const setCurrentTable = subView === "orderScore" ? setOrderScoreTable : setAcceptDeductionTable
    return (
      <div className="flex flex-col h-full bg-background">
        <header className="flex items-center justify-between px-4 py-3 bg-card border-b border-border">
          <div className="flex items-center gap-3">
            <button onClick={() => setSubView("admin")} className="text-xl">
              <ChevronLeft className="w-6 h-6" />
            </button>
            <h1 className="font-semibold text-lg">{title}</h1>
          </div>
          <Button size="sm" onClick={async () => {
            const tableData = subView === "orderScore" ? { orderScoreTable } : { acceptDeductionTable }
            await updateMatchingRules(group.id, tableData)
            mutate()
            alert("저장되었습니다.")
          }}>
            저장
          </Button>
        </header>
        <div className="flex border-b border-border bg-card">
          {(["sky", "ladder"] as const).map((eq) => (
            <button
              key={eq}
              onClick={() => setScoreTableTab(eq)}
              className={`flex-1 py-3 text-center font-medium border-b-2 ${
                scoreTableTab === eq ? "border-primary text-primary" : "border-transparent text-muted-foreground"
              }`}
            >
              {eq === "sky" ? "스카이" : "사다리"}
            </button>
          ))}
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          {scoreTableTab === "sky" ? (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-amber-100">
                    <th className="border border-amber-200 p-2 text-sm font-medium">작업시간</th>
                    {SKY_PRICE_TYPES.map((t) => (
                      <th key={t} className="border border-amber-200 p-2 text-sm font-medium">{t}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {SKY_WORK_TIMES.map((time) => (
                    <tr key={time}>
                      <td className="border border-amber-200 p-2 text-sm font-medium bg-amber-50">{time}</td>
                      {SKY_PRICE_TYPES.map((t) => (
                        <td key={t} className="border border-amber-200 p-1">
                          <Input
                            type="number"
                            className="h-8 text-center text-sm"
                            placeholder="점수"
                            value={getScoreValue(currentTable, "sky", time, t) || ""}
                            onChange={(e) => setScoreValue(currentTable, setCurrentTable, "sky", time, t, e.target.value)}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-amber-100">
                    <th className="border border-amber-200 p-2 text-sm font-medium">작업시간</th>
                    <th className="border border-amber-200 p-2 text-sm font-medium">현장</th>
                    <th className="border border-amber-200 p-2 text-sm font-medium">이삿짐</th>
                  </tr>
                </thead>
                <tbody>
                  {LADDER_WORK_TIMES.map((time) => (
                    <tr key={time}>
                      <td className="border border-amber-200 p-2 text-sm font-medium bg-amber-50">{time}</td>
                      {(["현장", "이삿짐"] as const).map((t) => (
                        <td key={t} className="border border-amber-200 p-1">
                          <Input
                            type="number"
                            className="h-8 text-center text-sm"
                            placeholder="점수"
                            value={getScoreValue(currentTable, "ladder", time, t) || ""}
                            onChange={(e) => setScoreValue(currentTable, setCurrentTable, "ladder", time, t, e.target.value)}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    )
  }

  // Fee table sub-view
  if (subView === "feeTable") {
    return (
      <div className="flex flex-col h-full bg-background">
        <header className="flex items-center justify-between px-4 py-3 bg-card border-b border-border">
          <div className="flex items-center gap-3">
            <button onClick={() => setSubView("admin")} className="text-xl">
              <ChevronLeft className="w-6 h-6" />
            </button>
            <h1 className="font-semibold text-lg">수주 수수료 설정</h1>
          </div>
          <Button size="sm" onClick={async () => {
            await updateMatchingRules(group.id, { feeTable })
            mutate()
            alert("저장되었습니다.")
          }}>
            저장
          </Button>
        </header>
        <div className="flex border-b border-border bg-card">
          {(["sky", "ladder"] as const).map((eq) => (
            <button
              key={eq}
              onClick={() => setScoreTableTab(eq)}
              className={`flex-1 py-3 text-center font-medium border-b-2 ${
                scoreTableTab === eq ? "border-primary text-primary" : "border-transparent text-muted-foreground"
              }`}
            >
              {eq === "sky" ? "스카이" : "사다리"}
            </button>
          ))}
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          {scoreTableTab === "sky" ? (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-amber-100">
                    <th rowSpan={2} className="border border-amber-200 p-2 font-medium">작업시간</th>
                    {SKY_PRICE_TYPES.map((t) => (
                      <th key={t} colSpan={2} className="border border-amber-200 p-2 font-medium">{t}</th>
                    ))}
                  </tr>
                  <tr className="bg-amber-100">
                    {SKY_PRICE_TYPES.map((t) => (
                      <React.Fragment key={t}>
                        <th className="border border-amber-200 p-1 font-medium">%</th>
                        <th className="border border-amber-200 p-1 font-medium">금액(원)</th>
                      </React.Fragment>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {SKY_WORK_TIMES.map((time) => (
                    <tr key={time}>
                      <td className="border border-amber-200 p-2 font-medium bg-amber-50 whitespace-nowrap">{time}</td>
                      {SKY_PRICE_TYPES.map((t) => (
                        <React.Fragment key={t}>
                          <td className="border border-amber-200 p-0.5">
                            <Input
                              type="number"
                              className="h-7 text-center text-xs w-14"
                              placeholder="%"
                              value={getFeeValue(`sky_${time}_${t}_pct`)}
                              onChange={(e) => setFeeValue(`sky_${time}_${t}_pct`, e.target.value)}
                            />
                          </td>
                          <td className="border border-amber-200 p-0.5">
                            <Input
                              type="number"
                              className="h-7 text-center text-xs w-16"
                              placeholder="금액"
                              value={getFeeValue(`sky_${time}_${t}_amt`)}
                              onChange={(e) => setFeeValue(`sky_${time}_${t}_amt`, e.target.value)}
                            />
                          </td>
                        </React.Fragment>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-amber-100">
                    <th rowSpan={2} className="border border-amber-200 p-2 font-medium">작업시간</th>
                    {LADDER_PRICE_TYPES.map((t) => (
                      <th key={t} colSpan={2} className="border border-amber-200 p-2 font-medium">{t}</th>
                    ))}
                  </tr>
                  <tr className="bg-amber-100">
                    {LADDER_PRICE_TYPES.map((t) => (
                      <React.Fragment key={t}>
                        <th className="border border-amber-200 p-1 font-medium">%</th>
                        <th className="border border-amber-200 p-1 font-medium">금액(원)</th>
                      </React.Fragment>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {LADDER_WORK_TIMES.map((time) => (
                    <tr key={time}>
                      <td className="border border-amber-200 p-2 font-medium bg-amber-50 whitespace-nowrap">{time}</td>
                      {LADDER_PRICE_TYPES.map((t) => (
                        <React.Fragment key={t}>
                          <td className="border border-amber-200 p-0.5">
                            <Input
                              type="number"
                              className="h-7 text-center text-xs w-14"
                              placeholder="%"
                              value={getFeeValue(`ladder_${time}_${t}_pct`)}
                              onChange={(e) => setFeeValue(`ladder_${time}_${t}_pct`, e.target.value)}
                            />
                          </td>
                          <td className="border border-amber-200 p-0.5">
                            <Input
                              type="number"
                              className="h-7 text-center text-xs w-16"
                              placeholder="금액"
                              value={getFeeValue(`ladder_${time}_${t}_amt`)}
                              onChange={(e) => setFeeValue(`ladder_${time}_${t}_amt`, e.target.value)}
                            />
                          </td>
                        </React.Fragment>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    )
  }

  // Admin settings sub-view
  if (subView === "admin") {
    return (
      <div className="flex flex-col h-full bg-background">
        <header className="flex items-center gap-3 px-4 py-3 bg-card border-b border-border">
          <button onClick={() => setSubView("main")} className="text-xl">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="font-semibold text-lg">관리자 설정</h1>
        </header>
        <div className="flex-1 overflow-y-auto p-4 pb-24 space-y-6">
          {/* 점수 도표 */}
          <div className="space-y-3">
            <h3 className="font-semibold text-base">점수 도표</h3>
            {([
              { label: "발주 획득 점수 설정", view: "orderScore" as SubView },
              { label: "수주 차감 점수 설정", view: "acceptDeduction" as SubView },
              { label: "수주 수수료 설정", view: "feeTable" as SubView },
            ]).map((item) => (
              <button
                key={item.label}
                onClick={() => setSubView(item.view)}
                className="w-full flex items-center justify-between p-4 bg-card border border-border rounded-lg"
              >
                <span className="font-medium">{item.label}</span>
                <ChevronRight className="w-5 h-5 text-muted-foreground" />
              </button>
            ))}
          </div>

          {/* 매칭 설정 */}
          <div className="space-y-4">
            <h3 className="font-semibold text-base">매칭 설정</h3>

            <div className="flex items-center justify-between py-3 border-b border-border">
              <span>매칭방식</span>
              <div className="flex gap-2">
                {(["score", "random", "designated"] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setAdminRules({ ...adminRules, matchingMethod: m })}
                    className={`px-3 py-1 rounded text-sm ${
                      adminRules.matchingMethod === m ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {m === "score" ? "발주점수" : m === "random" ? "랜덤" : "지명배차"}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between py-3 border-b border-border">
              <span>매칭기간</span>
              <div className="flex gap-2">
                {(["1month", "3month"] as const).map((p) => (
                  <button
                    key={p}
                    onClick={() => setAdminRules({ ...adminRules, matchingPeriod: p })}
                    className={`px-3 py-1 rounded text-sm ${
                      adminRules.matchingPeriod === p ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {p === "1month" ? "1개월" : "3개월"}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between py-3 border-b border-border">
              <span>매칭시간(일반)</span>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  className="w-16 h-8 text-center text-sm"
                  value={adminRules.matchingTimeNormal}
                  onChange={(e) => setAdminRules({ ...adminRules, matchingTimeNormal: e.target.value })}
                />
                <span className="text-sm text-muted-foreground">분</span>
              </div>
            </div>

            <div className="flex items-center justify-between py-3 border-b border-border">
              <span>매칭시간(긴급)</span>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  className="w-16 h-8 text-center text-sm"
                  value={adminRules.matchingTimeUrgent}
                  onChange={(e) => setAdminRules({ ...adminRules, matchingTimeUrgent: e.target.value })}
                />
                <span className="text-sm text-muted-foreground">분</span>
              </div>
            </div>

            {([
              { label: "지명배차 허용", key: "allowDesignatedDispatch" },
              { label: "중단가 허용", key: "allowMiddlePrice" },
              { label: "구단가 허용", key: "allowOldPrice" },
              { label: "캐시포인트 사용", key: "useCashPoint" },
              { label: "이벤트알림 사용", key: "useEventAlert" },
              { label: "연장비 사용", key: "useExtensionFee" },
            ] as const).map((item) => (
              <div key={item.key} className="flex items-center justify-between py-3 border-b border-border">
                <span>{item.label}</span>
                <Switch
                  checked={adminRules[item.key] as boolean}
                  onCheckedChange={(checked) => setAdminRules({ ...adminRules, [item.key]: checked })}
                />
              </div>
            ))}
          </div>
        </div>
        <div className="shrink-0 p-4 border-t border-border bg-card">
          <Button
            className="w-full h-12 text-base font-semibold"
            onClick={async () => {
              await updateMatchingRules(group.id, {
                matchingMethod: adminRules.matchingMethod,
                matchingPeriod: adminRules.matchingPeriod,
                priorityRecoveryDays: Number(adminRules.priorityRecoveryDays) || 3,
                matchingTimeNormal: Number(adminRules.matchingTimeNormal) || 3,
                matchingTimeUrgent: Number(adminRules.matchingTimeUrgent) || 1,
                designatedDispatch: adminRules.allowDesignatedDispatch,
                middlePriceAllowed: adminRules.allowMiddlePrice,
                oldPriceAllowed: adminRules.allowOldPrice,
                useCashPoint: adminRules.useCashPoint,
                eventAlert: adminRules.useEventAlert,
                extensionFee: adminRules.useExtensionFee,
              })
              mutate()
              alert("관리자 설정이 저장되었습니다.")
              setSubView("main")
            }}
          >
            저장하기
          </Button>
        </div>
      </div>
    )
  }

  // Main matching rules view
  return (
    <div className="flex flex-col h-full bg-background">
      <header className="flex items-center justify-between px-4 py-3 bg-card border-b border-border">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="text-xl">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="font-semibold text-lg">매칭 규칙</h1>
        </div>
        <Button variant="outline" size="sm" className="bg-transparent" onClick={() => setSubView("admin")}>
          <Settings className="w-4 h-4 mr-1" />
          관리자 설정
        </Button>
      </header>

      <div className="flex-1 overflow-y-auto p-4 pb-24 space-y-4">
        {rule ? (
          <div className="space-y-3">
            {([
              { label: "매칭방식", value: matchingMethod === "score" ? "발주점수" : matchingMethod === "random" ? "랜덤" : "지명배차" },
              { label: "매칭기간", value: matchingPeriod === "1month" ? "1개월" : "3개월" },
              { label: "우선복구 일수", value: `${priorityRecoveryDays}일` },
              { label: "전월우선", value: lastMonthPriority },
              { label: "금월우선", value: thisMonthPriority },
              { label: "매칭시간(일반)", value: `${matchingTimeNormal}분` },
              { label: "매칭시간(긴급)", value: `${matchingTimeUrgent}분` },
              { label: "지명배차", value: designatedDispatch ? "허용" : "비허용" },
              { label: "중단가", value: middlePriceAllowed ? "허용" : "비허용" },
              { label: "구단가", value: oldPriceAllowed ? "허용" : "비허용" },
              { label: "복수차량 제한", value: `${multiVehicleLimit}대` },
              { label: "복수차량 점수", value: multiVehicleScoring === "shared" ? "공통적립" : "개별적립" },
              { label: "캐시포인트", value: useCashPoint ? "사용" : "미사용" },
              { label: "이벤트알림", value: eventAlert ? "사용" : "미사용" },
              { label: "연장비", value: extensionFee ? "사용" : "미사용" },
            ]).map((item) => (
              <div key={item.label} className="flex justify-between py-3 border-b border-border">
                <span className="text-muted-foreground">{item.label}</span>
                <span className="font-medium">{item.value}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center text-muted-foreground p-8">매칭 규칙이 설정되지 않았습니다.</div>
        )}
      </div>
    </div>
  )
}
