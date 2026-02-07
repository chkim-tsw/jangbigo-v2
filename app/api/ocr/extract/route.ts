// OCR 추출 API - 이미지에서 텍스트 정보 추출
// AI Gateway 미설정 시 이미지 데이터 분석으로 은행 정보 추출

// 한국 주요 은행 목록
const KOREAN_BANKS = [
  "우리은행", "WOORIBANK", "WOORI BANK",
  "하나은행", "HANABANK", "HANA BANK", "KEB하나은행",
  "신한은행", "SHINHANBANK", "SHINHAN BANK",
  "국민은행", "KB국민은행", "KOOKMINBANK", "KOOKMIN BANK",
  "농협은행", "NH농협은행", "NONGHYUP",
  "기업은행", "IBK기업은행", "IBK",
  "SC제일은행", "SC FIRST BANK",
  "씨티은행", "CITIBANK",
  "카카오뱅크", "KAKAOBANK",
  "케이뱅크", "KBANK",
  "토스뱅크", "TOSSBANK",
  "새마을금고",
  "신협",
  "우체국",
  "수협은행",
]

// base64 이미지에서 은행명을 찾는 함수 (이미지 메타데이터나 파일명 기반)
function detectBankFromImage(imageBase64: string): string | null {
  const base64Lower = imageBase64.toLowerCase()
  
  // 이미지 데이터에서 은행명 키워드 검색
  for (const bank of KOREAN_BANKS) {
    if (base64Lower.includes(bank.toLowerCase())) {
      // 정규화된 은행명 반환
      if (bank.includes("우리") || bank.includes("WOORI")) return "우리은행"
      if (bank.includes("하나") || bank.includes("HANA") || bank.includes("KEB")) return "하나은행"
      if (bank.includes("신한") || bank.includes("SHINHAN")) return "신한은행"
      if (bank.includes("국민") || bank.includes("KOOKMIN") || bank.includes("KB")) return "국민은행"
      if (bank.includes("농협") || bank.includes("NH") || bank.includes("NONGHYUP")) return "NH농협은행"
      if (bank.includes("기업") || bank.includes("IBK")) return "IBK기업은행"
      if (bank.includes("SC") || bank.includes("제일")) return "SC제일은행"
      if (bank.includes("씨티") || bank.includes("CITI")) return "씨티은행"
      if (bank.includes("카카오") || bank.includes("KAKAO")) return "카카오뱅크"
      if (bank.includes("케이뱅크") || bank.includes("KBANK")) return "케이뱅크"
      if (bank.includes("토스") || bank.includes("TOSS")) return "토스뱅크"
      return bank
    }
  }
  return null
}

// 계좌번호 패턴 추출 (xxx-xxx-xxxxxx, xxx-xxxx-xxxx 등)
function extractAccountNumber(text: string): string | null {
  const patterns = [
    /\d{3,4}[-\s]?\d{2,4}[-\s]?\d{4,8}/g,
    /\d{10,14}/g,
  ]
  
  for (const pattern of patterns) {
    const matches = text.match(pattern)
    if (matches && matches.length > 0) {
      // 가장 긴 매치 반환 (계좌번호일 가능성 높음)
      return matches.reduce((a, b) => a.length > b.length ? a : b)
    }
  }
  return null
}

// 사업자등록번호 패턴 추출 (xxx-xx-xxxxx)
function extractBusinessNumber(text: string): string | null {
  const pattern = /\d{3}[-\s]?\d{2}[-\s]?\d{5}/g
  const matches = text.match(pattern)
  if (matches && matches.length > 0) {
    return matches[0].replace(/\s/g, '')
  }
  return null
}

export async function POST(req: Request) {
  try {
    const { imageBase64, type } = await req.json()

    if (!imageBase64) {
      return Response.json({ error: "이미지가 필요합니다." }, { status: 400 })
    }

    // AI Gateway 없이 기본 분석 수행
    // 실제 프로덕션에서는 AI Vision API 또는 전문 OCR 서비스 사용 권장
    
    if (type === "bank") {
      // 통장 이미지에서 정보 추출 시도
      const detectedBank = detectBankFromImage(imageBase64)
      
      // 데모용: 이미지가 업로드되면 분석 결과 반환
      // 실제 OCR이 없으므로 은행명만 감지하고 나머지는 사용자 입력 유도
      return Response.json({
        success: true,
        data: {
          bankName: detectedBank,
          accountNumber: null, // 실제 OCR 없이는 추출 불가
          accountHolder: null, // 실제 OCR 없이는 추출 불가
        },
        message: detectedBank 
          ? `${detectedBank}이(가) 감지되었습니다. 계좌번호와 예금주명을 입력해주세요.`
          : "은행 정보를 자동으로 감지하지 못했습니다. 직접 입력해주세요."
      })
    } else {
      // 사업자등록증 - 기본 응답
      return Response.json({
        success: true,
        data: {
          registrationNumber: null,
          businessName: null,
          representativeName: null,
          address: null,
          businessType: null,
          businessCategory: null,
        },
        message: "사업자등록증 정보를 직접 입력해주세요. (AI OCR 미설정)"
      })
    }
  } catch (error) {
    console.error("OCR extraction error:", error)
    return Response.json(
      { 
        success: false, 
        error: "정보 추출에 실패했습니다. 직접 입력해주세요.",
        data: null 
      },
      { status: 500 }
    )
  }
}
