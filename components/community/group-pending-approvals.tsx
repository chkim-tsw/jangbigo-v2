"use client"

import React from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { ChevronLeft, UserPlus } from "lucide-react"
import { useGroupJoinRequests, useGroupActions } from "@/hooks/use-groups"
interface Group { id: string; name: string }

interface GroupPendingApprovalsProps {
  group: Group
  onBack: () => void
}

export function GroupPendingApprovals({ group, onBack }: GroupPendingApprovalsProps) {
  const { joinRequests, mutate } = useGroupJoinRequests(group.id)
  const { processJoinRequest } = useGroupActions()

  const pendingRequests = joinRequests.filter((r) => r.status === "pending")

  return (
    <div className="flex flex-col h-full bg-background">
      <header className="flex items-center gap-3 px-4 py-3 bg-card border-b border-border">
        <button onClick={onBack} className="text-xl">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h1 className="font-semibold text-lg">가입 승인 대기</h1>
        {pendingRequests.length > 0 && (
          <span className="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
            {pendingRequests.length}
          </span>
        )}
      </header>

      <div className="flex-1 overflow-y-auto p-4 pb-24">
        {pendingRequests.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
            <UserPlus className="w-12 h-12 mb-2 opacity-50" />
            <p>대기 중인 가입 신청이 없습니다.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {pendingRequests.map((request) => (
              <Card key={request.id} className="p-4">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="font-semibold">{request.memberName}</p>
                    <p className="text-sm text-muted-foreground">{request.phone}</p>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {new Date(request.createdAt).toLocaleDateString("ko-KR")}
                  </span>
                </div>

                <div className="space-y-1.5 mb-3">
                  {request.message && (
                    <div className="text-sm mt-2 p-2 bg-muted/50 rounded">
                      <span className="text-muted-foreground">가입 인사: </span>
                      {request.message}
                    </div>
                  )}
                </div>

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="flex-1 bg-transparent"
                    onClick={async () => {
                      await processJoinRequest(group.id, request.id, "reject")
                      mutate()
                      alert(`${request.memberName}님의 가입 신청이 거절되었습니다.`)
                    }}
                  >
                    거절
                  </Button>
                  <Button
                    className="flex-1"
                    onClick={async () => {
                      await processJoinRequest(group.id, request.id, "approve")
                      mutate()
                      alert(`${request.memberName}님의 가입이 승인되었습니다.`)
                    }}
                  >
                    승인
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
