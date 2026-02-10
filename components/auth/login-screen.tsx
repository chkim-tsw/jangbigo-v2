"use client"

import { useState, useEffect, useCallback } from "react"
import { ChevronLeft, X, Shield, CheckCircle2, Phone } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useAuthStore, getKakaoAuthUrl, getNaverAuthUrl } from "@/lib/auth-store"
import { apiPost, apiGet, setToken } from "@/lib/api/client"

interface LoginScreenProps {
  onClose: () => void
  onLoginSuccess: () => void
  /** false이면 X 닫기 버튼 숨김 (profile/schedule 탭 등 비로그인 시 전체화면 용도) */
  dismissable?: boolean
}

type LoginStep = "sns" | "phone_input" | "code_verify" | "complete"

export function LoginScreen({ onClose, onLoginSuccess, dismissable = true }: LoginScreenProps) {
  const {
    isLoading,
    needsPhoneVerification,
    pendingSnsAuth,
    completePhoneVerification,
    cancelPhoneVerification,
  } = useAuthStore()

  const [step, setStep] = useState<LoginStep>("sns")
  const [error, setError] = useState<string | null>(null)

  // 전화번호 인증 상태
  const [phoneNumber, setPhoneNumber] = useState("")
  const [userName, setUserName] = useState("")
  const [verificationCode, setVerificationCode] = useState("")
  const [sentCode, setSentCode] = useState("")
  const [codeTimer, setCodeTimer] = useState(0)
  const [isVerifying, setIsVerifying] = useState(false)

  // 결과 상태
  const [resultType, setResultType] = useState<"linked" | "created" | null>(null)

  const isDev = process.env.NODE_ENV === "development"

  // 개발 환경 테스트 즉시 로그인
  const handleTestLogin = useCallback(async (provider: "kakao" | "naver") => {
    try {
      setError(null)
      const { setUser } = useAuthStore.getState()
      const data = await apiPost<{
        status: string
        token: string
        user: { id: string; name: string; role: string; profileImage: string | null }
      }>("/api/auth/test-login", { provider })

      if (data.token) {
        setToken(data.token)
        const meData = await apiGet<{ user: Parameters<typeof setUser>[0] }>("/api/auth/me")
        setUser(meData.user)
        onLoginSuccess()
      }
    } catch {
      setError("테스트 로그인에 실패했습니다.")
    }
  }, [onLoginSuccess])

  // SNS 로그인 후 전화번호 인증 필요시 자동으로 단계 전환
  useEffect(() => {
    if (needsPhoneVerification && pendingSnsAuth) {
      setStep("phone_input")
      if (pendingSnsAuth.name && pendingSnsAuth.name !== "카카오사용자" && pendingSnsAuth.name !== "네이버사용자") {
        setUserName(pendingSnsAuth.name)
      }
    }
  }, [needsPhoneVerification, pendingSnsAuth])

  // 인증번호 타이머
  useEffect(() => {
    if (codeTimer <= 0) return
    const interval = setInterval(() => {
      setCodeTimer(prev => {
        if (prev <= 1) {
          clearInterval(interval)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [codeTimer])

  // SNS 로그인 처리 - now redirects to OAuth provider URL
  // The actual loginWithSns(provider, code, redirectUri) call happens in the OAuth callback page
  const handleSnsLogin = useCallback((provider: "kakao" | "naver") => {
    try {
      setError(null)
      const authUrl = provider === "kakao" ? getKakaoAuthUrl() : getNaverAuthUrl()
      // Redirect to OAuth provider - the callback page will handle loginWithSns
      window.location.href = authUrl
    } catch {
      setError(`${provider === "kakao" ? "카카오" : "네이버"} 로그인에 실패했습니다.`)
    }
  }, [])

  // 전화번호 포맷팅
  const formatPhoneNumber = (value: string) => {
    const numbers = value.replace(/[^0-9]/g, "")
    if (numbers.length <= 3) return numbers
    if (numbers.length <= 7) return `${numbers.slice(0, 3)}-${numbers.slice(3)}`
    return `${numbers.slice(0, 3)}-${numbers.slice(3, 7)}-${numbers.slice(7, 11)}`
  }

  // 인증번호 발송
  const handleSendCode = () => {
    const numbers = phoneNumber.replace(/[^0-9]/g, "")
    if (numbers.length < 10) {
      setError("올바른 전화번호를 입력해주세요.")
      return
    }

    // 6자리 인증번호 생성 (시뮬레이션)
    const code = String(Math.floor(100000 + Math.random() * 900000))
    setSentCode(code)
    setCodeTimer(180) // 3분
    setError(null)
    setStep("code_verify")

    // 개발용: 콘솔에 인증번호 출력
    console.log(`[v0] 인증번호: ${code} (전화번호: ${phoneNumber})`)
  }

  // 인증번호 확인
  const handleVerifyCode = async () => {
    if (verificationCode !== sentCode) {
      setError("인증번호가 일치하지 않습니다.")
      return
    }

    setIsVerifying(true)
    setError(null)

    try {
      // 전화번호 인증 완료 -> 회원 연결 또는 생성 (now async)
      const result = await completePhoneVerification(phoneNumber, userName || undefined)
      setResultType(result)
      setStep("complete")
    } catch {
      setError("전화번호 인증에 실패했습니다.")
    } finally {
      setIsVerifying(false)
    }
  }

  // 뒤로 가기
  const handleBack = () => {
    if (step === "code_verify") {
      setStep("phone_input")
      setVerificationCode("")
      setError(null)
    } else if (step === "phone_input") {
      cancelPhoneVerification()
      setStep("sns")
      setPhoneNumber("")
      setUserName("")
      setError(null)
    } else if (dismissable) {
      onClose()
    }
  }

  // 완료 후 로그인 진입
  const handleComplete = () => {
    onLoginSuccess()
  }

  const timerText = codeTimer > 0
    ? `${Math.floor(codeTimer / 60)}:${String(codeTimer % 60).padStart(2, "0")}`
    : "만료됨"

  return (
    <div className="fixed inset-0 z-[60] bg-background flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-border">
        <button onClick={handleBack} className="p-2 -ml-2">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h1 className="text-lg font-semibold">
          {step === "sns" && "로그인"}
          {step === "phone_input" && "전화번호 인증"}
          {step === "code_verify" && "인증번호 확인"}
          {step === "complete" && "인증 완료"}
        </h1>
        {dismissable ? (
          <button onClick={onClose} className="p-2 -mr-2">
            <X className="w-6 h-6" />
          </button>
        ) : (
          <div className="w-10" />
        )}
      </div>

      {/* Step 1: SNS 로그인 선택 */}
      {step === "sns" && (
        <div className="flex-1 flex flex-col items-center justify-center p-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-primary mb-2">장비GO</h2>
            <p className="text-muted-foreground">장비 플랫폼 서비스</p>
          </div>

          <div className="w-full max-w-sm space-y-3">
            {/* Kakao Login */}
            <button
              className="w-full h-14 rounded-xl text-base font-medium relative flex items-center justify-center disabled:opacity-50"
              style={{ backgroundColor: "#FEE500", color: "#000000" }}
              onClick={() => handleSnsLogin("kakao")}
              disabled={isLoading}
            >
              <svg className="absolute left-5 w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 3C6.48 3 2 6.48 2 10.8c0 2.76 1.8 5.18 4.5 6.54-.2.72-.72 2.62-.82 3.02-.14.5.18.5.38.36.16-.1 2.52-1.72 3.54-2.42.46.06.92.1 1.4.1 5.52 0 10-3.48 10-7.8S17.52 3 12 3z" />
              </svg>
              {isLoading ? "로그인 중..." : "카카오로 시작하기"}
            </button>

            {/* Naver Login */}
            <button
              className="w-full h-14 rounded-xl text-base font-medium relative flex items-center justify-center disabled:opacity-50"
              style={{ backgroundColor: "#03C75A", color: "#FFFFFF" }}
              onClick={() => handleSnsLogin("naver")}
              disabled={isLoading}
            >
              <span className="absolute left-5 text-lg font-bold bg-white text-[#03C75A] rounded px-1.5 py-0.5">N</span>
              {isLoading ? "로그인 중..." : "네이버로 시작하기"}
            </button>
          </div>

          {error && <p className="text-destructive text-sm mt-4">{error}</p>}

          {isDev && (
            <div className="w-full max-w-sm mt-6">
              <div className="relative mb-3">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="bg-background px-2 text-muted-foreground">개발 테스트 즉시 로그인</span>
                </div>
              </div>
              <div className="space-y-2">
                <button
                  className="w-full h-11 rounded-xl text-sm font-medium border-2 border-dashed border-amber-400 bg-amber-50 text-amber-800 hover:bg-amber-100 transition-colors"
                  onClick={() => handleTestLogin("kakao")}
                >
                  [DEV] 카카오 테스트 계정 즉시 로그인
                </button>
                <button
                  className="w-full h-11 rounded-xl text-sm font-medium border-2 border-dashed border-emerald-400 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 transition-colors"
                  onClick={() => handleTestLogin("naver")}
                >
                  [DEV] 네이버 테스트 계정 즉시 로그인
                </button>
              </div>
            </div>
          )}

          <div className="mt-8 text-center">
            <p className="text-sm text-primary">
              SNS 계정으로 간편하게 로그인하세요
            </p>
            <p className="text-sm text-primary mt-1">
              처음 로그인하시면 전화번호 인증 후 자동 가입됩니다
            </p>
          </div>
        </div>
      )}

      {/* Step 2: 전화번호 입력 */}
      {step === "phone_input" && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-6">
            {/* SNS 연결 정보 */}
            {pendingSnsAuth && (
              <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/50 mb-6">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                  pendingSnsAuth.provider === "kakao" ? "bg-[#FEE500]" : "bg-[#03C75A]"
                }`}>
                  {pendingSnsAuth.provider === "kakao" ? (
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="#000">
                      <path d="M12 3C6.48 3 2 6.48 2 10.8c0 2.76 1.8 5.18 4.5 6.54-.2.72-.72 2.62-.82 3.02-.14.5.18.5.38.36.16-.1 2.52-1.72 3.54-2.42.46.06.92.1 1.4.1 5.52 0 10-3.48 10-7.8S17.52 3 12 3z" />
                    </svg>
                  ) : (
                    <span className="text-sm font-bold text-white">N</span>
                  )}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium">
                    {pendingSnsAuth.provider === "kakao" ? "카카오" : "네이버"} 계정으로 인증됨
                  </p>
                  <p className="text-xs text-muted-foreground">
                    전화번호 인증으로 회원 확인이 필요합니다
                  </p>
                </div>
                <Shield className="w-5 h-5 text-primary" />
              </div>
            )}

            <div className="flex items-center gap-2 mb-2">
              <Phone className="w-5 h-5 text-primary" />
              <h3 className="text-lg font-semibold">전화번호 인증</h3>
            </div>
            <p className="text-sm text-muted-foreground mb-6">
              가입하신 전화번호를 입력해주세요.<br />
              기존 회원이시면 동일 계정으로 연결됩니다.
            </p>

            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-1.5 block">이름</label>
                <Input
                  type="text"
                  placeholder="이름을 입력하세요"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  className="h-12 text-base"
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1.5 block">전화번호</label>
                <Input
                  type="tel"
                  placeholder="010-0000-0000"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(formatPhoneNumber(e.target.value))}
                  maxLength={13}
                  className="h-12 text-base"
                />
              </div>
            </div>

            {error && <p className="text-destructive text-sm mt-3">{error}</p>}
          </div>

          <div className="shrink-0 p-6 pt-3 pb-[max(env(safe-area-inset-bottom),24px)] border-t border-border">
            <Button
              className="w-full h-14 text-base rounded-xl"
              onClick={handleSendCode}
              disabled={phoneNumber.replace(/[^0-9]/g, "").length < 10}
            >
              인증번호 받기
            </Button>
          </div>
        </div>
      )}

      {/* Step 3: 인증번호 확인 */}
      {step === "code_verify" && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-6">
            <h3 className="text-lg font-semibold mb-2">인증번호를 입력하세요</h3>
            <p className="text-sm text-muted-foreground mb-6">
              <span className="font-medium text-foreground">{phoneNumber}</span>
              {' '}으로 발송된 6자리 인증번호를 입력해주세요.
            </p>

            {/* 개발용 인증번호 표시 */}
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-4">
              <p className="text-xs text-amber-700">
                [개발모드] 인증번호: <span className="font-bold text-base">{sentCode}</span>
              </p>
            </div>

            <div className="relative">
              <Input
                type="text"
                inputMode="numeric"
                placeholder="인증번호 6자리"
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
                maxLength={6}
                className="h-14 text-center text-2xl tracking-[0.5em] font-mono"
              />
              <span className={`absolute right-3 top-1/2 -translate-y-1/2 text-sm font-medium ${
                codeTimer > 30 ? "text-primary" : codeTimer > 0 ? "text-destructive" : "text-muted-foreground"
              }`}>
                {timerText}
              </span>
            </div>

            {error && <p className="text-destructive text-sm mt-3">{error}</p>}

            <button
              className="text-sm text-primary underline mt-4 self-start"
              onClick={handleSendCode}
              disabled={codeTimer > 150}
            >
              인증번호 재발송
            </button>
          </div>

          <div className="shrink-0 p-6 pt-3 pb-[max(env(safe-area-inset-bottom),24px)] border-t border-border">
            <Button
              className="w-full h-14 text-base rounded-xl"
              onClick={handleVerifyCode}
              disabled={verificationCode.length !== 6 || codeTimer <= 0 || isVerifying}
            >
              {isVerifying ? "확인 중..." : "확인"}
            </Button>
          </div>
        </div>
      )}

      {/* Step 4: 완료 */}
      {step === "complete" && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 flex flex-col items-center justify-center p-6">
            <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mb-6">
              <CheckCircle2 className="w-9 h-9 text-green-600" />
            </div>

            <h3 className="text-xl font-bold mb-2">
              {resultType === "linked" ? "기존 계정 연결 완료" : "회원가입 완료"}
            </h3>
            <p className="text-sm text-muted-foreground text-center mb-2">
              {resultType === "linked"
                ? `${pendingSnsAuth?.provider === "kakao" ? "카카오" : "네이버"} 계정이 기존 회원 정보에 연결되었습니다.`
                : "새 회원으로 가입이 완료되었습니다."
              }
            </p>
            <p className="text-sm text-muted-foreground text-center">
              {phoneNumber}
            </p>

            {resultType === "linked" && (
              <div className="bg-primary/5 rounded-xl p-4 mt-4 w-full max-w-xs text-center">
                <p className="text-xs text-muted-foreground">
                  동일 전화번호로 등록된 기존 계정에<br />
                  {pendingSnsAuth?.provider === "kakao" ? "카카오" : "네이버"} 로그인이 추가되었습니다.
                </p>
              </div>
            )}
          </div>

          <div className="shrink-0 p-6 pt-3 pb-[max(env(safe-area-inset-bottom),24px)] border-t border-border">
            <Button
              className="w-full h-14 text-base rounded-xl"
              onClick={handleComplete}
            >
              시작하기
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
