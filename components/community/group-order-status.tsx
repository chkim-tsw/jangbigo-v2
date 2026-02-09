"use client"

import React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ChevronLeft, Shield, Search, BarChart3, Copy } from "lucide-react"
import { useGroupMembers } from "@/hooks/use-groups"
import { useOrders } from "@/hooks/use-orders"

interface Group {
  id: string
  name: string
}

interface GroupOrderStatusProps {
  group: Group
  onBack: () => void
}

export function GroupOrderStatus({ group, onBack }: GroupOrderStatusProps) {
  const { members } = useGroupMembers(group.id)
  const { orders } = useOrders({ groupId: group.id })

  const [tab, setTab] = React.useState<"sent" | "received">("sent")
  const [searchQuery, setSearchQuery] = React.useState("")
  const [selectedMember, setSelectedMember] = React.useState("")
  const [viewingMember, setViewingMember] = React.useState(false)

  const searchResults = searchQuery
    ? members.filter((m) => m.memberName.toLowerCase().includes(searchQuery.toLowerCase()))
    : []

  const currentMemberName = viewingMember ? selectedMember : "에이스"

  const filteredOrders = orders
    .sort((a, b) => new Date(b.registeredAt).getTime() - new Date(a.registeredAt).getTime())

  const handleCopyAccount = (account: string) => {
    navigator.clipboard.writeText(account)
    alert("계좌정보가 복사되었습니다.")
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <header className="flex items-center justify-between px-4 py-3 bg-card border-b border-border">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              if (viewingMember) {
                setViewingMember(false)
                setSelectedMember("")
              } else {
                onBack()
              }
            }}
            className="text-xl"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="font-semibold text-lg">
            {viewingMember ? `${selectedMember} 수발주현황` : "수발주 현황"}
          </h1>
        </div>
      </header>

      {!viewingMember && (
        <div className="p-4 bg-card border-b border-border">
          <div className="flex items-center gap-2 mb-2">
            <Shield className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium text-primary">운영자/방장 전용</span>
          </div>
          <div className="relative">
            <Input
              placeholder="회원 닉네임 검색"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                setSelectedMember("")
              }}
              className="pr-10"
            />
            <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          </div>
          {searchQuery && searchResults.length > 0 && !selectedMember && (
            <div className="mt-2 border border-border rounded-lg bg-card max-h-40 overflow-y-auto">
              {searchResults.map((m) => (
                <button
                  key={m.id}
                  className="w-full px-3 py-2 text-left hover:bg-muted text-sm flex items-center justify-between"
                  onClick={() => {
                    setSelectedMember(m.memberName)
                    setSearchQuery("")
                    setViewingMember(true)
                  }}
                >
                  <span>{m.memberName}</span>
                  <span className="text-xs text-muted-foreground">
                    {m.equipment} {m.tonnage}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="px-4 py-2 bg-muted/50 text-sm">
        <span className="text-muted-foreground">조회 중: </span>
        <span className="font-medium">{currentMemberName}</span>
        {viewingMember && <span className="text-xs text-muted-foreground ml-2">(회원 조회)</span>}
      </div>

      <div className="flex border-b border-border bg-card">
        {(["sent", "received"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 py-3 text-sm font-medium border-b-2 transition-colors ${
              tab === t ? "border-primary text-primary" : "border-transparent text-muted-foreground"
            }`}
          >
            {viewingMember ? (t === "sent" ? "발주 내역" : "수주 내역") : t === "sent" ? "내발주" : "내수주"}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto">
        {filteredOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
            <BarChart3 className="w-12 h-12 mb-2 opacity-50" />
            <p>{tab === "sent" ? "발주 내역이 없습니다." : "수주 내역이 없습니다."}</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filteredOrders.map((order) => (
              <div key={order.id} className="p-4 bg-card">
                <div className="flex justify-between items-start mb-2">
                  <span className="text-sm text-muted-foreground">{order.workDate}</span>
                  <span
                    className={`text-xs px-2 py-0.5 rounded ${
                      order.equipmentType === "sky" ? "bg-blue-100 text-blue-700" : "bg-green-100 text-green-700"
                    }`}
                  >
                    {order.equipmentType === "sky" ? "스카이" : "사다리"}
                  </span>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground text-sm">{tab === "sent" ? "수주자" : "발주자"}</span>
                    <span className="font-medium">{order.contractorName || order.ordererName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground text-sm">금액</span>
                    <span className="font-semibold">{order.totalPrice.toLocaleString()}원</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground text-sm">수수료</span>
                    <span className="text-sm">{order.fee.toLocaleString()}원</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-card border-t border-border p-4">
        <div className="flex justify-between items-center">
          <span className="text-muted-foreground">총 {filteredOrders.length}건</span>
          <div className="text-right">
            <span className="text-muted-foreground text-sm">총 금액: </span>
            <span className="font-bold text-primary">
              {filteredOrders.reduce((sum, o) => sum + o.totalPrice, 0).toLocaleString()}원
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
