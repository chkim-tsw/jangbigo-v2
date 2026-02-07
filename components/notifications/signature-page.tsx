"use client"

import React from "react"

import { useState } from "react"
import { ChevronLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

export interface WorkData {
  id: string
  operator: string
  vehicleNumber: string
  equipment: string
  workDate: string
  address: string
  schedule: string
  workType: string
  amount: number
  clientName?: string
  clientPhone?: string
}

interface SignaturePageProps {
  work: WorkData
  onClose: () => void
  onComplete: (data: {
    clientName: string
    clientPhone: string
    signatureImage: string
  }) => void
}

export function SignaturePage({ work, onClose, onComplete }: SignaturePageProps) {
  const [signatureCanvas, setSignatureCanvas] = useState<HTMLCanvasElement | null>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [formData, setFormData] = useState({
    clientName: work.clientName || "",
    clientPhone: work.clientPhone || "",
  })

  const canvasRef = (canvas: HTMLCanvasElement | null) => {
    if (canvas && !signatureCanvas) {
      setSignatureCanvas(canvas)
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.strokeStyle = '#000000'
        ctx.lineWidth = 2
        ctx.lineCap = 'round'
      }
    }
  }

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    setIsDrawing(true)
    const canvas = signatureCanvas
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    
    const rect = canvas.getBoundingClientRect()
    const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left
    const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top
    ctx.beginPath()
    ctx.moveTo(x, y)
  }

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !signatureCanvas) return
    const ctx = signatureCanvas.getContext('2d')
    if (!ctx) return
    
    const rect = signatureCanvas.getBoundingClientRect()
    const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left
    const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top
    ctx.lineTo(x, y)
    ctx.stroke()
  }

  const stopDrawing = () => {
    setIsDrawing(false)
  }

  const clearSignature = () => {
    if (!signatureCanvas) return
    const ctx = signatureCanvas.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, signatureCanvas.width, signatureCanvas.height)
  }

  const handleSubmit = () => {
    const signatureImage = signatureCanvas?.toDataURL() || ""
    onComplete({
      clientName: formData.clientName,
      clientPhone: formData.clientPhone,
      signatureImage,
    })
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <header className="flex items-center gap-3 px-4 py-3 bg-card border-b border-border">
        <button onClick={onClose}>
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h1 className="font-semibold text-lg">작업확인서 서명하기</h1>
      </header>

      <div className="flex-1 overflow-y-auto pb-24">
        <div className="p-4 space-y-6">
          {/* 작업내용 */}
          <div>
            <h3 className="font-semibold mb-3">작업내용</h3>
            <Card className="p-4 text-sm space-y-1">
              <p>작업기사: {work.operator}</p>
              <p>차량번호: {work.vehicleNumber}</p>
              <p>장비정보: {work.equipment}</p>
              <p>작업일시: {work.workDate}</p>
              <p>현장주소: {work.address}</p>
              <p>작업일정: {work.schedule}</p>
              <p>작업내용: {work.workType}</p>
              <p>작업금액: {(work.amount / 10000).toLocaleString()}만원</p>
            </Card>
          </div>

          {/* 결재처 정보 */}
          <div>
            <h3 className="font-semibold mb-3">결재처 정보</h3>
            <div className="space-y-3">
              <Input
                placeholder="업체명(이름)"
                value={formData.clientName}
                onChange={(e) => setFormData({
                  ...formData,
                  clientName: e.target.value
                })}
              />
              <Input
                placeholder="전화번호"
                value={formData.clientPhone}
                onChange={(e) => setFormData({
                  ...formData,
                  clientPhone: e.target.value
                })}
              />
            </div>
          </div>

          {/* 서명 */}
          <div>
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-semibold">서명</h3>
              <button 
                onClick={clearSignature}
                className="text-sm text-primary"
              >
                지우기
              </button>
            </div>
            <div className="border border-border rounded-lg overflow-hidden bg-white">
              <canvas
                ref={canvasRef}
                width={320}
                height={150}
                className="w-full touch-none"
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={startDrawing}
                onTouchMove={draw}
                onTouchEnd={stopDrawing}
              />
              <p className="text-center text-sm text-muted-foreground py-2 border-t border-border">
                여기에 서명해 주세요
              </p>
            </div>
          </div>

          <p className="text-center text-sm">위와 같이 작업하였음을 확인함.</p>

          {/* 버튼 */}
          <div className="flex gap-3 pt-4">
            <Button 
              variant="outline" 
              className="flex-1 bg-transparent"
              onClick={onClose}
            >
              취소
            </Button>
            <Button
              className="flex-1"
              disabled={!formData.clientName || !formData.clientPhone}
              onClick={handleSubmit}
            >
              확인
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
