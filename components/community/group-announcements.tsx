"use client"

import React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Card } from "@/components/ui/card"
import { ChevronLeft, ChevronRight, Pin, Trash2, Edit, PenSquare, X } from "lucide-react"
import { useGroupAnnouncements, useGroupActions } from "@/hooks/use-groups"
interface Group { id: string; name: string }

interface GroupAnnouncementsProps {
  group: Group
  onBack: () => void
}

export function GroupAnnouncements({ group, onBack }: GroupAnnouncementsProps) {
  const { announcements: allAnnouncements, mutate } = useGroupAnnouncements(group.id)
  const { createAnnouncement, deleteAnnouncement, updateAnnouncement } = useGroupActions()

  const groupAnnouncements = allAnnouncements
  const pinnedAnnouncements = groupAnnouncements.filter((a) => a.isPinned)
  const regularAnnouncements = groupAnnouncements.filter((a) => !a.isPinned)
  const sortedAnnouncements = [...pinnedAnnouncements, ...regularAnnouncements]

  const [expandedId, setExpandedId] = React.useState<string | null>(null)
  const [showCreate, setShowCreate] = React.useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = React.useState<string | null>(null)
  const [newTitle, setNewTitle] = React.useState("")
  const [newContent, setNewContent] = React.useState("")

  const isAdmin = true // TODO: 방장/운영자 확인 로직

  const handleCreate = async () => {
    if (!newTitle.trim()) return
    await createAnnouncement(group.id, {
      authorId: "user-001",
      authorName: "나",
      title: newTitle.trim(),
      content: newContent,
      isPinned: false,
    })
    mutate()
    setNewTitle("")
    setNewContent("")
    setShowCreate(false)
  }

  const handleDelete = async (id: string) => {
    await deleteAnnouncement(group.id, id)
    mutate()
    setShowDeleteConfirm(null)
  }

  const handleTogglePin = async (announcement: { id: string; isPinned: boolean }) => {
    await updateAnnouncement(group.id, announcement.id, { isPinned: !announcement.isPinned })
    mutate()
  }

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr)
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <header className="flex items-center gap-3 px-4 py-3 bg-card border-b border-border">
        <button onClick={onBack} className="text-xl">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h1 className="font-semibold text-lg">카페 공지사항</h1>
      </header>

      <div className="flex-1 overflow-y-auto pb-24">
        {sortedAnnouncements.length > 0 ? (
          <div className="divide-y divide-border">
            {sortedAnnouncements.map((announcement) => (
              <div key={announcement.id} className="bg-card">
                <button
                  onClick={() => setExpandedId(expandedId === announcement.id ? null : announcement.id)}
                  className="w-full px-4 py-4 flex items-start gap-3 text-left"
                >
                  {announcement.isPinned && <Pin className="w-4 h-4 text-red-500 mt-1 shrink-0" />}
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium text-foreground">{announcement.title}</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      {announcement.authorName} · {formatDate(announcement.createdAt)}
                    </p>
                  </div>
                  <ChevronRight
                    className={`w-5 h-5 text-muted-foreground transition-transform ${expandedId === announcement.id ? "rotate-90" : ""}`}
                  />
                </button>

                {expandedId === announcement.id && (
                  <div className="px-4 pb-4 pt-0">
                    <div className="bg-muted/50 rounded-lg p-4">
                      <p className="text-sm text-foreground whitespace-pre-wrap">
                        {announcement.content || "내용이 없습니다."}
                      </p>
                      {isAdmin && (
                        <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-border">
                          <Button
                            variant="outline"
                            size="sm"
                            className="bg-transparent"
                            onClick={() => setShowDeleteConfirm(announcement.id)}
                          >
                            <Trash2 className="w-4 h-4 mr-1" />
                            삭제
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="bg-transparent"
                            onClick={() => handleTogglePin(announcement)}
                          >
                            <Pin className="w-4 h-4 mr-1" />
                            {announcement.isPinned ? "고정 해제" : "고정"}
                          </Button>
                          <Button variant="outline" size="sm" className="bg-transparent">
                            <Edit className="w-4 h-4 mr-1" />
                            수정
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center text-muted-foreground">등록된 공지사항이 없습니다.</div>
        )}
      </div>

      {isAdmin && (
        <button
          onClick={() => setShowCreate(true)}
          className="fixed bottom-24 right-4 flex items-center gap-2 px-4 py-3 bg-primary text-primary-foreground rounded-full shadow-lg"
        >
          <PenSquare className="w-5 h-5" />
          <span className="font-medium">공지 등록</span>
        </button>
      )}

      {/* 공지 작성 모달 */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end">
          <div className="w-full bg-card rounded-t-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between p-4 border-b border-border">
              <button onClick={() => setShowCreate(false)}>
                <X className="w-6 h-6" />
              </button>
              <h2 className="font-semibold">공지 등록</h2>
              <Button size="sm" onClick={handleCreate} disabled={!newTitle.trim()}>
                등록
              </Button>
            </div>
            <div className="p-4 space-y-4">
              <Input
                placeholder="공지사항 제목을 입력하세요"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
              />
              <Textarea
                placeholder="공지사항 내용을 입력하세요"
                rows={8}
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
              />
            </div>
          </div>
        </div>
      )}

      {/* 삭제 확인 모달 */}
      {showDeleteConfirm !== null && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <Card className="w-full max-w-sm p-6">
            <p className="text-center mb-6">삭제하시겠습니까?</p>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1 bg-transparent" onClick={() => setShowDeleteConfirm(null)}>
                취소
              </Button>
              <Button className="flex-1" onClick={() => handleDelete(showDeleteConfirm)}>
                확인
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}
