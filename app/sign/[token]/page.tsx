"use client"

import React from "react"

import { useEffect, useState, useRef } from "react"
import { useParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { CheckCircle2 } from "lucide-react"

interface SignatureRequest {
  token: string
  orderId: string
  workDayId: string
  dayIndex: number
  totalPrice: number
  phone: string
  workInfo: {
    assignedTo: string
    vehicleNumber: string
    equipmentType: string
    tonnage: string
    length?: string
    date: string
    arrivalTime: string
    location: string
    workDuration: string
    workContent: string
    price: number
    paymentType: string
  }
  createdAt: string
  status: "pending" | "completed"
}

export default function SignaturePage() {
  const params = useParams()
  const token = params.token as string
  
  const [signatureRequest, setSignatureRequest] = useState<SignatureRequest | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [signatureData, setSignatureData] = useState<string | null>(null)
  const [payerInfo, setPayerInfo] = useState({ companyName: "", phone: "" })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isCompleted, setIsCompleted] = useState(false)
  
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [isDrawing, setIsDrawing] = useState(false)

  // 서명 요청 데이터 로드
  useEffect(() => {
    const loadSignatureRequest = () => {
      try {
        const requests = JSON.parse(localStorage.getItem("remoteSignatureRequests") || "[]")
        const request = requests.find((r: SignatureRequest) => r.token === token)
        
        if (!request) {
          setError("유효하지 않은 서명 요청입니다.")
          setLoading(false)
          return
        }
        
        if (request.status === "completed") {
          setIsCompleted(true)
          setSignatureRequest(request)
          setLoading(false)
          return
        }
        
        setSignatureRequest(request)
        setLoading(false)
      } catch (e) {
        setError("서명 요청을 불러오는 중 오류가 발생했습니다.")
        setLoading(false)
      }
    }
    
    loadSignatureRequest()
  }, [token])

  // 캔버스 초기화
  useEffect(() => {
    if (!loading && signatureRequest && !isCompleted) {
      const timer = setTimeout(() => {
        initCanvas()
      }, 100)
      return () => clearTimeout(timer)
    }
  }, [loading, signatureRequest, isCompleted])

  const initCanvas = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    
    const rect = canvas.getBoundingClientRect()
    canvas.width = rect.width * 2
    canvas.height = rect.height * 2
    ctx.scale(2, 2)
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.strokeStyle = "#000"
    ctx.lineWidth = 2
    ctx.fillStyle = "#fff"
    ctx.fillRect(0, 0, rect.width, rect.height)
  }

  const clearCanvas = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    
    const rect = canvas.getBoundingClientRect()
    ctx.fillStyle = "#fff"
    ctx.fillRect(0, 0, rect.width, rect.height)
    setSignatureData(null)
  }

  const getCoordinates = (e: React.TouchEvent | React.MouseEvent) => {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    
    const rect = canvas.getBoundingClientRect()
    
    if ("touches" in e) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top
      }
    } else {
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      }
    }
  }

  const startDrawing = (e: React.TouchEvent | React.MouseEvent) => {
    e.preventDefault()
    const canvas = canvasRef.current
    if (!canvas) return
    
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    
    const { x, y } = getCoordinates(e)
    ctx.beginPath()
    ctx.moveTo(x, y)
    setIsDrawing(true)
  }

  const draw = (e: React.TouchEvent | React.MouseEvent) => {
    e.preventDefault()
    if (!isDrawing) return
    
    const canvas = canvasRef.current
    if (!canvas) return
    
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    
    const { x, y } = getCoordinates(e)
    ctx.lineTo(x, y)
    ctx.stroke()
  }

  const endDrawing = () => {
    if (!isDrawing) return
    setIsDrawing(false)
    
    const canvas = canvasRef.current
    if (!canvas) return
    
    setSignatureData(canvas.toDataURL("image/png"))
  }

  const handleSubmit = async () => {
    if (!signatureData) {
      alert("서명을 해주세요.")
      return
    }
    
    if (!signatureRequest) return
    
    setIsSubmitting(true)
    
    try {
      // 서명 데이터 저장 (실제 서비스에서는 API 호출)
      const requests = JSON.parse(localStorage.getItem("remoteSignatureRequests") || "[]")
      const updatedRequests = requests.map((r: SignatureRequest) => {
        if (r.token === token) {
          return {
            ...r,
            status: "completed",
            signatureImage: signatureData,
            payerInfo,
            completedAt: new Date().toISOString()
          }
        }
        return r
      })
      localStorage.setItem("remoteSignatureRequests", JSON.stringify(updatedRequests))
      
      // 알림 추가 (발주자가 서명 완료했음을 알림)
      const notifications = JSON.parse(localStorage.getItem("jangbigo_notifications") || "[]")
      notifications.push({
        id: `notif-${Date.now()}`,
        type: "work_confirmation_signed",
        title: "전자작업확인서 서명 완료",
        message: `${signatureRequest.dayIndex}일차 작업확인서가 서명되었습니다.`,
        createdAt: new Date().toISOString(),
        isRead: false,
        orderId: signatureRequest.orderId,
        workConfirmationData: {
          workDayId: signatureRequest.workDayId,
          dayIndex: signatureRequest.dayIndex,
          signatureImage: signatureData,
          payerInfo,
        }
      })
      localStorage.setItem("jangbigo_notifications", JSON.stringify(notifications))
      
      setIsCompleted(true)
    } catch (e) {
      alert("서명 저장 중 오류가 발생했습니다.")
    } finally {
      setIsSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">로딩 중...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-2xl">!</span>
          </div>
          <h1 className="text-xl font-bold mb-2">오류</h1>
          <p className="text-muted-foreground">{error}</p>
        </div>
      </div>
    )
  }

  if (isCompleted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="text-center">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-12 h-12 text-green-600" />
          </div>
          <h1 className="text-xl font-bold mb-2">서명 완료</h1>
          <p className="text-muted-foreground mb-4">
            전자작업확인서 서명이 완료되었습니다.<br />
            감사합니다.
          </p>
          <p className="text-sm text-muted-foreground">
            이 페이지를 닫아도 됩니다.
          </p>
        </div>
      </div>
    )
  }

  if (!signatureRequest) return null

  const { workInfo, dayIndex, totalPrice } = signatureRequest

  return (
    <div className="min-h-screen bg-background">
      {/* 헤더 */}
      <header className="sticky top-0 bg-card border-b px-4 py-3 z-10">
        <h1 className="text-lg font-bold text-center">전자작업확인서</h1>
      </header>

      <div className="p-4 pb-32">
        {/* 작업내용 */}
        <div className="mb-6">
          <h3 className="font-semibold mb-3 border-l-4 border-primary pl-2">작업내용</h3>
          <div className="bg-muted/30 rounded-xl p-4 text-sm space-y-1">
            <p>장비정보: {workInfo.equipmentType === "sky" ? "스카이" : "사다리"}/{workInfo.tonnage || ""}{workInfo.length ? `/${workInfo.length}` : ""}</p>
            <p>작업일시: {workInfo.date} {workInfo.arrivalTime}</p>
            <p>현장주소: {workInfo.location}</p>
            <p>작업일정: {workInfo.workDuration}</p>
            <p>작업내용: {workInfo.workContent}</p>
            <p>작업금액: {(workInfo.price / 10000).toLocaleString()}만원</p>
            {workInfo.paymentType && <p>결제방법: {workInfo.paymentType}</p>}
          </div>
        </div>

        {/* 기사 정보 */}
        <div className="mb-6">
          <h3 className="font-semibold mb-3 border-l-4 border-primary pl-2">기사 정보</h3>
          <div className="bg-muted/30 rounded-xl p-4 text-sm space-y-1">
            <p>작업기사: {workInfo.assignedTo || "-"}</p>
          </div>
        </div>

        {/* 결재처 정보 (선택) */}
        <div className="mb-6">
          <h3 className="font-semibold mb-3 border-l-4 border-primary pl-2">
            결재처 정보 <span className="text-sm font-normal text-muted-foreground">(선택)</span>
          </h3>
          <div className="space-y-3">
            <Input
              placeholder="업체명(이름)"
              value={payerInfo.companyName}
              onChange={(e) => setPayerInfo(prev => ({ ...prev, companyName: e.target.value }))}
              className="h-12"
            />
            <Input
              placeholder="전화번호"
              value={payerInfo.phone}
              onChange={(e) => setPayerInfo(prev => ({ ...prev, phone: e.target.value }))}
              className="h-12"
            />
          </div>
        </div>

        {/* 서명 영역 */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold border-l-4 border-primary pl-2">서명</h3>
            <button
              onClick={clearCanvas}
              className="text-sm text-primary"
            >
              지우기
            </button>
          </div>
          <div className="border-2 border-dashed border-border rounded-xl overflow-hidden bg-white">
            <canvas
              ref={canvasRef}
              className="w-full h-48 touch-none"
              onMouseDown={startDrawing}
              onMouseMove={draw}
              onMouseUp={endDrawing}
              onMouseLeave={endDrawing}
              onTouchStart={startDrawing}
              onTouchMove={draw}
              onTouchEnd={endDrawing}
            />
            {!signatureData && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <p className="text-muted-foreground">여기에 서명해 주세요</p>
              </div>
            )}
          </div>
        </div>

        {/* 확인 문구 */}
        <p className="text-center text-sm text-primary mb-6">
          위와 같이 작업하였음을 확인함.
        </p>
      </div>

      {/* 하단 버튼 */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-card border-t">
        <Button
          className="w-full h-14 rounded-xl"
          onClick={handleSubmit}
          disabled={isSubmitting || !signatureData}
        >
          {isSubmitting ? "저장 중..." : "서명 완료"}
        </Button>
      </div>
    </div>
  )
}
