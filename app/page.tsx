"use client"

import { useState, useRef, useEffect } from "react"
import { BottomNavigation } from "@/components/bottom-navigation"
import { HomeTab } from "@/components/home/home-tab"
import { ScheduleTab } from "@/components/schedule/schedule-tab"
import { OrderTab } from "@/components/order/order-tab"
import { CommunityTab } from "@/components/community/community-tab"
import { ProfileTab } from "@/components/profile/profile-tab"
import { Button } from "@/components/ui/button"
import { X } from "lucide-react"
import { showLoadingFor } from "@/lib/loading-store"
import { useAuthStore } from "@/lib/auth-store"
import { useOrderStore } from "@/lib/order-store"
import { useCashStore } from "@/lib/cash-store"
import { useGpsTracker } from "@/hooks/use-gps-tracker"

type TabType = "home" | "schedule" | "order" | "community" | "profile"

// 임시저장 확인 모달 컴포넌트
function LeaveConfirmModal({
  open,
  onClose,
  onSaveAndLeave,
  onLeaveWithoutSave,
}: {
  open: boolean
  onClose: () => void
  onSaveAndLeave: () => void
  onLeaveWithoutSave: () => void
}) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-card rounded-2xl w-[90%] max-w-sm mx-auto shadow-xl">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full hover:bg-muted transition-colors"
        >
          <X className="w-5 h-5 text-muted-foreground" />
        </button>
        <div className="px-6 pt-8 pb-6 text-center">
          <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-8 h-8 text-primary"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h3 className="text-xl font-bold text-foreground mb-2">발주 작성 중</h3>
          <p className="text-muted-foreground mb-6">
            작성 중인 발주가 있습니다.<br />
            임시저장 하시겠습니까?
          </p>
          <div className="flex flex-col gap-2">
            <Button 
              className="w-full h-12 text-base font-semibold rounded-xl" 
              onClick={onSaveAndLeave}
            >
              임시저장 후 이동
            </Button>
            <Button 
              variant="outline" 
              className="w-full h-12 text-base font-semibold rounded-xl bg-transparent" 
              onClick={onLeaveWithoutSave}
            >
              저장하지 않고 이동
            </Button>
            <Button 
              variant="ghost" 
              className="w-full h-10 text-sm text-muted-foreground" 
              onClick={onClose}
            >
              계속 작성하기
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  // 백그라운드 GPS 트래킹 (앱 시작 시 위치 조회 & 저장)
  useGpsTracker()

  const [activeTab, setActiveTab] = useState<TabType>("home")
  const [resetKey, setResetKey] = useState(0)
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false)
  const [pendingTab, setPendingTab] = useState<TabType | null>(null)
  const [hideGNB, setHideGNB] = useState(false)
  const [isOrderInProgress, setIsOrderInProgress] = useState(false)
  const orderTabRef = useRef<{ hasUnsavedChanges: () => boolean; saveDraft: () => void } | null>(null)
  const [showLoginRequired, setShowLoginRequired] = useState(false)
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn)
  const authUser = useAuthStore((state) => state.user)
  const syncCashFromStore = useOrderStore((state) => state.syncCashFromStore)
  const initializeUserCash = useCashStore((state) => state.initializeUserCash)
  const userCash = useCashStore((state) => state.userCash)
  
  // 로그인한 사용자의 캐시 스토어 초기화
  useEffect(() => {
    if (isLoggedIn && authUser) {
      // 현재 캐시가 없거나, 다른 사용자의 캐시인 경우 재초기화
      if (!userCash || userCash.userId !== authUser.id) {
        initializeUserCash(authUser.id)
      }
      syncCashFromStore()
    }
  }, [isLoggedIn, authUser, userCash, initializeUserCash, syncCashFromStore])

  // sessionStorage의 orderInProgress 변화를 감지하여 상태 동기화
  useEffect(() => {
    const checkProgress = () => {
      const inProgress = sessionStorage.getItem("orderInProgress") === "true"
      setIsOrderInProgress(inProgress)
    }
    checkProgress()
    
    // storage 이벤트 및 커스텀 이벤트로 동기화
    const handleStorageChange = () => checkProgress()
    window.addEventListener("orderProgressChanged", handleStorageChange)
    
    // 주기적 체크 (sessionStorage는 storage 이벤트를 발생시키지 않으므로)
    const interval = setInterval(checkProgress, 500)
    
    return () => {
      window.removeEventListener("orderProgressChanged", handleStorageChange)
      clearInterval(interval)
    }
  }, [activeTab])

  const handleNavigate = (tab: string) => {
    setActiveTab(tab as TabType)
  }

  const handleTabChange = (tab: TabType) => {
    // 발주하기 탭으로 이동 시 로그인 체크
    if (tab === "order" && !isLoggedIn) {
      setShowLoginRequired(true)
      return
    }
    
    // 발주 탭에서 다른 탭으로 이동할 때 체크
    if (activeTab === "order" && tab !== "order") {
      // 작성 중인 내용이 있는지 확인 (localStorage 체크)
      const hasOrderInProgress = checkOrderInProgress()
      
      if (hasOrderInProgress) {
        setPendingTab(tab)
        setShowLeaveConfirm(true)
        return
      }
    }
    
    // 발주 진행 중일 때 발주하기 탭을 다시 누르면 무시 (새 발주로 초기화 방지)
    if (activeTab === "order" && tab === "order") {
      const hasOrderInProgress = checkOrderInProgress()
      if (hasOrderInProgress) {
        return // 발주 진행 중이면 클릭 무시
      }
    }
    
    // 탭 전환 시 로딩 표시
    if (activeTab !== tab) {
      showLoadingFor(300)
    }
    setActiveTab(tab)
  }

  const checkOrderInProgress = () => {
    // 임시저장 데이터가 아닌, 현재 작성 중인 데이터가 있는지 확인
    // orderInProgress 플래그로 체크
    const inProgress = sessionStorage.getItem("orderInProgress")
    return inProgress === "true"
  }

  const handleSaveAndLeave = () => {
    // 현재 발주 데이터를 임시저장
    // OrderTab에서 saveDraft 이벤트 트리거
    window.dispatchEvent(new CustomEvent("saveDraftAndLeave"))
    
    setShowLeaveConfirm(false)
    sessionStorage.removeItem("orderInProgress")
    setIsOrderInProgress(false)
    if (pendingTab) {
      setActiveTab(pendingTab)
      setPendingTab(null)
    }
  }

  const handleLeaveWithoutSave = () => {
    setShowLeaveConfirm(false)
    sessionStorage.removeItem("orderInProgress")
    setIsOrderInProgress(false)
    // 임시저장 데이터도 삭제
    localStorage.removeItem("orderDraft")
    if (pendingTab) {
      setActiveTab(pendingTab)
      setResetKey(prev => prev + 1)
      setPendingTab(null)
    }
  }

  const handleResetTab = (tab: TabType) => {
    // 발주하기 탭이나 내작업 탭을 누르면 항상 첫 화면(목록)으로 리셋
    if (tab === "order" || tab === "schedule") {
      showLoadingFor(300)
      setResetKey(prev => prev + 1)
    }
  }

  return (
    <div className="min-h-screen bg-background max-w-lg mx-auto relative">
      <main className="h-screen overflow-hidden">
        {activeTab === "home" && (
          <HomeTab 
            key={`home-${resetKey}`} 
            onNavigate={handleNavigate} 
          />
        )}
        {activeTab === "schedule" && (
          <ScheduleTab 
            key={`schedule-${resetKey}`} 
            onDetailViewChange={setHideGNB} 
            onNavigateToCharge={() => {
              setActiveTab("profile")
              // ProfileTab에서 충전 화면을 열도록 이벤트 전달
              setTimeout(() => {
                window.dispatchEvent(new CustomEvent("openCashPointCharge"))
              }, 100)
            }}
          />
        )}
        {activeTab === "order" && <OrderTab key={`order-${resetKey}`} onNavigate={handleNavigate} />}
        {activeTab === "community" && <CommunityTab key={`community-${resetKey}`} />}
        {activeTab === "profile" && <ProfileTab key={`profile-${resetKey}`} />}
      </main>

      {!hideGNB && (
        <BottomNavigation 
          activeTab={activeTab} 
          onTabChange={handleTabChange} 
          onResetTab={handleResetTab}
          disabledTabs={isOrderInProgress && activeTab === "order" ? ["order"] : []}
        />
      )}
      
      <LeaveConfirmModal
        open={showLeaveConfirm}
        onClose={() => {
          setShowLeaveConfirm(false)
          setPendingTab(null)
        }}
        onSaveAndLeave={handleSaveAndLeave}
        onLeaveWithoutSave={handleLeaveWithoutSave}
      />
      
      {/* 로그인 필요 모달 */}
      {showLoginRequired && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-card rounded-2xl p-6 mx-4 max-w-sm w-full shadow-xl">
            <div className="flex justify-end">
              <button onClick={() => setShowLoginRequired(false)} className="text-muted-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-center py-4">
              <h3 className="text-lg font-bold text-foreground mb-2">로그인이 필요합니다</h3>
              <p className="text-sm text-muted-foreground mb-6">
                발주하기 기능을 이용하려면 로그인이 필요합니다.
              </p>
              <Button
                className="w-full"
                onClick={() => {
                  setShowLoginRequired(false)
                  setActiveTab("profile")
                }}
              >
                로그인 하러 가기
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
