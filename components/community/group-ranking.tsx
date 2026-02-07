"use client"

import React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ChevronLeft, ChevronRight } from "lucide-react"
import {
  useGroupStore,
  type Group,
  type GroupRankingEntry,
} from "@/lib/group-store"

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

export function GroupRanking({ group, onBack }: GroupRankingProps) {
  const { rankings, scoreAdjustments, addScoreAdjustment } = useGroupStore()

  const [selectedMonth, setSelectedMonth] = React.useState("2026-01")
  const [rankingTab, setRankingTab] = React.useState<"rank" | "expected" | "adjustment">("rank")
  const [showCriteriaPopup, setShowCriteriaPopup] = React.useState(false)

  // Score adjustment state
  const [adjSearchQuery, setAdjSearchQuery] = React.useState("")
  const [selectedMember, setSelectedMember] = React.useState("")
  const [adjAmount, setAdjAmount] = React.useState("")
  const [adjReason, setAdjReason] = React.useState("")

  // Get rankings for selected month
  const monthRankings = rankings.filter(
    (r) => r.groupId === group.id && r.month === selectedMonth
  )

  // Calculate total scores and sort
  const rankedData = monthRankings
    .map((m) => ({
      ...m,
      totalScore: m.joinScore + m.lastMonthOrders + m.lastMonthReceived + m.activityScore + m.adjustmentScore,
    }))
    .sort((a, b) => {
      // 1. 총점
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore
      // 2. 발주 많은 순
      if (b.lastMonthOrders !== a.lastMonthOrders) return b.lastMonthOrders - a.lastMonthOrders
      // 3. 수주 적은 순
      if (a.lastMonthReceived !== b.lastMonthReceived) return a.lastMonthReceived - b.lastMonthReceived
      return 0
    })
    .map((m, idx) => ({ ...m, rank: idx + 1 }))

  const myRankData = rankedData.find((m) => m.isMe)
  const totalMembers = rankedData.length

  const allMembers = rankings.filter((r) => r.groupId === group.id && r.month === selectedMonth)
  const adjSearchResults = adjSearchQuery
    ? allMembers.filter((m) => m.nickname.toLowerCase().includes(adjSearchQuery.toLowerCase()))
    : []

  const groupAdjustments = scoreAdjustments.filter((a) => a.groupId === group.id)

  const handleAdjustment = () => {
    if (!selectedMember || !adjAmount || !adjReason) return
    addScoreAdjustment({
      groupId: group.id,
      targetMemberId: "user-unknown",
      targetNickname: selectedMember,
      adjustment: parseInt(adjAmount),
      reason: adjReason,
      adminId: "user-001",
      adminName: "나(운영자)",
    })
    setSelectedMember("")
    setAdjSearchQuery("")
    setAdjAmount("")
    setAdjReason("")
    alert(`${selectedMember}님의 점수가 ${adjAmount}점 조정되었습니다.`)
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

      {/* Rank tab */}
      {rankingTab === "rank" && (
        <>
          {myRankData && (
            <div className="px-4 py-2 bg-blue-50 text-primary text-sm font-medium">
              내 순위 {myRankData.rank}/{totalMembers}
            </div>
          )}
          <div className="flex-1 overflow-y-auto">
            {rankedData.length === 0 ? (
              <div className="flex-1 flex items-center justify-center p-8">
                <p className="text-muted-foreground text-sm">해당 월의 순위 데이터가 없습니다.</p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-muted sticky top-0">
                  <tr>
                    <th className="py-3 px-2 text-center font-medium">순위</th>
                    <th className="py-3 px-2 text-left font-medium">닉네임</th>
                    <th className="py-3 px-2 text-right font-medium">가입</th>
                    <th className="py-3 px-2 text-right font-medium">발주</th>
                    <th className="py-3 px-2 text-right font-medium">수주</th>
                    <th className="py-3 px-2 text-right font-medium">활동</th>
                    <th className="py-3 px-2 text-right font-medium">조정</th>
                    <th className="py-3 px-2 text-right font-medium">총점</th>
                  </tr>
                </thead>
                <tbody>
                  {rankedData.map((row) => (
                    <tr key={row.memberId} className={`border-b border-border ${row.isMe ? "bg-blue-50" : ""}`}>
                      <td className="py-3 px-2 text-center">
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
                      <td className="py-3 px-2 font-medium truncate max-w-[80px]">{row.nickname}</td>
                      <td className="py-3 px-2 text-right text-muted-foreground">{row.joinScore}</td>
                      <td className="py-3 px-2 text-right">{row.lastMonthOrders}</td>
                      <td className="py-3 px-2 text-right">{row.lastMonthReceived}</td>
                      <td className="py-3 px-2 text-right">{row.activityScore}</td>
                      <td
                        className={`py-3 px-2 text-right ${row.adjustmentScore > 0 ? "text-green-600" : row.adjustmentScore < 0 ? "text-red-500" : ""}`}
                      >
                        {row.adjustmentScore > 0 ? `+${row.adjustmentScore}` : row.adjustmentScore}
                      </td>
                      <td className="py-3 px-2 text-right font-semibold">{row.totalScore}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {/* Expected rank tab */}
      {rankingTab === "expected" && (
        <div className="flex-1 overflow-y-auto p-4">
          <div className="bg-muted/50 rounded-lg p-4 text-center">
            <p className="text-muted-foreground">{formatMonth(selectedMonth)} 예상 순위</p>
            <p className="text-3xl font-bold text-primary mt-2">{myRankData?.rank || "-"}위</p>
            <p className="text-sm text-muted-foreground mt-1">/ 총 {totalMembers}명</p>
          </div>
          <div className="mt-4 space-y-3">
            {([
              { label: "가입 점수", value: `${myRankData?.joinScore || 20}점` },
              { label: "발주 점수", value: `${myRankData?.lastMonthOrders || 0}점` },
              { label: "수주 점수", value: `${myRankData?.lastMonthReceived || 0}점` },
              { label: "활동 점수", value: `${myRankData?.activityScore || 0}점` },
            ]).map((item) => (
              <div key={item.label} className="flex justify-between p-3 bg-card rounded-lg border border-border">
                <span>{item.label}</span>
                <span className="font-semibold">{item.value}</span>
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
        </div>
      )}

      {/* Score adjustment tab */}
      {rankingTab === "adjustment" && (
        <div className="flex-1 overflow-y-auto">
          <div className="p-4 bg-card border-b border-border">
            <h3 className="font-semibold mb-3">점수 조정</h3>
            <div className="space-y-3">
              <div>
                <label className="text-sm text-muted-foreground mb-1 block">회원 검색</label>
                <Input
                  placeholder="닉네임으로 검색"
                  value={adjSearchQuery}
                  onChange={(e) => {
                    setAdjSearchQuery(e.target.value)
                    setSelectedMember("")
                  }}
                />
                {adjSearchQuery && adjSearchResults.length > 0 && !selectedMember && (
                  <div className="mt-1 border border-border rounded-lg bg-card max-h-32 overflow-y-auto">
                    {adjSearchResults.map((m) => (
                      <button
                        key={m.memberId}
                        className="w-full px-3 py-2 text-left hover:bg-muted text-sm"
                        onClick={() => {
                          setSelectedMember(m.nickname)
                          setAdjSearchQuery(m.nickname)
                        }}
                      >
                        {m.nickname} ({m.equipment} {m.tonnage})
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {selectedMember && (
                <>
                  <div>
                    <label className="text-sm text-muted-foreground mb-1 block">조정 점수</label>
                    <Input
                      type="number"
                      placeholder="예: 10 또는 -5"
                      value={adjAmount}
                      onChange={(e) => setAdjAmount(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-sm text-muted-foreground mb-1 block">사유</label>
                    <Input
                      placeholder="점수 조정 사유 입력"
                      value={adjReason}
                      onChange={(e) => setAdjReason(e.target.value)}
                    />
                  </div>
                  <Button className="w-full" disabled={!adjAmount || !adjReason} onClick={handleAdjustment}>
                    점수 조정하기
                  </Button>
                </>
              )}
            </div>
          </div>

          <div className="p-4">
            <h3 className="font-semibold mb-3">조정 내역</h3>
            {groupAdjustments.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">조정 내역이 없습니다.</p>
            ) : (
              <div className="space-y-2">
                {groupAdjustments.map((log) => (
                  <div key={log.id} className="p-3 bg-card rounded-lg border border-border">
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
              <div className="border border-primary/30 rounded-lg p-4 bg-primary/5">
                <h4 className="text-sm font-semibold text-primary mb-3">동점자 순위 결정 기준</h4>
                <ol className="text-sm space-y-1.5">
                  <li>1. 점수</li>
                  <li>2. 전체 발주 개수 많은 회원</li>
                  <li>3. 전체 수주 개수 적은 회원</li>
                  <li>4. 수주 개수가 같다면 동순위로 표시되며 선착순으로 수주 됩니다.</li>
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
