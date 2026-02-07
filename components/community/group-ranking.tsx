"use client"

import React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ChevronLeft } from "lucide-react"
import {
  useGroupStore,
  type Group,
  type GroupRankingEntry,
  SKY_MEMBER_TONNAGES,
  LADDER_MEMBER_TONNAGES,
} from "@/lib/group-store"

interface GroupRankingProps {
  group: Group
  onBack: () => void
}

export function GroupRanking({ group, onBack }: GroupRankingProps) {
  const { skyRankings, ladderRankings, scoreAdjustments, addScoreAdjustment } = useGroupStore()

  const [equipment, setEquipment] = React.useState<"sky" | "ladder">("sky")
  const [tonnageFilter, setTonnageFilter] = React.useState("스카이전체")
  const [rankingTab, setRankingTab] = React.useState<"rank" | "expected" | "adjustment">("rank")
  const [showCriteriaPopup, setShowCriteriaPopup] = React.useState(false)

  // Score adjustment state
  const [adjSearchQuery, setAdjSearchQuery] = React.useState("")
  const [selectedMember, setSelectedMember] = React.useState("")
  const [adjAmount, setAdjAmount] = React.useState("")
  const [adjReason, setAdjReason] = React.useState("")

  const currentRankingData = equipment === "sky" ? skyRankings : ladderRankings
  const tonnageOptions = equipment === "sky" ? SKY_MEMBER_TONNAGES : LADDER_MEMBER_TONNAGES

  const isShowAll = tonnageFilter === "스카이전체" || tonnageFilter === "사다리전체"
  const filteredData = currentRankingData
    .filter((m) => isShowAll || m.tonnage === tonnageFilter)
    .map((m) => ({ ...m, totalScore: m.lastMonthOrders + m.lastMonthReceived + m.activityScore + m.adjustmentScore }))
    .sort((a, b) => b.totalScore - a.totalScore)
    .map((m, idx) => ({ ...m, rank: idx + 1 }))

  const myRankData = filteredData.find((m) => m.isMe)
  const totalMembers = filteredData.length

  const adjSearchResults = adjSearchQuery
    ? currentRankingData.filter((m) => m.nickname.toLowerCase().includes(adjSearchQuery.toLowerCase()))
    : []

  const groupAdjustments = scoreAdjustments.filter((a) => a.groupId === group.id)

  const handleAdjustment = () => {
    if (!selectedMember || !adjAmount || !adjReason) return
    addScoreAdjustment({
      groupId: group.id,
      targetMemberId: "user-unknown",
      targetNickname: selectedMember,
      adjustment: Number.parseInt(adjAmount),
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

      {/* Equipment tabs */}
      <div className="flex border-b border-border bg-card">
        {(["sky", "ladder"] as const).map((eq) => (
          <button
            key={eq}
            onClick={() => {
              setEquipment(eq)
              setTonnageFilter(eq === "sky" ? "스카이전체" : "사다리전체")
            }}
            className={`flex-1 py-3 text-sm font-medium border-b-2 transition-colors ${
              equipment === eq ? "border-primary text-primary" : "border-transparent text-muted-foreground"
            }`}
          >
            {eq === "sky" ? "스카이" : "사다리"}
          </button>
        ))}
      </div>

      {/* Tonnage filter */}
      <div className="flex gap-2 p-3 bg-card border-b border-border overflow-x-auto">
        {tonnageOptions.map((t) => (
          <button
            key={t}
            onClick={() => setTonnageFilter(t)}
            className={`px-4 py-2 rounded-full text-sm whitespace-nowrap transition-colors ${
              tonnageFilter === t ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
            }`}
          >
            {t}
          </button>
        ))}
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
              {tonnageFilter} {myRankData.rank}/{totalMembers}
            </div>
          )}
          <div className="flex-1 overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted sticky top-0">
                <tr>
                  <th className="py-3 px-2 text-center font-medium">순위</th>
                  <th className="py-3 px-2 text-left font-medium">닉네임</th>
                  <th className="py-3 px-2 text-right font-medium">발주</th>
                  <th className="py-3 px-2 text-right font-medium">수주</th>
                  <th className="py-3 px-2 text-right font-medium">활동</th>
                  <th className="py-3 px-2 text-right font-medium">조정</th>
                  <th className="py-3 px-2 text-right font-medium">총점</th>
                </tr>
              </thead>
              <tbody>
                {filteredData.map((row) => (
                  <tr key={row.nickname} className={`border-b border-border ${row.isMe ? "bg-blue-50" : ""}`}>
                    <td className="py-3 px-2 text-center">{row.rank}</td>
                    <td className="py-3 px-2 font-medium">{row.nickname}</td>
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
          </div>
        </>
      )}

      {/* Expected rank tab */}
      {rankingTab === "expected" && (
        <div className="flex-1 overflow-y-auto p-4">
          <div className="bg-muted/50 rounded-lg p-4 text-center">
            <p className="text-muted-foreground">이번 달 활동 기준 예상 순위</p>
            <p className="text-3xl font-bold text-primary mt-2">{myRankData?.rank || "-"}위</p>
            <p className="text-sm text-muted-foreground mt-1">/ 총 {totalMembers}명</p>
          </div>
          <div className="mt-4 space-y-3">
            {([
              { label: "이번 달 발주", value: `${myRankData?.lastMonthOrders || 0}건` },
              { label: "이번 달 수주", value: `${myRankData?.lastMonthReceived || 0}건` },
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
                        key={m.nickname}
                        className="w-full px-3 py-2 text-left hover:bg-muted text-sm"
                        onClick={() => {
                          setSelectedMember(m.nickname)
                          setAdjSearchQuery(m.nickname)
                        }}
                      >
                        {m.nickname} ({m.tonnage})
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
              <span className="text-primary font-semibold">'{group.name}'</span>의 순위 결정 기준은{" "}
              <span className="text-primary font-semibold">
                '{group.rankingCriteria === "cumulative" ? "누적" : "최근 90일"}'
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
                <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2" />
                <p className="text-sm">
                  {group.rankingCriteria === "cumulative"
                    ? "전체 누적 점수를 실시간으로 계산해 순위 결정"
                    : "최근 90일 누적 점수를 실시간으로 계산해 순위 결정"}
                </p>
              </div>
              <div className="border border-primary/30 rounded-lg p-4 bg-primary/5">
                <h4 className="text-sm font-semibold text-primary mb-3">동점자 순위 결정 기준</h4>
                <ol className="text-sm space-y-1.5">
                  <li>1. 점수</li>
                  <li>
                    2. {group.rankingCriteria === "cumulative" ? "전체" : "최근 90일"} 발주 개수 많은 회원
                  </li>
                  <li>
                    3. {group.rankingCriteria === "cumulative" ? "전체" : "최근 90일"} 수주 개수 적은 회원
                  </li>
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
