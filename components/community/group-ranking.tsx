"use client"

import React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { useGroupMembers, useGroupActions } from "@/hooks/use-groups"
interface Group { id: string; name: string; equipment: string | null; rankingCriteria?: string | null }
interface MemberScoreRecord {
  id: string
  memberId: string
  type: string
  points: number
  description: string
  createdAt: string
  joinScore: number
  orderScore: number
  receiveScore: number
  adjustmentScore: number
  orderCount: number
  receiveCount: number
  vehicleId: string
  vehicleEquipmentType: string
  vehicleTonnage: string
  vehicleNumber: string
  nickname: string
  name?: string
  joinedAt: string
}

interface GroupRankingProps {
  group: Group
  onBack: () => void
}

function formatMonth(dateStr: string) {
  const [y, m] = dateStr.split("-")
  return `${y}년 ${parseInt(m)}월`
}

function getPrevMonth(dateStr: string) {
  const [y, m] = dateStr.split("-").map(Number)
  const d = new Date(y, m - 2, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
}

function getNextMonth(dateStr: string) {
  const [y, m] = dateStr.split("-").map(Number)
  const d = new Date(y, m, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
}

function getCurrentMonth() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
}

// 총점 계산: 가입 + 발주 - 수주 + 조정 (활동 제외, 수주는 마이너스)
function calcTotal(r: MemberScoreRecord) {
  return r.joinScore + r.orderScore - r.receiveScore + r.adjustmentScore
}

// Placeholder functions replacing useMemberStore
function getScoreRecordsByMonth(_scope: string, _month: string): MemberScoreRecord[] {
  return []
}
function getAvailableMonths(_scope: string): string[] {
  return []
}

export function GroupRanking({ group, onBack }: GroupRankingProps) {
  const { members } = useGroupMembers(group.id)

  const [selectedMonth, setSelectedMonth] = React.useState(getCurrentMonth())
  const [rankingTab, setRankingTab] = React.useState<"rank" | "expected" | "adjustment">("rank")
  const [equipmentFilter, setEquipmentFilter] = React.useState<"sky" | "ladder">("sky")
  const [showCriteriaPopup, setShowCriteriaPopup] = React.useState(false)

  // Score adjustment state
  const [adjSearchQuery, setAdjSearchQuery] = React.useState("")
  const [selectedMemberId, setSelectedMemberId] = React.useState("")
  const [selectedMemberName, setSelectedMemberName] = React.useState("")

  // Score adjustments - managed locally since the hook API doesn't have this
  const [scoreAdjustments, setScoreAdjustments] = React.useState<Array<{
    id: string
    groupId: string
    targetMemberId: string
    targetNickname: string
    adjustment: number
    reason: string
    adminId: string
    adminName: string
    createdAt: string
  }>>([])

  const addScoreAdjustment = (data: Omit<typeof scoreAdjustments[0], "id" | "createdAt">) => {
    setScoreAdjustments((prev) => [
      ...prev,
      { ...data, id: `adj-${Date.now()}`, createdAt: new Date().toISOString() },
    ])
  }

  // 해당 모임방 scope의 월별 점수 데이터 (해당 group.id로만 조회, 다른 모임 데이터 혼용 안 함)
  const groupScope = group.id
  const monthRecords = getScoreRecordsByMonth(groupScope, selectedMonth)

  // 사용 가능한 월 목록 (해당 모임방 scope만)
  const availableMonths = getAvailableMonths(groupScope)

  // 전체 scope 점수도 함께 가져오기 (전체 발주/수주 표시용)
  const globalRecords = getScoreRecordsByMonth("global", selectedMonth)

  // 해당 모임방의 점수 조정 내역
  const groupAdjustments = scoreAdjustments.filter((a) => a.groupId === group.id)

  // 랭킹 계산: 차량(vehicleId) 기준 순위, 장비 타입별 필터 후 순위 산정
  const allScoredData = monthRecords
    .map((r) => {
      const globalR = globalRecords.find((g) => g.vehicleId === r.vehicleId)
      const dynamicAdj = groupAdjustments
        .filter((a) => a.targetMemberId === r.vehicleId)
        .reduce((sum, a) => sum + a.adjustment, 0)
      const totalAdjustment = r.adjustmentScore + dynamicAdj
      const eqLabel = r.vehicleEquipmentType === "sky" ? "스카이" : "사다리"
      return {
        ...r,
        adjustmentScore: totalAdjustment,
        equipmentLabel: `(${eqLabel})${r.vehicleTonnage}`,
        globalOrderCount: globalR?.orderCount || 0,
        globalReceiveCount: globalR?.receiveCount || 0,
        totalScore: r.joinScore + r.orderScore - r.receiveScore + totalAdjustment,
      }
    })

  // 장비 타입별 필터 후 순위 매기기
  const rankedData = allScoredData
    .filter((r) => r.vehicleEquipmentType === equipmentFilter)
    .sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore
      if (b.globalOrderCount !== a.globalOrderCount) return b.globalOrderCount - a.globalOrderCount
      if (a.globalReceiveCount !== b.globalReceiveCount) return a.globalReceiveCount - b.globalReceiveCount
      return new Date(a.joinedAt).getTime() - new Date(b.joinedAt).getTime()
    })
    .map((m, idx) => ({ ...m, rank: idx + 1 }))

  // 내 차량들 중 현재 탭의 최고 순위
  const myVehicleRanks = rankedData.filter((m) => m.memberId === "user-001")
  const myRankData = myVehicleRanks.length > 0 ? myVehicleRanks.reduce((best, cur) => cur.rank < best.rank ? cur : best) : undefined
  const totalVehicles = rankedData.length



  // 회원 검색: 이름/닉네임으로 검색하여 회원 목록 (중복 memberId 제거)
  const adjMemberResults = React.useMemo(() => {
    if (!adjSearchQuery) return []
    const q = adjSearchQuery.toLowerCase()
    const matched = monthRecords.filter((m) =>
      (m.name || "").toLowerCase().includes(q) || m.nickname.toLowerCase().includes(q)
    )
    // memberId 기준 중복 제거
    const seen = new Set<string>()
    return matched.filter((m) => {
      if (seen.has(m.memberId)) return false
      seen.add(m.memberId)
      return true
    })
  }, [adjSearchQuery, monthRecords])

  // 선택된 회원의 모든 차량 목록 (vehicleId 기준 중복 제거)
  const selectedMemberVehicles = React.useMemo(() => {
    if (!selectedMemberId) return []
    const records = monthRecords.filter((r) => r.memberId === selectedMemberId)
    const seen = new Set<string>()
    return records.filter((r) => {
      if (seen.has(r.vehicleId)) return false
      seen.add(r.vehicleId)
      return true
    })
  }, [selectedMemberId, monthRecords])

  // 차량별 조정 점수/사유 상태
  const [vehicleAdjustments, setVehicleAdjustments] = React.useState<Record<string, { amount: string; reason: string }>>({})

  const handleVehicleAdjustment = (vehicleId: string, vehicleLabel: string) => {
    const adj = vehicleAdjustments[vehicleId]
    if (!adj?.amount || !adj?.reason) return
    addScoreAdjustment({
      groupId: group.id,
      targetMemberId: vehicleId,
      targetNickname: `${selectedMemberName} ${vehicleLabel}`,
      adjustment: parseInt(adj.amount),
      reason: adj.reason,
      adminId: "user-001",
      adminName: "김철형(방장)",
    })
    setVehicleAdjustments((prev) => {
      const next = { ...prev }
      delete next[vehicleId]
      return next
    })
    alert(`${selectedMemberName} ${vehicleLabel}의 점수가 ${adj.amount}점 조정되었습니다.`)
  }

  const canGoNext = selectedMonth < getCurrentMonth()

  return (
    <div className="flex flex-col h-full bg-background">
      <header className="flex items-center justify-between px-4 py-3 bg-card border-b border-border">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="text-xl">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="font-semibold text-lg">순위표</h1>
        </div>
        <Button variant="outline" size="sm" className="bg-transparent" onClick={() => setShowCriteriaPopup(true)}>
          순위결정기준
        </Button>
      </header>

      {/* Month selector */}
      <div className="flex items-center justify-center gap-4 py-3 bg-card border-b border-border">
        <button
          onClick={() => setSelectedMonth(getPrevMonth(selectedMonth))}
          className="p-1 rounded-full hover:bg-muted"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <span className="font-semibold text-base min-w-[120px] text-center">
          {formatMonth(selectedMonth)}
        </span>
        <button
          onClick={() => canGoNext && setSelectedMonth(getNextMonth(selectedMonth))}
          className={`p-1 rounded-full ${canGoNext ? "hover:bg-muted" : "opacity-30 cursor-not-allowed"}`}
          disabled={!canGoNext}
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Sub-tabs */}
      <div className="flex border-b border-border bg-card">
        {([
          { key: "rank" as const, label: "순위" },
          { key: "expected" as const, label: "예상 순위" },
          { key: "adjustment" as const, label: "점수 조정" },
        ]).map((tab) => (
          <button
            key={tab.key}
            onClick={() => setRankingTab(tab.key)}
            className={`flex-1 py-3 text-sm font-medium border-b-2 transition-colors ${
              rankingTab === tab.key ? "border-primary text-primary" : "border-transparent text-muted-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Equipment type tabs (스카이 / 사다리) - 순위, 예상 순위 탭에서만 표시 */}
      {rankingTab !== "adjustment" && (
        <div className="flex border-b border-border bg-card">
          <button
            onClick={() => setEquipmentFilter("sky")}
            className={`flex-1 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              equipmentFilter === "sky" ? "border-primary text-primary" : "border-transparent text-muted-foreground"
            }`}
          >
            스카이
          </button>
          <button
            onClick={() => setEquipmentFilter("ladder")}
            className={`flex-1 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              equipmentFilter === "ladder" ? "border-primary text-primary" : "border-transparent text-muted-foreground"
            }`}
          >
            사다리
          </button>
        </div>
      )}

      {/* Rank tab */}
      {rankingTab === "rank" && (
        <>
          {myRankData && (
            <div className="px-4 py-2 bg-blue-50 text-primary text-sm font-medium">
              내 최고 순위 {myRankData.rank}/{totalVehicles} ({myRankData.vehicleTonnage} {myRankData.vehicleNumber})
            </div>
          )}
      <div className="flex-1 overflow-y-auto pb-20">
        {rankedData.length === 0 ? (
              <div className="flex-1 flex items-center justify-center p-8">
                <p className="text-muted-foreground text-sm">해당 월의 순위 데이터가 없습니다.</p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-muted sticky top-0">
                  <tr>
                    <th className="py-3 px-1.5 text-center font-medium text-xs w-9">순위</th>
                    <th className="py-3 px-1.5 text-left font-medium text-xs">차량번호</th>
                    <th className="py-3 px-1.5 text-left font-medium text-xs">소유자</th>
                    <th className="py-3 px-1.5 text-right font-medium text-xs">발주</th>
                    <th className="py-3 px-1.5 text-right font-medium text-xs">수주</th>
                    <th className="py-3 px-1.5 text-right font-medium text-xs">조정</th>
                    <th className="py-3 px-1.5 text-right font-medium text-xs">총점</th>
                  </tr>
                </thead>
                <tbody>
                  {rankedData.map((row) => {
                    const isMe = row.memberId === "user-001"
                    return (
                      <tr key={row.vehicleId} className={`border-b border-border ${isMe ? "bg-blue-50" : ""}`}>
                        <td className="py-2.5 px-1.5 text-center text-xs">
                          {row.rank <= 3 ? (
                            <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold text-white ${
                              row.rank === 1 ? "bg-yellow-500" : row.rank === 2 ? "bg-gray-400" : "bg-amber-600"
                            }`}>
                              {row.rank}
                            </span>
                          ) : (
                            row.rank
                          )}
                        </td>
                        <td className="py-2.5 px-1.5 text-xs">
                          <div className="font-medium truncate max-w-[80px]">{row.vehicleTonnage}</div>
                          <div className="text-[10px] text-muted-foreground truncate max-w-[80px]">{row.vehicleNumber}</div>
                        </td>
                        <td className="py-2.5 px-1.5 text-xs font-medium truncate max-w-[60px]">{row.name || row.nickname}</td>
                        <td className="py-2.5 px-1.5 text-right text-xs">{row.orderScore}</td>
                        <td className="py-2.5 px-1.5 text-right text-xs">{row.receiveScore}</td>
                        <td
                          className={`py-2.5 px-1.5 text-right text-xs ${row.adjustmentScore > 0 ? "text-green-600" : row.adjustmentScore < 0 ? "text-red-500" : ""}`}
                        >
                          {row.adjustmentScore > 0 ? `+${row.adjustmentScore}` : row.adjustmentScore}
                        </td>
                        <td className="py-2.5 px-1.5 text-right text-xs font-semibold">{row.totalScore}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {/* Expected rank tab */}
      {rankingTab === "expected" && (
        <div className="flex-1 overflow-y-auto p-4 pb-20">
          {/* 내 차량별 순위 요약 */}
          {myVehicleRanks.length > 0 && (
            <div className="space-y-2 mb-4">
              {myVehicleRanks.map((vr) => (
                <div key={vr.vehicleId} className={`rounded-lg p-3 text-center ${vr.vehicleId === myRankData?.vehicleId ? "bg-primary/10 border border-primary/30" : "bg-muted/50"}`}>
                  <p className="text-xs text-muted-foreground">{vr.vehicleTonnage} {vr.vehicleNumber}</p>
                  <p className="text-2xl font-bold text-primary">{vr.rank}위</p>
                  <p className="text-xs text-muted-foreground">/ 총 {totalVehicles}대</p>
                </div>
              ))}
            </div>
          )}
          <div className="bg-muted/50 rounded-lg p-4 text-center">
            <p className="text-muted-foreground">{formatMonth(selectedMonth)} 최고 순위</p>
            <p className="text-3xl font-bold text-primary mt-2">{myRankData?.rank || "-"}위</p>
            <p className="text-sm text-muted-foreground mt-1">/ 총 {totalVehicles}대</p>
          </div>
          <div className="mt-4 space-y-3">
            {myRankData && (
              <div className="flex justify-between p-3 bg-card rounded-lg border border-border">
                <span>모임방 가입일</span>
                <span className="font-semibold text-sm">
                  {new Date(myRankData.joinedAt).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" })}
                </span>
              </div>
            )}
            {([
              { label: "가입 점수", value: myRankData?.joinScore || 20, prefix: "+" },
              { label: "발주 점수", value: myRankData?.orderScore || 0, sub: `(${myRankData?.orderCount || 0}건)`, prefix: "+" },
              { label: "수주 점수", value: myRankData?.receiveScore || 0, sub: `(${myRankData?.receiveCount || 0}건)`, prefix: "-" },
            ] as { label: string; value: number; sub?: string; prefix?: string }[]).map((item) => (
              <div key={item.label} className="flex justify-between p-3 bg-card rounded-lg border border-border">
                <span>{item.label}</span>
                <span className={`font-semibold ${item.prefix === "-" ? "text-red-500" : ""}`}>
                  {item.prefix === "-" ? "-" : "+"}{item.value}점
                  {item.sub && <span className="text-xs text-muted-foreground ml-1">{item.sub}</span>}
                </span>
              </div>
            ))}
            <div className="flex justify-between p-3 bg-card rounded-lg border border-border">
              <span>조정 점수</span>
              <span
                className={`font-semibold ${(myRankData?.adjustmentScore || 0) > 0 ? "text-green-600" : (myRankData?.adjustmentScore || 0) < 0 ? "text-red-500" : ""}`}
              >
                {(myRankData?.adjustmentScore || 0) > 0
                  ? `+${myRankData?.adjustmentScore}`
                  : myRankData?.adjustmentScore || 0}
                점
              </span>
            </div>
            <div className="flex justify-between p-3 bg-primary/10 rounded-lg border border-primary/20">
              <span className="font-semibold">예상 총점</span>
              <span className="font-bold text-primary">{myRankData?.totalScore || 0}점</span>
            </div>
          </div>

          {/* 전체(global) 점수 참고 */}
          {myRankData && (
            <div className="mt-6">
              <h3 className="font-semibold text-sm text-muted-foreground mb-2">장비고 전체 발주/수주 현황 (참고)</h3>
              <div className="flex gap-3">
                <div className="flex-1 p-3 bg-card rounded-lg border border-border text-center">
                  <p className="text-xs text-muted-foreground">전체 발주</p>
                  <p className="text-lg font-bold">{myRankData.globalOrderCount}건</p>
                </div>
                <div className="flex-1 p-3 bg-card rounded-lg border border-border text-center">
                  <p className="text-xs text-muted-foreground">전체 수주</p>
                  <p className="text-lg font-bold">{myRankData.globalReceiveCount}건</p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Score adjustment tab */}
      {rankingTab === "adjustment" && (
        <div className="flex-1 overflow-y-auto pb-20">
          <div className="p-4 bg-card border-b border-border">
            <h3 className="font-semibold mb-3">점수 조정</h3>
            <div className="space-y-3">
              <div>
                <label className="text-sm text-muted-foreground mb-1 block">회원 검색</label>
                <Input
                  placeholder="이름 또는 닉네임으로 검색"
                  value={adjSearchQuery}
                  onChange={(e) => {
                    setAdjSearchQuery(e.target.value)
                    setSelectedMemberId("")
                    setSelectedMemberName("")
                    setVehicleAdjustments({})
                  }}
                />
                {adjSearchQuery && adjMemberResults.length > 0 && !selectedMemberId && (
                  <div className="mt-1 border border-border rounded-lg bg-card max-h-40 overflow-y-auto">
                    {adjMemberResults.map((m) => (
                      <button
                        key={m.memberId}
                        className="w-full px-3 py-2 text-left hover:bg-muted text-sm"
                        onClick={() => {
                          setSelectedMemberId(m.memberId)
                          setSelectedMemberName(m.name || m.nickname)
                          setAdjSearchQuery(m.name || m.nickname)
                          setVehicleAdjustments({})
                        }}
                      >
                        <span className="font-medium">{m.name || m.nickname}</span>
                        <span className="text-muted-foreground ml-1">({m.nickname})</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* 선택된 회원의 차량 목록 + 개별 조정 */}
              {selectedMemberId && selectedMemberVehicles.length > 0 && (
                <div className="space-y-3 mt-2">
                  <p className="text-sm font-medium">{selectedMemberName}님의 차량 ({selectedMemberVehicles.length}대)</p>
                  {selectedMemberVehicles.map((veh) => {
                    const eqLabel = veh.vehicleEquipmentType === "sky" ? "스카이" : "사다리"
                    const vehicleLabel = `(${eqLabel})${veh.vehicleTonnage}`
                    const adj = vehicleAdjustments[veh.vehicleId] || { amount: "", reason: "" }
                    return (
                      <div key={veh.vehicleId} className="p-3 rounded-lg border border-border bg-muted/30 space-y-2">
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="text-sm font-medium">{vehicleLabel}</span>
                            <span className="text-xs text-muted-foreground ml-2">{veh.vehicleNumber}</span>
                          </div>
                          <span className="text-xs text-muted-foreground">현재 총점: {veh.joinScore + veh.orderScore - veh.receiveScore + veh.adjustmentScore}</span>
                        </div>
                        <div className="flex gap-2">
                          <Input
                            type="number"
                            placeholder="조정 점수"
                            className="flex-1"
                            value={adj.amount}
                            onChange={(e) => setVehicleAdjustments((prev) => ({
                              ...prev,
                              [veh.vehicleId]: { ...adj, amount: e.target.value },
                            }))}
                          />
                        </div>
                        <Input
                          placeholder="사유 입력"
                          value={adj.reason}
                          onChange={(e) => setVehicleAdjustments((prev) => ({
                            ...prev,
                            [veh.vehicleId]: { ...adj, reason: e.target.value },
                          }))}
                        />
                        <Button
                          size="sm"
                          className="w-full"
                          disabled={!adj.amount || !adj.reason}
                          onClick={() => handleVehicleAdjustment(veh.vehicleId, vehicleLabel)}
                        >
                          {vehicleLabel} 점수 조정
                        </Button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="p-4">
            <h3 className="font-semibold mb-3">조정 내역</h3>
            {groupAdjustments.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">조정 내역이 없습니다.</p>
            ) : (
              <div className="space-y-2">
                {groupAdjustments.map((log, idx) => (
                  <div key={`${log.id}-${idx}`} className="p-3 bg-card rounded-lg border border-border">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="font-medium">{log.targetNickname}</span>
                        <span
                          className={`ml-2 font-semibold ${log.adjustment > 0 ? "text-green-600" : "text-red-500"}`}
                        >
                          {log.adjustment > 0 ? `+${log.adjustment}` : log.adjustment}점
                        </span>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {new Date(log.createdAt).toLocaleDateString("ko-KR")}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">{log.reason}</p>
                    <p className="text-xs text-muted-foreground mt-1">by {log.adminName}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Criteria popup */}
      {showCriteriaPopup && (
        <div
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCriteriaPopup(false)
          }}
        >
          <div className="bg-card w-full max-w-sm rounded-2xl max-h-[85vh] overflow-y-auto p-6">
            <h2 className="text-lg font-bold text-center mb-4">순위 결정 기준</h2>
            <p className="text-center text-sm mb-4">
              <span className="text-primary font-semibold">{`'${group.name}'`}</span>의 순위 결정 기준은{" "}
              <span className="text-primary font-semibold">
                {`'${group.rankingCriteria === "cumulative" ? "누적" : "최근 90일"}'`}
              </span>{" "}
              입니다.
            </p>
            <div className="flex justify-center mb-6">
              <Button variant="outline" className="rounded-full bg-transparent">
                {group.rankingCriteria === "cumulative" ? "누적" : "최근 90일"}
              </Button>
            </div>
            <div className="space-y-4">
              <div className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2 shrink-0" />
                <p className="text-sm">매월 이전달 활동내역으로 순위가 자동 갱신됩니다.</p>
              </div>
              <div className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2 shrink-0" />
                <p className="text-sm">최초 가입 시 기본 20점이 부여됩니다.</p>
              </div>
              <div className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2 shrink-0" />
                <p className="text-sm">점수는 차량별로 개별 기록되며, 순위도 차량 단위로 산정됩니다.</p>
              </div>
              <div className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2 shrink-0" />
                <p className="text-sm">1인 다차량의 경우 각 차량이 별도 순위로 표시됩니다.</p>
              </div>
              <div className="border border-primary/30 rounded-lg p-4 bg-primary/5">
                <h4 className="text-sm font-semibold text-primary mb-3">점수 구성</h4>
                <p className="text-sm font-medium mb-2">총점 = 가입 + 발주 - 수주 + 조정</p>
                <ul className="text-sm space-y-1.5">
                  <li>- 가입 점수: +20점 (최초 고정)</li>
                  <li>- 발주 점수: 발주 1건당 +2점</li>
                  <li>- 수주 점수: 수주 1건당 -3점</li>
                  <li>- 조정 점수: 관리자 수동 조정</li>
                </ul>
              </div>
              <div className="border border-primary/30 rounded-lg p-4 bg-primary/5">
                <h4 className="text-sm font-semibold text-primary mb-3">동점자 순위 결정 기준</h4>
                <ol className="text-sm space-y-1.5">
                  <li>1. 총점</li>
                  <li>2. 전체 발주 개수 많은 회원</li>
                  <li>3. 전체 수주 개수 적은 회원</li>
                  <li>4. 모임방 가입일시가 빠른 회원 (선착순)</li>
                </ol>
              </div>
            </div>
            <Button className="w-full mt-6" onClick={() => setShowCriteriaPopup(false)}>
              완료
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
