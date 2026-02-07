# 장비고 ERD (Entity Relationship Diagram)

> 회원 - 내장비 - 발주/수주 - 포인트(캐시) - 모임방 시스템의 전체 데이터 구조

---

## 1. 전체 엔티티 관계도 (텍스트 다이어그램)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          [Member (회원)]                                    │
│  PK: id (내부 시스템 ID)                                                     │
│  UK: memberId (장비고 고유 ID)                                               │
│  UK: kakaoId (카카오 인증 ID)                                                │
│  UK: naverId (네이버 인증 ID)                                                │
│  UK: phone (전화번호 - 회원 통합 키)                                          │
├─────────────────────────────────────────────────────────────────────────────┤
│          │                                                                  │
│          ▼                                                                  │
│   [SnsAccount] (연결된 SNS 계정 1:N)                                         │
│                                                                             │
│   ┌──────────┬──────────┬──────────┬──────────┬──────────┐                  │
│   │          │          │          │          │          │                  │
│   ▼          ▼          ▼          ▼          ▼          ▼                  │
│ [UserCash] [Equipment] [Order] [MyOrder] [Notification] [Group]            │
│ (캐시)     (내장비)    (발주)  (수주)    (알림)          (모임방)            │
│   │          │          │        │                        │                  │
│   ▼          │          ▼        ▼                        ▼                  │
│ [CashTx]    │   [RegOrder] [WorkDay]           ┌─────────────────┐         │
│ (거래내역)   │   (발주등록)  (작업일)            │  [GroupMember]   │         │
│   │          │          │        │              │  (모임방 회원)    │         │
│   ▼          │          │        ▼              └────────┬────────┘         │
│ [HeldCash]   │          │  [WorkConfirm]                 │                  │
│ (홀드내역)    │          │  (작업확인서)                    ▼                  │
│   │          │          │                    ┌──────────────────────┐       │
│   ▼          │          ▼                    │ [GroupAnnouncement]  │       │
│ [DepositReq] │   [ActivityLog]               │ [GroupMatchingRule]  │       │
│ (입금요청)    │   (활동로그)                   │ [GroupRanking]       │       │
│              │                               │ [GroupScoreAdj]      │       │
│              ▼                               │ [GroupAttendance]    │       │
│    [EquipCert]                               │ [GroupJoinRequest]   │       │
│    (장비인증서)                                │ [GroupMemberLoc]     │       │
│                                              │ [GroupOrderHistory]  │       │
│                                              └──────────────────────┘       │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. 엔티티 상세 정의

### 2.1 Member (회원)

> `lib/member-store.ts` - 모든 엔티티의 기준이 되는 핵심 테이블

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `id` | `string` | **PK** | 내부 시스템 ID (예: `user-001`) |
| `memberId` | `string` | **UK, NOT NULL** | 장비고 고유 회원 ID (랜덤알파벳2 + 가입년월일 + 시분초 + 랜덤숫자6, 예: `AB20250207143022123456`) |
| `kakaoId` | `string` | **UK** | 카카오 OAuth 인증 고유 ID (카카오 서버에서 발급, 미연결시 빈문자열) |
| `naverId` | `string` | **UK** | 네이버 OAuth 인증 고유 ID (네이버 서버에서 발급, 미연결시 `undefined`) |
| `snsAccounts` | `jsonb[]` | | 연결된 모든 SNS 계정 목록 (아래 SnsAccount 참조) |
| `name` | `string` | NOT NULL | 실명 |
| `phone` | `string` | **UK, NOT NULL** | 휴대폰 번호 (형식: `010-XXXX-XXXX`) - **회원 통합 식별 키** |
| `email` | `string` | | 이메일 |
| `provider` | `enum` | NOT NULL | **최초 가입** SNS 제공자: `"kakao"` \| `"naver"` |
| `profileImage` | `string` | | 프로필 이미지 URL (카카오/네이버에서 제공) |
| `createdAt` | `datetime` | NOT NULL | 가입일시 (ISO 8601) |
| `lastLoginAt` | `datetime` | NOT NULL | 마지막 로그인 일시 |
| `status` | `enum` | NOT NULL, DEFAULT `"active"` | 회원 상태: `"active"` \| `"suspended"` \| `"withdrawn"` |
| `role` | `enum` | NOT NULL, DEFAULT `"user"` | 권한: `"user"` \| `"subadmin"` \| `"admin"` |
| `isPremiumMember` | `boolean` | NOT NULL, DEFAULT `false` | 정회원 여부 |
| `premiumStartDate` | `datetime` | | 정회원 시작일 |
| `premiumEndDate` | `datetime` | | 정회원 만료일 |
| `premiumPlan` | `enum` | | 정회원 요금제: `"monthly"` \| `"yearly"` \| `"admin"` |
| `appointedBy` | `string` | FK -> Member.id | 서브관리자 지정한 관리자 ID |
| `appointedByName` | `string` | | 지정한 관리자 이름 |
| `appointedAt` | `datetime` | | 서브관리자 지정 일시 |

#### 2.1.1 BusinessRegistration (사업자 정보) - Member 1:1

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `memberId` | `string` | **FK -> Member.id** | 회원 ID |
| `registrationNumber` | `string` | NOT NULL | 사업자등록번호 |
| `businessName` | `string` | NOT NULL | 상호명 |
| `representativeName` | `string` | NOT NULL | 대표자명 |
| `address` | `string` | NOT NULL | 사업장 주소 |
| `email` | `string` | | 사업자 이메일 |
| `businessType` | `string` | | 업태 |
| `businessCategory` | `string` | | 업종 |
| `verifiedAt` | `datetime` | | 인증 일시 |

#### 2.1.2 BankAccount (계좌 정보) - Member 1:1

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `memberId` | `string` | **FK -> Member.id** | 회원 ID |
| `bankName` | `string` | NOT NULL | 은행명 |
| `accountNumber` | `string` | NOT NULL | 계좌번호 |
| `accountHolder` | `string` | NOT NULL | 예금주 |
| `verifiedAt` | `datetime` | | 인증 일시 |

#### 2.1.3 SnsAccount (연결된 SNS 계정) - Member 1:N

> 하나의 회원에 여러 SNS 계정 연결 가능 (카카오 + 네이버 동시 사용)

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `memberId` | `string` | **FK -> Member.id** | 회원 ID |
| `provider` | `enum` | NOT NULL | SNS 제공자: `"kakao"` \| `"naver"` |
| `snsId` | `string` | **UK, NOT NULL** | SNS 고유 ID (예: `kakao_3847261590`, `naver_a8f3k2m1`) |
| `connectedAt` | `datetime` | NOT NULL | 연결 일시 |
| `profileName` | `string` | | SNS 프로필 이름 |
| `profileEmail` | `string` | | SNS 프로필 이메일 |

**UNIQUE 제약**: `(provider, snsId)` - 하나의 SNS 계정은 하나의 회원에만 연결 가능

---

### 2.2 SNS 인증 / 로그인 흐름 (전화번호 기반 회원 통합)

```
                         [1단계: SNS OAuth]
┌──────────────┐     OAuth 인가코드      ┌──────────────────┐
│  카카오/네이버  │ ──────────────────── > │    장비고 서버      │
│  OAuth 서버    │                       │                  │
│              │ < ──────────────────── │                  │
│              │   access_token +       │                  │
│              │   snsId (고유 ID)       │                  │
└──────────────┘                        └──────┬───────────┘
                                               │
                                               ▼
                                     ┌──────────────────────┐
                                     │  SnsAccount 테이블 조회  │
                                     │  (provider + snsId)     │
                                     │                        │
                                     │  있으면 → 바로 로그인    │
                                     │  없으면 → 2단계로       │
                                     └──────────┬─────────────┘
                                                │ (SNS ID 미등록)
                         [2단계: 전화번호 인증]    │
                                                ▼
                                     ┌──────────────────────┐
                                     │  전화번호 입력 + SMS 인증  │
                                     │                        │
                                     │  인증 완료 후            │
                                     │  phone으로 Member 조회    │
                                     └──────────┬─────────────┘
                                                │
                              ┌─────────────────┴──────────────────┐
                              │                                    │
                              ▼                                    ▼
                   ┌─────────────────┐                  ┌─────────────────┐
                   │  전화번호 일치      │                  │  전화번호 미등록    │
                   │  (기존 회원 존재)   │                  │  (신규 사용자)     │
                   │                   │                  │                  │
                   │  → SNS 계정 연결   │                  │  → 신규 회원 생성  │
                   │  → 동일 회원 로그인  │                  │  → 새 회원 ID 발급 │
                   │  → SnsAccount 추가 │                  │  → 로그인         │
                   └─────────────────┘                  └─────────────────┘
```

**핵심 원칙: 전화번호가 회원 통합 키**
- 같은 전화번호로 인증하면 → 어떤 SNS로 로그인해도 같은 회원
- 다른 전화번호로 인증하면 → 새로운 회원으로 생성
- 한 번 SNS가 연결되면 → 다음부터 해당 SNS로 바로 로그인 (전화번호 인증 생략)

#### PendingSnsAuth (전화번호 인증 대기 상태)

> `lib/auth-store.ts` - SNS OAuth 완료 후, 전화번호 인증 전 임시 상태

| 컬럼명 | 타입 | 설명 |
|--------|------|------|
| `provider` | `enum` | SNS 제공자: `"kakao"` \| `"naver"` |
| `snsId` | `string` | SNS 고유 ID (예: `kakao_3847261590`, `naver_a8f3k2m1`) |
| `snsName` | `string` | SNS 프로필 이름 |
| `snsEmail` | `string` | SNS 프로필 이메일 |
| `snsProfileImage` | `string` | SNS 프로필 이미지 URL |

#### SNS 키값 저장 상세

| 저장 위치 | 키 이름 | 값 예시 | 설명 |
|-----------|---------|---------|------|
| **DB (Member)** | `kakaoId` | `"kakao_3847261925"` | 카카오 서버 발급 고유 ID (연결 시 저장) |
| **DB (Member)** | `naverId` | `"naver_a8f3k2m1"` | 네이버 서버 발급 고유 ID (연결 시 저장) |
| **DB (Member)** | `phone` | `"010-8672-0344"` | **회원 통합 키** - 전화번호 인증으로 회원 식별 |
| **DB (Member)** | `provider` | `"kakao"` \| `"naver"` | 최초 가입한 SNS 제공자 |
| **DB (Member)** | `memberId` | `"AB20250207143022123456"` | 장비고 자체 생성 고유 ID |
| **DB (SnsAccount)** | `provider` | `"kakao"` | 연결된 SNS 제공자 |
| **DB (SnsAccount)** | `snsId` | `"kakao_3847261925"` | 연결된 SNS 고유 ID |
| **DB (SnsAccount)** | `connectedAt` | ISO datetime | SNS 계정 연결 일시 |
| **서버 환경변수** | `KAKAO_CLIENT_ID` | `"your_kakao_app_key"` | 카카오 개발자 앱 키 (REST API 키) |
| **서버 환경변수** | `KAKAO_CLIENT_SECRET` | `"your_kakao_secret"` | 카카오 앱 시크릿 |
| **서버 환경변수** | `NAVER_CLIENT_ID` | `"your_naver_client_id"` | 네이버 개발자 클라이언트 ID |
| **서버 환경변수** | `NAVER_CLIENT_SECRET` | `"your_naver_secret"` | 네이버 클라이언트 시크릿 |
| **서버 환경변수** | `SMS_API_KEY` | `"your_sms_api_key"` | SMS 인증번호 발송 API 키 |
| **클라이언트 (httpOnly Cookie)** | `access_token` | JWT 문자열 | 1시간 유효, API 요청 시 자동 첨부 |
| **클라이언트 (httpOnly Cookie)** | `refresh_token` | JWT 문자열 | 7일 유효, access_token 갱신용 |

#### AuthSession (세션)

| 컬럼명 | 타입 | 설명 |
|--------|------|------|
| `userId` | `string` | FK -> Member.id |
| `accessToken` | `string` | JWT access token |
| `refreshToken` | `string` | JWT refresh token |
| `expiresAt` | `number` | 만료 Unix timestamp |
| `issuedAt` | `datetime` | 발급 일시 |
| `lastActiveAt` | `datetime` | 마지막 활동 일시 |

---

### 2.3 UserEquipment (내장비)

> `lib/types/user.ts` - 회원이 보유한 장비 정보

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `id` | `string` | **PK** | 장비 ID |
| `memberId` | `string` | **FK -> Member.id** | 소유자 회원 ID |
| `type` | `enum` | NOT NULL | 장비 유형: `"sky"` \| `"ladder"` \| `"crane"` \| `"forklift"` |
| `name` | `string` | NOT NULL | 장비명 (예: `"25톤 스카이"`) |
| `vehicleNumber` | `string` | NOT NULL | ���량번호 (예: `"12가 3456"`) |
| `capacity` | `string` | | 용량/톤수 (예: `"25톤"`) |
| `manufacturingYear` | `number` | | 제조년도 |
| `isActive` | `boolean` | NOT NULL, DEFAULT `true` | 활성화 여부 |

#### EquipmentCertification (장비 인증서) - Equipment 1:N

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `id` | `string` | **PK** | 인증서 ID |
| `equipmentId` | `string` | **FK -> UserEquipment.id** | 장비 ID |
| `type` | `string` | NOT NULL | 인증 유형 (예: `"안전검사"`, `"보험"`) |
| `issuedAt` | `datetime` | NOT NULL | 발급일 |
| `expiresAt` | `datetime` | NOT NULL | 만료일 |
| `documentUrl` | `string` | | 인증서 문서 URL |

---

### 2.4 Job / RegisteredOrder (발주)

> `components/home/job-card.tsx`, `lib/order-store.ts`

#### Job (발주 공고 - 홈 피드에 표시)

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `id` | `string` | **PK** | 발주 ID |
| `orderNumber` | `string` | **UK** | 발주 번호 (예: `"#426906"`) |
| `ordererId` | `string` | **FK -> Member.id** | 발주자 회원 ID |
| `ordererName` | `string` | NOT NULL | 발주자 이름 |
| `equipmentType` | `enum` | NOT NULL | 장비 유형: `"sky"` \| `"ladder"` |
| `equipmentSubType` | `string` | | 세부 유형 (사다리: `"moving"` \| `"site"`) |
| `tonnage` | `string` | NOT NULL | 톤수/차종 (예: `"5톤"`) |
| `length` | `string` | | 길이 (스카이, 예: `"38M~3.5톤"`) |
| `workFloors` | `string` | | 작업 층수 (사다리, 예: `"14층"`) |
| `equipmentOptions` | `string[]` | | 장비 옵션 (예: `["바스켓", "윈치"]`) |
| `workDate` | `string` | NOT NULL | 작업일 (예: `"오늘 2/10(월)"`) |
| `workDay` | `string` | | 작업 요일 |
| `relativeDays` | `string` | | 상대 일수 (예: `"D-3"`) |
| `arrivalTime` | `string` | NOT NULL | 도착 시간 (예: `"07:00"`) |
| `workDuration` | `string` | NOT NULL | 작업 소요 (예: `"5시간"`, `"3일"`) |
| `workContent` | `string` | | 작업 내용 |
| `location` | `string` | NOT NULL | 작업 장소 (전체 주소) |
| `district` | `string` | | 지역구 (예: `"경기 수원시 권선구"`) |
| `price` | `number` | NOT NULL | 금액 (만원 단위) |
| `priceTier` | `enum` | NOT NULL | 단가 등급: `"premium"` \| `"standard"` \| `"economy"` |
| `paymentType` | `string` | NOT NULL | 결제 방식: `"작수"` \| `"현수"` \| `"직수"` \| `"싸인"` \| `"카드"` |
| `contactPhone` | `string` | | 현장담당자 연락처 |
| `notes` | `string` | | 전달사항/특이사항 |
| `postedAt` | `datetime` | | 게시 일시 |
| `dispatchType` | `enum` | NOT NULL | 배차 유형: `"advance"` \| `"urgent"` \| `"same_day"` |
| `distanceFromGarage` | `number` | | 차고지 거리 (km) |
| `isMyEquipment` | `boolean` | NOT NULL | 내 장비 여부 |
| `matchingStatus` | `enum` | NOT NULL | 매칭 상태: `"pending"` \| `"matched"` \| `"completed"` \| `"working"` \| `"expired"` |
| `hasEnoughPoints` | `boolean` | NOT NULL | 수주 가능 포인트 보유 여부 |
| `fee` | `number` | | 수수료 (원 단위) |
| `feeAmount` | `number` | | 발주 시 설정한 수수료 |
| `orderType` | `enum` | | 발주 유형: `"normal"` \| `"urgent"` \| `"designated"` |
| `isDesignated` | `boolean` | | 지정발주 여부 |
| `designatedTo` | `string` | FK -> Member.id | 지정발주 대상자 ID |
| `groupId` | `string` | | 그룹 발주 ID |
| `groupName` | `string` | | 그룹 발주 그룹명 |
| `isGroupOrder` | `boolean` | | 그룹 발주 여부 |
| `acceptDeadline` | `number` | | 수주 마감 시간 (분) |

#### RegisteredOrder (발주 등록) - extends Job

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| *(Job 전체 컬럼 상속)* | | | |
| `registeredAt` | `datetime` | NOT NULL | 발주 등록 일시 |
| `ordererId` | `string` | **FK -> Member.id** | 발주자 회원 ID |
| `feeAmount` | `number` | NOT NULL | 수수료 금액 (원 단위) |
| `designatedUser` | `string` | | 지정발주 대상자 이름 |

---

### 2.5 MyOrder (수주/내작업)

> `lib/order-store.ts` - 수주자 관점의 작업 정보

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| *(Job 전체 컬럼 상속)* | | | |
| `status` | `enum` | NOT NULL | 작업 상태: `"pending"` \| `"matched"` \| `"working"` \| `"completed"` \| `"cancelled"` \| `"partial_cancelled"` |
| `cancelRequestStatus` | `enum` | NOT NULL | 취소 요청 상태: `"none"` \| `"requested"` \| `"approved"` \| `"rejected"` |
| `workDays` | `WorkDay[]` | NOT NULL | 작업일 목록 (1:N) |
| `ordererPhone` | `string` | NOT NULL | 발주자 연락처 |
| `siteAddress` | `string` | NOT NULL | 현장 주소 |
| `sitePhone` | `string` | | 현장 연락처 |
| `fee` | `number` | NOT NULL | 수수료 (차감된 금액, 원 단위) |
| `feeReceived` | `number` | NOT NULL | 수령한 수수료 (원 단위) |
| `acceptedAt` | `datetime` | | 수주 승인 일시 |
| `ordererId` | `string` | **FK -> Member.id** | 발주자 ID |
| `activityLogs` | `ActivityLog[]` | | 활동 로그 (1:N) |

---

### 2.6 WorkDay (작업일)

> MyOrder 1:N WorkDay

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `id` | `string` | **PK** | 작업일 ID |
| `orderId` | `string` | **FK -> MyOrder.id** | 소속 주문 ID |
| `dayNumber` | `number` | NOT NULL | 일차 (1, 2, 3...) |
| `date` | `string` | NOT NULL | 작업 날짜 (ISO: `"2025-02-10"`) |
| `workContent` | `string` | | 작업 내용 |
| `workRecord` | `string` | | 작업 기록 |
| `status` | `enum` | NOT NULL | 상태: `"pending"` \| `"completed"` |
| `workTime` | `string` | | 작업 시간 (예: `"5시간"`) |
| `unitPrice` | `number` | | 일당 금액 (만원 단위) |
| `nightExtension` | `number` | | 야간 연장 시간 |

#### WorkConfirmation (전자작업확인서) - WorkDay 1:1

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `workDayId` | `string` | **FK -> WorkDay.id** | 작업일 ID |
| `signatureImage` | `string` | NOT NULL | 서명 이미지 (Base64) |
| `companyName` | `string` | NOT NULL | 결제자 업체명 |
| `phone` | `string` | NOT NULL | 결제자 연락처 |
| `signedAt` | `datetime` | NOT NULL | 서명 일시 |

---

### 2.7 UserCash (캐시/포인트)

> `lib/cash-store.ts`, `lib/types/cash.ts`

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `userId` | `string` | **PK, FK -> Member.id** | 회원 ID |
| `totalCash` | `number` | NOT NULL, DEFAULT `0` | 전체 캐시 (사용가능 + 수주홀드) |
| `availableCash` | `number` | NOT NULL, DEFAULT `0` | 사용 가능한 캐시 |
| `holdCash` | `number` | NOT NULL, DEFAULT `0` | 수주홀드 캐시 (수수료 차감분) |

#### VirtualAccount (가상계좌) - UserCash 1:1

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `userId` | `string` | **FK -> Member.id** | 회원 ID |
| `bank` | `string` | NOT NULL | 은행명 |
| `accountNumber` | `string` | NOT NULL | 계좌번호 |
| `accountHolder` | `string` | NOT NULL | 예금주 |

---

### 2.8 CashTransaction (캐시 거래 내역)

> UserCash 1:N CashTransaction

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `id` | `string` | **PK** | 거래 ID |
| `userId` | `string` | **FK -> Member.id** | 회원 ID |
| `date` | `datetime` | NOT NULL | 거래 일시 |
| `type` | `enum` | NOT NULL | 거래 유형 (아래 참조) |
| `amount` | `number` | NOT NULL | 금액 (양수: 입금, 음수: 출금) |
| `balance` | `number` | NOT NULL | 거래 후 잔액 |
| `status` | `enum` | NOT NULL | 상태: `"pending"` \| `"completed"` \| `"cancelled"` \| `"held"` |
| `description` | `string` | NOT NULL | 거래 설명 |
| `relatedOrderId` | `string` | FK -> Job.id | 관련 발주 ID |
| `relatedMatchId` | `string` | | 관련 매칭 ID |
| `dayIndex` | `number` | | 다일 작업 시 일차 |
| `totalDays` | `number` | | 전체 작업 일수 |
| `metadata` | `jsonb` | | 추가 메타데이터 |

**CashTransactionType (거래 유형):**

| 값 | 설명 | amount 부호 |
|----|------|-------------|
| `charge` | 충전 (가상계좌 입금) | `+` |
| `withdraw` | 출금 (계좌 이체) | `-` |
| `matching_hold` | 수주 시 수수료 홀드 | `-` |
| `matching_use` | 수급 완료 (수수료 사용 확정) | `-` |
| `matching_release` | 매칭 완료 후 홀드 해제 | `+` |
| `matching_refund` | 매칭 취소 시 전액 환불 | `+` |
| `partial_refund` | 부분 취소 시 일부 환불 | `+` |
| `fee_received` | 발주자 수수료 수령 (발주홀드 해제) | `+` |

---

### 2.9 HeldCash (홀드 내역)

> UserCash 1:N HeldCash

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `id` | `string` | **PK** | 홀드 ID |
| `userId` | `string` | **FK -> Member.id** | 회원 ID |
| `orderId` | `string` | **FK -> Job.id** | 관련 발주 ID |
| `matchId` | `string` | NOT NULL | 매칭 ID |
| `amount` | `number` | NOT NULL | 홀드 총 금액 |
| `perDayAmount` | `number` | NOT NULL | 일당 금액 |
| `totalDays` | `number` | NOT NULL | 전체 작업 일수 |
| `completedDays` | `number` | NOT NULL, DEFAULT `0` | 완료된 일수 |
| `createdAt` | `datetime` | NOT NULL | 생성 일시 |
| `status` | `enum` | NOT NULL | 상태: `"held"` \| `"partially_released"` \| `"fully_released"` \| `"refunded"` |
| `holdType` | `enum` | NOT NULL | 홀드 유형: `"contractor"` (수주홀드) \| `"orderer"` (발주홀드) |

**holdType 상세:**

| 값 | 대상 | 의미 | 캐시 이동 | 생성 시점 | 해제 시점 |
|----|------|------|-----------|-----------|-----------|
| `contractor` | 수주자 | 수주 시 수수료가 차감되어 홀드됨 | `availableCash` 감소, `holdCash` 증가 | 수주 확정 시 (`holdCashForMatching`) | 작업 완료 시 (`releaseHeldCash`) |
| `orderer` | 발주자 | 작업 완료 시 받을 수수료 예정 금액 기록 | 캐시 이동 없음 (추적만) | 매칭 완료 시 (`addOrdererHold`) | 작업 완료 시 (`releaseOrdererHold` -> availableCash에 입금) |

**발주홀드 생성 흐름:**
```
매칭 완료 → order-store.ts 에서 feeAmount > 0 확인
  → useCashStore.getState().addOrdererHold(orderId, matchId, feeAmount, workDays, description)
  → HeldCash INSERT (holdType: "orderer", status: "held")
  → 더보기 탭 보유캐시 카드에 "발주홀드: XX원" 표시
  
작업 완료 → releaseOrdererHold(holdId)
  → HeldCash UPDATE (status: "fully_released")
  → CashTransaction INSERT (type: "fee_received", amount: +feeAmount)
  → UserCash UPDATE (availableCash += feeAmount, totalCash += feeAmount)
```

---

### 2.10 DepositRequest (입금 확인 요청)

> UserCash 1:N DepositRequest

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `id` | `string` | **PK** | 요청 ID |
| `userId` | `string` | **FK -> Member.id** | 회원 ID |
| `userName` | `string` | NOT NULL | 회원 이름 |
| `amount` | `number` | NOT NULL | 입금 요청 금액 |
| `depositDate` | `string` | NOT NULL | 입금일 |
| `requestedAt` | `datetime` | NOT NULL | 요청 일시 |
| `status` | `enum` | NOT NULL | 상태: `"pending"` \| `"approved"` \| `"rejected"` |
| `approvedAt` | `datetime` | | 승인 일시 |
| `approvedBy` | `string` | FK -> Member.id | 승인 관리자 ID |
| `rejectedAt` | `datetime` | | 거절 일시 |
| `rejectedBy` | `string` | FK -> Member.id | 거절 관리자 ID |
| `rejectedReason` | `string` | | 거절 사유 |
| `note` | `string` | | 메모 |

---

### 2.11 AdminChargeLog (관리자 충전/차감 로그)

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `id` | `string` | **PK** | 로그 ID |
| `adminId` | `string` | **FK -> Member.id** | 관리자 ID |
| `adminName` | `string` | NOT NULL | 관리자 이름 |
| `userId` | `string` | **FK -> Member.id** | 대상 회원 ID |
| `userName` | `string` | NOT NULL | 대상 회원 이름 |
| `type` | `enum` | NOT NULL | 유형: `"deposit_approve"` \| `"manual_charge"` \| `"manual_deduct"` \| `"deposit_reject"` |
| `amount` | `number` | NOT NULL | 금액 |
| `depositDate` | `string` | | 입금일 |
| `depositRequestId` | `string` | FK -> DepositRequest.id | 관련 입금 요청 ID |
| `reason` | `string` | | 사유 |
| `createdAt` | `datetime` | NOT NULL | 생성 일시 |

---

### 2.12 Notification (알림)

> `lib/types/notification.ts`

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `id` | `string` | **PK** | 알림 ID |
| `recipientId` | `string` | **FK -> Member.id** | 수신자 ID |
| `type` | `enum` | NOT NULL | 알림 유형 (13종, 아래 참조) |
| `title` | `string` | NOT NULL | 알림 제목 |
| `message` | `string` | NOT NULL | 알림 메시지 |
| `details` | `string` | | 상세 내용 |
| `orderId` | `string` | FK -> Job.id | 관련 발주 ID |
| `time` | `datetime` | NOT NULL | 알림 시간 |
| `isRead` | `boolean` | NOT NULL, DEFAULT `false` | 읽음 여부 |
| `priority` | `enum` | DEFAULT `"normal"` | 우선순위: `"low"` \| `"normal"` \| `"high"` \| `"urgent"` |
| `channels` | `enum[]` | | 발송 채널: `"in_app"` \| `"push"` \| `"sms"` \| `"email"` |
| `actions` | `jsonb` | | 액션 버튼 정보 |
| `createdAt` | `datetime` | NOT NULL | 생성 일시 |
| `readAt` | `datetime` | | 읽은 일시 |

**NotificationType (알림 유형):**

| 값 | 수신자 | 설명 |
|----|--------|------|
| `cancel_request` | 발주자 | 수주자가 취소 요청 |
| `cancel_approved` | 수주자 | 발주자가 취소 승인 |
| `cancel_rejected` | 수주자 | 발주자가 취소 거절 |
| `direct_cancel` | 발주자 | 수주자가 직접 취소 (수수료 포기) |
| `arrival_photo` | 발주자 | 현장도착 사진 |
| `work_photo` | 발주자 | 작업 사진 |
| `work_complete` | 발주자 | 작업 완료 |
| `work_confirmation_request` | 발주자 | 전자작업확인서 서명 요청 |
| `work_confirmation_signed` | 수주자 | 전자작업확인서 서명 완료 |
| `designated_order` | 지정 대상 | 지정발주 알림 |
| `matching_completed` | 발주자 | 매칭 완료 (수수료 정보 포함) |
| `matching_accepted` | 수주자 | 수주 승인 |
| `work_edited` | 발주자 | 작업 내용 수정 |

---

### 2.13 MembershipPayment (정회원 결제)

#### MembershipPaymentRequest (정회원 결제 요청)

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `id` | `string` | **PK** | 요청 ID |
| `memberId` | `string` | **FK -> Member.id** | 회원 ID |
| `memberName` | `string` | NOT NULL | 회원 이름 |
| `memberPhone` | `string` | NOT NULL | 회원 연락처 |
| `plan` | `enum` | NOT NULL | 요금제: `"monthly"` \| `"yearly"` |
| `amount` | `number` | NOT NULL | 결제 금액 |
| `paymentMethod` | `enum` | NOT NULL | 결제 수단: `"card"` \| `"transfer"` |
| `requestedAt` | `datetime` | NOT NULL | 요청 일시 |
| `status` | `enum` | NOT NULL | 상태: `"pending"` \| `"approved"` \| `"rejected"` |
| `processedAt` | `datetime` | | 처리 일시 |
| `processedBy` | `string` | FK -> Member.id | 처리 관리자 ID |

#### MembershipPaymentLog (정회원 결제 로그)

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `id` | `string` | **PK** | 로그 ID |
| `memberId` | `string` | **FK -> Member.id** | 회원 ID |
| `memberName` | `string` | NOT NULL | 회원 이름 |
| `type` | `enum` | NOT NULL | 유형: `"payment"` \| `"refund"` \| `"cancel"` \| `"admin_cancel"` \| `"admin_grant"` |
| `plan` | `enum` | NOT NULL | 요금제: `"monthly"` \| `"yearly"` \| `"admin"` |
| `amount` | `number` | NOT NULL | 금액 |
| `paymentMethod` | `enum` | NOT NULL | 결제 수단: `"card"` \| `"transfer"` \| `"admin"` |
| `createdAt` | `datetime` | NOT NULL | 생성 일시 |
| `cancelReason` | `string` | | 취소 사유 |
| `cancelledBy` | `string` | FK -> Member.id | 취소 관리자 ID |
| `cancelledByName` | `string` | | 취소 관리자 이름 |
| `remainingDays` | `number` | | 취소 시점 남은 기간 |

---

### 2.14 PriceSetting (단가 설정)

> `lib/price-store.ts` - 관리자가 관리하는 장비 단가표

#### SkyPriceEntry (스카이 단가)

| 컬럼명 | 타입 | 설명 |
|--------|------|------|
| `id` | `string` | PK |
| `equipment` | `string` | 장비/차종 (예: `"5톤"`) |
| `lengths` | `number[]` | 길이 옵션 (M 단위) |
| `prices.basic` | `number` | 기본(1시간 이하) 만원 |
| `prices.halfDay` | `number` | 반나절(1~4시간) 만원 |
| `prices.hour5` | `number` | 5시간 만원 |
| `prices.fullDay` | `number` | 하루(5~8시간) 만원 |
| `prices.extraHour` | `number` | 추가 1시간 만원 |
| `prices.monthly` | `number` | 월대 만원 |
| `gradeThresholds` | `object` | 등급별 기준 금액 (원) |

#### LadderPriceEntry (사다리 단가)

| 컬럼명 | 타입 | 설명 |
|--------|------|------|
| `id` | `string` | PK |
| `floor` | `string` | 층수 표시 (예: `"14층"`) |
| `floorMin` | `number` | 최소 층수 |
| `floorMax` | `number` | 최대 층수 |
| `height` | `number` | 높이(M) |
| `onsite` | `object` | 현장: 1시간/4시간/8시간/추가1시간 (만원) |
| `moving` | `object` | 이삿짐: 톤수별 금액 (만원) |

#### FeeSettings (수수료 설정)

| 컬럼명 | 타입 | 설명 |
|--------|------|------|
| `sky.new` | `number` | 스카이 신단가 수수료 (원) |
| `sky.mid` | `number` | 스카이 중단가 수수료 (원) |
| `sky.old` | `number` | 스카이 구단가 수수료 (원) |
| `ladder.new` | `number` | 사다리 신단가 수수료 (원) |
| `ladder.mid` | `number` | 사다리 중단가 수수료 (원) |
| `ladder.old` | `number` | 사다리 구단가 수수료 (원) |

---

### 2.15 AdminRoleChangeLog (관리자 역할 변경 로그)

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `id` | `string` | **PK** | 로그 ID |
| `targetMemberId` | `string` | **FK -> Member.id** | 대상 회원 ID |
| `targetMemberName` | `string` | NOT NULL | 대상 회원 이름 |
| `targetMemberPhone` | `string` | NOT NULL | 대상 회원 연락처 |
| `previousRole` | `enum` | NOT NULL | 이전 역할 |
| `newRole` | `enum` | NOT NULL | 새 역할 |
| `changedBy` | `string` | **FK -> Member.id** | 변경한 관리자 ID |
| `changedByName` | `string` | NOT NULL | 변경한 관리자 이름 |
| `reason` | `string` | | 변경 사유 |
| `createdAt` | `datetime` | NOT NULL | 변경 일시 |

---

## 3. 관계 요약 (Relationships)

```
Member (1) ──── (N) SnsAccount               회원은 여러 SNS 계정 연결 가능 (카카오+네이버)
Member (1) ──── (N) UserEquipment           회원은 여러 장비 보유 가능
Member (1) ──── (1) UserCash                 회원당 캐시 계정 1개
Member (1) ──── (1) BusinessRegistration     회원당 사업자 정보 1개
Member (1) ──── (1) BankAccount              회원당 계좌 정보 1개
Member (1) ──── (N) RegisteredOrder          회원은 여러 건 발주 가능
Member (1) ──── (N) MyOrder                  회원은 여러 건 수주 가능
Member (1) ──── (N) Notification             회원은 여러 알림 수신

UserEquipment (1) ── (N) EquipmentCertification  장비당 여러 인증서

UserCash (1) ──── (N) CashTransaction        캐시 계정에 여러 거래 내역
UserCash (1) ──── (N) HeldCash               캐시 계정에 여러 홀드 건
UserCash (1) ──── (N) DepositRequest         캐시 계정에 여러 입금 요청

Job/RegisteredOrder (1) ── (1) MyOrder       발주 1건 = 수주 1건 (1:1 매칭)
MyOrder (1) ──── (N) WorkDay                 수주 1건에 여러 작업일
WorkDay (1) ──── (1) WorkConfirmation        작업일당 작업확인서 1개
MyOrder (1) ──── (N) ActivityLog             수주 1건에 여러 활동 로그

HeldCash ──── Job (FK: orderId)              홀드는 특정 발주에 연결
CashTransaction ── Job (FK: relatedOrderId)  거래는 특정 발주에 연결

DepositRequest ── AdminChargeLog (FK)        입금 요청 ↔ 관리자 처리 로그
```

---

## 4. 핵심 비즈니스 플로우별 데이터 흐름

### 4.1 회원가입 → 로그인 (전화번호 기반 회원 통합)

```
1. 카카오/네이버 OAuth 인증 → authCode 수신
2. 서버에서 authCode로 access_token + snsId 발급
3. DB에서 SnsAccount(provider, snsId)로 Member 조회
   │
   ├─ [있으면] → 바로 로그인 (lastLoginAt 갱신)
   │
   └─ [없으면] → 전화번호 인증 필요
      │
      4. 전화번호 입력 → SMS 인증번호 발송 → 인증 완료
      5. DB에서 phone으로 Member 조회
         │
         ├─ [전화번호 일치] → 기존 회원에 SNS 계정 연결
         │    ├─ SnsAccount INSERT (provider, snsId, connectedAt)
         │    ├─ Member UPDATE (kakaoId/naverId 필드 갱신)
         │    └─ 동일 회원 ID로 로그인
         │
         └─ [전화번호 미등록] → 신규 회원 생성
              ├─ Member INSERT (memberId 자동생성, phone, name)
              ├─ SnsAccount INSERT (provider, snsId)
              └─ 새 회원 ID로 로그인
   │
6. JWT access_token + refresh_token 발급 → httpOnly Cookie 저장
7. 관리자 전화번호 목록과 대조 → role 자동 설정
```

**예시 시나리오:**
```
[시나리오 A] 카카오로 가입한 회원이 네이버로 로그인
  1. 네이버 OAuth → naverId: "naver_xxx" 획득
  2. SnsAccount에서 naver_xxx 조회 → 없음
  3. 전화번호 인증: 010-8672-0344 입력
  4. Member에서 010-8672-0344 조회 → 박기성(user-001) 존재
  5. SnsAccount에 {provider:"naver", snsId:"naver_xxx"} 추가
  6. 박기성(user-001)으로 로그인 → 동일 회원!
  7. 다음부터 네이버 로그인 시 → SnsAccount 매칭 → 바로 로그인

[시나리오 B] 처음 사용하는 신규 사용자
  1. 카카오 OAuth → kakaoId: "kakao_yyy" 획득
  2. SnsAccount에서 kakao_yyy 조회 → 없음
  3. 전화번호 인증: 010-1234-5678 입력
  4. Member에서 010-1234-5678 조회 → 없음
  5. 새 Member 생성 (user-021, memberId 자동생성)
  6. SnsAccount에 {provider:"kakao", snsId:"kakao_yyy"} 추가
  7. 새 회원(user-021)으로 로그인
```

### 4.2 발주 등록 → 매칭 → 작업 완료

```
1. [발주자] RegisteredOrder INSERT
   └─ feeAmount 계산 (금액의 10% + 단가등급 추가)

2. [수주자] 홈 피드에서 발주 확인 → 수주하기
   ├─ CashTransaction INSERT (type: matching_hold, amount: -feeAmount)
   ├─ HeldCash INSERT (holdType: "contractor", status: "held")
   ├─ UserCash UPDATE (availableCash -= feeAmount, holdCash += feeAmount)
   ├─ MyOrder INSERT (status: "matched")
   ├─ HeldCash INSERT (holdType: "orderer")  ← 발주자 수수료 예정
   └─ Notification INSERT (type: matching_completed → 발주자에게)

3. [수주자] 작업 수행
   ├─ WorkDay UPDATE (status: "completed")
   └─ ActivityLog INSERT (type: "work_complete")

4. [수주자] 전자작업확인서 서명 요청
   ├─ Notification INSERT (type: work_confirmation_request → 발주자)
   └─ WorkConfirmation INSERT

5. [모든 작업일 완료] 매칭 완료 처리
   ├─ HeldCash UPDATE (holdType: "contractor", status: "fully_released")
   ├─ CashTransaction INSERT (type: matching_use, 수수료 확정)
   ├─ HeldCash UPDATE (holdType: "orderer", status: "fully_released")
   ├─ CashTransaction INSERT (type: fee_received, 발주자에게 수수료 입금)
   └─ MyOrder UPDATE (status: "completed")
```

### 4.3 캐시 충전 → 출금

```
[충전]
1. 회원이 가상계좌로 입금
2. DepositRequest INSERT (status: "pending")
3. [관리자] 입금 확인 → 승인
   ├─ DepositRequest UPDATE (status: "approved")
   ├─ CashTransaction INSERT (type: "charge")
   ├─ UserCash UPDATE (totalCash += amount, availableCash += amount)
   └─ AdminChargeLog INSERT (type: "deposit_approve")

[출금]
1. 회원이 출금 요청
2. CashTransaction INSERT (type: "withdraw", amount: -금액)
3. UserCash UPDATE (totalCash -= amount, availableCash -= amount)
4. 실제 계좌 이체 처리 (외부 연동)
```

---

## 3. 모임방(Group) 엔티티 상세 정의

> `lib/group-store.ts` - 모임방 관련 모든 데이터를 관리하는 Zustand 스토어

### 3.1 Group (모임방)

> 장비고 회원이 개설하거나 가입하여 활동하는 모임 단위

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `id` | `string` | **PK** | 모임방 ID (예: `grp-001`) |
| `name` | `string` | NOT NULL | 모임방 이름 (20자 이내) |
| `logoType` | `enum` | NOT NULL | 로고 유형: `"default"` \| `"text"` \| `"upload"` |
| `logoValue` | `string` | NOT NULL | 로고값: 기본(0~7 인덱스), 텍스트(한글자), 업로드(URL) |
| `isPublic` | `boolean` | NOT NULL | 공개 여부 (true=공개, false=비공개) |
| `equipment` | `enum` | NOT NULL | 운영장비: `"sky"` \| `"ladder"` \| `"both"` |
| `isRecruiting` | `boolean` | NOT NULL | 신규회원 모집 상태 (true=모집중) |
| `joinCondition` | `string` | | 가입조건 (선택) |
| `region` | `string` | | 주 활동지역 (선택) |
| `description` | `string` | | 모임방 소개 (300자 이내, 선택) |
| `leaderId` | `string` | **FK -> Member.id**, NOT NULL | 방장 회원 ID |
| `leaderName` | `string` | NOT NULL | 방장 이름 |
| `memberCount` | `number` | NOT NULL, DEFAULT 1 | 회원 수 |
| `joinFee` | `string` | | 가입비 (예: "10만원", "없음") |
| `monthlyFee` | `string` | | 월회비 (예: "50,000원") |
| `createdAt` | `datetime` | NOT NULL | 개설일시 |
| `updatedAt` | `datetime` | NOT NULL | 최종 수정일시 |
| `rankingCriteria` | `enum` | DEFAULT `"cumulative"` | 순위 기준: `"cumulative"` (누적) \| `"recent90"` (최근 90일) |
| `useAttendance` | `boolean` | DEFAULT true | 점호 사용 여부 |
| `useLocation` | `boolean` | DEFAULT true | 위치공유 사용 여부 |
| `attendanceTime` | `string` | DEFAULT `"08:00"` | 점호 마감 시간 |
| `bankInfo` | `jsonb` | | 회비계좌 정보 (GroupBankInfo, 선택) |
| `members` | `jsonb[]` | | 소속 회원 목록 (GroupMember[], Group 내 직접 포함) |

#### 3.1.1 GroupBankInfo (모임방 회비계좌) - Group 1:1

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `groupId` | `string` | **FK -> Group.id** | 모임방 ID |
| `bankName` | `string` | NOT NULL | 은행명 |
| `accountNumber` | `string` | NOT NULL | 계좌번호 |
| `accountHolder` | `string` | NOT NULL | 예금주 |
| `feeNotice` | `string` | | 회비 알림 문구 |
| `feeAlertDay` | `number` | | 회비 알림일 (1~28) |

---

### 3.2 GroupMember (모임방 회원)

> 특정 모임방에 소속된 회원 정보 (1명이 여러 모임방 가입 가능: M:N)

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `id` | `string` | **PK** | 고유 ID |
| `groupId` | `string` | **FK -> Group.id**, NOT NULL | 모임방 ID |
| `memberId` | `string` | **FK -> Member.id**, NOT NULL | 장비고 회원 ID |
| `nickname` | `string` | NOT NULL | 모임방 내 활동 닉네임 |
| `name` | `string` | NOT NULL | 실명 (Member.name과 동일) |
| `role` | `enum` | NOT NULL, DEFAULT `"member"` | 역할: `"leader"` (방장) \| `"manager"` (운영자) \| `"member"` (일반) |
| `joinedAt` | `datetime` | NOT NULL | 가입일시 |
| `isLocationSharing` | `boolean` | DEFAULT false | 위치 공유 ON/OFF |
| `attendanceStatus` | `enum` | | 점호 상태: `"full_day"` \| `"morning"` \| `"afternoon"` \| `"morning_standby"` \| `"afternoon_standby"` \| `"day_standby"` \| `"monthly"` \| `"off"` \| `null` (미점호) |
| `equipment` | `string` | NOT NULL | 장비 유형: `"스카이"` \| `"사다리"` \| `"스카이&사다리"` |
| `tonnage` | `string` | NOT NULL | 톤수 (예: `"1톤"`, `"2.5톤"`, `"5톤"`, `"굴절"`) |
| `garage` | `string` | | 차고지 위치 (예: `"서울 강남"`) |
| `phone` | `string` | | 연락처 |
| `account` | `string` | | 계좌 정보 (예: `"국민 123-456-0001"`) |
| `vehicles` | `jsonb[]` | | 등록 차량 목록 (GroupVehicle 참조) |

**UNIQUE 제약: `(groupId, memberId)`** - 같은 모임방에 중복 가입 불가

#### 3.2.1 GroupVehicle (모임방 회원 차량)

| 컬럼명 | 타입 | 설명 |
|--------|------|------|
| `tonnage` | `string` | 톤수 (예: `"1톤"`, `"5톤"`) |
| `number` | `string` | 차량번호 |
| `isMain` | `boolean` | 대표 차량 여부 |

---

### 3.3 GroupAnnouncement (모임방 공지사항)

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `id` | `string` | **PK** | 공지 ID |
| `groupId` | `string` | **FK -> Group.id**, NOT NULL | 모임방 ID |
| `authorId` | `string` | **FK -> Member.id**, NOT NULL | 작성자 회원 ID |
| `authorName` | `string` | NOT NULL | 작성자 이름 |
| `title` | `string` | NOT NULL | 공지 제목 |
| `content` | `string` | | 공지 내용 |
| `isPinned` | `boolean` | DEFAULT false | 상단 고정 여부 |
| `createdAt` | `datetime` | NOT NULL | 작성일시 |
| `updatedAt` | `datetime` | | 수정일시 |

---

### 3.4 GroupMatchingRule (모임방 매칭 규칙)

> 방장/운영자가 설정하는 모임방 매칭 규칙 (Group 1:1)

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `groupId` | `string` | **FK -> Group.id**, PK | 모임방 ID |
| `matchingMethod` | `enum` | DEFAULT `"score"` | 매칭방식: `"score"` (발주점수) \| `"random"` (랜덤) \| `"designated"` (지명배차) |
| `matchingPeriod` | `enum` | DEFAULT `"1month"` | 매칭기간: `"1month"` \| `"3month"` \| `"custom"` |
| `customPeriodDays` | `number` | | 커스텀 매칭기간 (일) |
| `priorityRecoveryDays` | `number` | DEFAULT 3 | 우선복구 일수 |
| `lastMonthPriority` | `string` | DEFAULT `"없음"` | 전월우선 설정 |
| `thisMonthPriority` | `string` | DEFAULT `"5일"` | 금월우선 설정 |
| `matchingTimeNormal` | `number` | DEFAULT 3 | 일반 매칭시간 (분) |
| `matchingTimeUrgent` | `number` | DEFAULT 1 | 긴급 매칭시간 (분) |
| `designatedDispatch` | `boolean` | DEFAULT true | 지명배차 허용 |
| `middlePriceAllowed` | `boolean` | DEFAULT true | 중단가 허용 |
| `oldPriceAllowed` | `boolean` | DEFAULT false | 구단가 허용 |
| `multiVehicleLimit` | `number` | DEFAULT 3 | ��수차량 대수 제한 |
| `multiVehicleScoring` | `enum` | DEFAULT `"shared"` | 복수차량 점수: `"shared"` (공통적립) \| `"separate"` (개별적립) |
| `useCashPoint` | `boolean` | DEFAULT true | 캐시포인트 사용 |
| `eventAlert` | `boolean` | DEFAULT true | 이벤트알림 사용 |
| `extensionFee` | `boolean` | DEFAULT true | 연장비 사용 |
| `orderScoreTable` | `jsonb` | | 발주획득점수 도표 (톤수x작업시간x단가 매트릭스) |
| `acceptDeductionTable` | `jsonb` | | 수주차감점수 도표 |
| `feeTable` | `jsonb` | | 수주수수료 도표 (톤수별 %/금액) |

---

### 3.5 MemberScoreRecord (회원 점수 기록) - GroupRanking 대체

> `lib/member-store.ts` - 회원별 점수 기록. 모임방 순위(GroupRanking)를 대체하여 scope 기반으로 전역/모임방별 점수를 통합 관리

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `id` | `string` | **PK** | 점수 기록 ID |
| `memberId` | `string` | **FK -> Member.id**, NOT NULL | 회원 ID |
| `nickname` | `string` | NOT NULL | 닉네임 |
| `name` | `string` | NOT NULL | 실명 |
| `scope` | `string` | NOT NULL | 범위: `"global"` (장비고 전체) 또는 groupId (예: `"group-seed-test1"`) |
| `month` | `string` | NOT NULL | 집계 월: `"2026-01"` 형태 |
| `joinedAt` | `datetime` | NOT NULL | 모임방 가입 일시 (동점 시 가입 선착순 결정용) |
| `joinScore` | `number` | DEFAULT 20 | 가입 점수 (최초 20점) |
| `orderCount` | `number` | DEFAULT 0 | 해당 scope에서의 발주 건수 |
| `receiveCount` | `number` | DEFAULT 0 | 해당 scope에서의 수주 건수 |
| `orderScore` | `number` | DEFAULT 0 | 발주 점수 (발주 건수 기반 산출) |
| `receiveScore` | `number` | DEFAULT 0 | 수주 점수 (수주 건수 기반 산출) |
| `activityScore` | `number` | DEFAULT 0 | 활동 점수 (출석, 참여 등) |
| `adjustmentScore` | `number` | DEFAULT 0 | 관리자 조정 점수 |
| `createdAt` | `datetime` | NOT NULL | 기록 생성일시 |

**UNIQUE 제약: `(memberId, scope, month)`** - 회원+범위+월 기준 유니크

**scope 설명:**
- `"global"`: 장비고 전체 발주/수주 점수 (모임방 무관)
- `"group-xxx"`: 특정 모임방 내 점수 (모임방별 순위에 사용)

**총 점수 계산:**
```
totalScore = joinScore + orderScore + receiveScore + activityScore + adjustmentScore
```

**관련 Store 메서드:**
- `getScoreRecords(memberId, scope)` - 회원별 점수 조회
- `getScoreRecordsByMonth(scope, month)` - 월별/scope별 순위 목록
- `getAvailableMonths(scope)` - 해당 scope의 사용 가능 월 목록
- `addScoreRecord(record)` - 점수 기록 추가
- `updateScoreAdjustment(recordId, adjustment)` - 조정 점수 업데이트

---

### 3.6 GroupScoreAdjustment (점수 조정 이력)

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `id` | `string` | **PK** | 조정 ID |
| `groupId` | `string` | **FK -> Group.id**, NOT NULL | 모임방 ID |
| `targetMemberId` | `string` | **FK -> Member.id**, NOT NULL | 대상 회원 ID |
| `targetNickname` | `string` | NOT NULL | 대상 닉네임 |
| `adjustment` | `number` | NOT NULL | 조정 점수 (+/-) |
| `reason` | `string` | NOT NULL | 조정 사유 |
| `adminId` | `string` | **FK -> Member.id**, NOT NULL | 처리한 관리자 ID |
| `adminName` | `string` | NOT NULL | 관리자 이름 |
| `createdAt` | `datetime` | NOT NULL | 조정일시 |

---

### 3.7 GroupAttendance (모임방 점호 기록)

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `id` | `string` | **PK** | 점호 ID |
| `groupId` | `string` | **FK -> Group.id**, NOT NULL | 모임방 ID |
| `memberId` | `string` | **FK -> Member.id**, NOT NULL | 회원 ID |
| `date` | `date` | NOT NULL | 점호 날짜 |
| `status` | `enum` | NOT NULL | 점호 상태: `"full_day"` \| `"morning"` \| `"afternoon"` \| `"morning_standby"` \| `"afternoon_standby"` \| `"day_standby"` \| `"monthly"` \| `"off"` |
| `createdAt` | `datetime` | NOT NULL | 등록일시 |

**UNIQUE 제약: `(groupId, memberId, date)`** - 하루에 한번만 점호

---

### 3.8 GroupJoinRequest (모임방 가입 신청)

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `id` | `string` | **PK** | 신청 ID |
| `groupId` | `string` | **FK -> Group.id**, NOT NULL | 모임방 ID |
| `applicantId` | `string` | **FK -> Member.id**, NOT NULL | 신청자 회원 ID |
| `applicantName` | `string` | NOT NULL | 신청자 이름 |
| `applicantPhone` | `string` | NOT NULL | 신청자 전화번호 |
| `equipment` | `string` | NOT NULL | 보유 장비 (예: "스카이", "사다리", "스카이&사다리") |
| `tonnage` | `string` | NOT NULL | 톤수 |
| `vehicles` | `jsonb[]` | | 가입 시 지정한 차량 목록 (JoinRequestVehicle 참조) |
| `message` | `string` | | 가입 인사 메시지 |
| `status` | `enum` | NOT NULL, DEFAULT `"pending"` | 상태: `"pending"` (대기) \| `"approved"` (승인) \| `"rejected"` (거절) |
| `processedBy` | `string` | FK -> Member.id | 처리한 관리자 ID |
| `processedAt` | `datetime` | | 처리일시 |
| `createdAt` | `datetime` | NOT NULL | 신청일시 |

#### 3.8.1 JoinRequestVehicle (가입 신청 차량)

| 컬럼명 | 타입 | 설명 |
|--------|------|------|
| `vehicleId` | `string?` | 기존 장비 ID (선택) |
| `plateNumber` | `string` | 차량번호 |
| `equipmentType` | `enum` | 장비 유형: `"sky"` \| `"ladder"` |
| `equipmentLabel` | `string` | 장비 표시명 (예: `"스카이"`, `"사다리"`) |
| `tonnage` | `string` | 톤수 |

---

### 3.9 GroupMemberLocation (모임방 회원 위치)

> 8시~15시 위치 공유 기능 (실시간 갱신)

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `id` | `string` | **PK** | 위치 ID |
| `groupId` | `string` | **FK -> Group.id**, NOT NULL | 모임방 ID |
| `memberId` | `string` | **FK -> Member.id**, NOT NULL | 회원 ID |
| `nickname` | `string` | NOT NULL | 닉네임 |
| `avatar` | `string` | NOT NULL | 아바타 (닉네임 첫 글자 등) |
| `latitude` | `number` | NOT NULL | 위도 |
| `longitude` | `number` | NOT NULL | 경도 |
| `isSharing` | `boolean` | DEFAULT true | 공유 상태 |
| `lastUpdatedAt` | `datetime` | NOT NULL | 최종 갱신 시각 |

---

### 3.10 GroupOrderHistory (모임방 수발주 현황)

> 모임방 내 회원 간 수발주 거래 이력

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `id` | `string` | **PK** | 이력 ID |
| `groupId` | `string` | **FK -> Group.id**, NOT NULL | 모임방 ID |
| `orderId` | `string` | **FK -> Order.id** | 원본 발주 ID |
| `type` | `enum` | NOT NULL | 유형: `"sent"` (발주) \| `"received"` (수주) |
| `memberId` | `string` | **FK -> Member.id**, NOT NULL | 기록 주체 회원 ID |
| `partnerName` | `string` | NOT NULL | 상대방 닉네임 |
| `amount` | `number` | NOT NULL | 거래 금액 |
| `fee` | `number` | NOT NULL | 수수료 |
| `equipment` | `string` | NOT NULL | 장비 종류 |
| `tonnage` | `string` | NOT NULL | 톤수 |
| `vehicleNumber` | `string` | | 차량번호 |
| `partnerAccount` | `string` | | 상대방 계좌정보 (수주 시) |
| `date` | `date` | NOT NULL | 거래일 |

---

### 3.11 GroupEventAlert (모임방 이벤트 알림)

> 모임방 내 현장도착, 매칭완료 등 실시간 이벤트

| 컬럼명 | 타입 | 제약조건 | 설명 |
|--------|------|----------|------|
| `id` | `string` | **PK** | 알림 ID |
| `groupId` | `string` | **FK -> Group.id**, NOT NULL | 모임방 ID |
| `type` | `enum` | NOT NULL | 유형: `"arrival"` (현장도착) \| `"matched"` (매칭완료) \| `"cancelled"` (취소) |
| `title` | `string` | NOT NULL | 알림 제목 |
| `status` | `string` | NOT NULL | 상태 텍스트 |
| `statusDate` | `datetime` | NOT NULL | 상태 변경 시각 |
| `ordererName` | `string` | NOT NULL | 발주자 이름 |
| `accepterName` | `string` | NOT NULL | 수주자 이름 |
| `workDate` | `datetime` | NOT NULL | 작업일시 |
| `workDuration` | `string` | NOT NULL | 작업시간 (예: "하루", "반나절") |
| `vehicle` | `string` | NOT NULL | 차량 정보 (예: "5톤") |
| `detail` | `string` | | 상세 정보 (현장도착 사진 등) |
| `createdAt` | `datetime` | NOT NULL | 발생일시 |

---

### 3.12 엔티티 관계 요약

```
Member (1) ──── (N) GroupMember ──── (N) Group (1)
                     │
                     │  M:N 관계 (한 회원이 여러 모임방, 한 모임방에 여러 회원)
                     │  Group.members[] 배열로 직접 포함
                     │
Member (1) ──── (N) MemberScoreRecord     회원별 scope+월 기반 점수 기록 (순위 산출)
                     │
                     │  scope: "global" 또는 groupId
                     │
Group (1) ────── (1) GroupMatchingRule
Group (1) ────── (1) GroupBankInfo        (Group.bankInfo에 JSON으로 포함)
Group (1) ────── (N) GroupAnnouncement
Group (1) ────── (N) MemberScoreRecord    (scope = groupId로 필터)
Group (1) ────── (N) GroupScoreAdjustment
Group (1) ────── (N) GroupAttendance
Group (1) ────── (N) GroupJoinRequest
Group (1) ────── (N) GroupMemberLocation
Group (1) ────── (N) GroupOrderHistory
Group (1) ────── (N) GroupEventAlert
```

**기본 로고 이미지:**
모임방 개설 시 `logoType: "default"`로 선택하면 기본 제공 로고 8종 중 하나를 사용.
`logoValue`에 인덱스(0~7)를 저장하며, 각 로고 이미지는 `/images/group-logos/` 경로에 저장.

| 인덱스 | 파일명 | 설명 |
|--------|--------|------|
| 0 | `logo-01.jpg` | 파란색 화살표 로고 |
| 1 | `logo-02.jpg` | NEXT 로고 |
| 2 | `logo-03.jpg` | 불사조 로고 |
| 3 | `logo-04.jpg` | 보라/청록 연결 로고 |
| 4 | `logo-05.jpg` | RX 보라색 로고 |
| 5 | `logo-06.jpg` | 남색 방패 로고 |
| 6 | `logo-07.jpg` | EQH 육각형 로고 |
| 7 | `logo-08.jpg` | (추가 가능) |

---

## 4. 모임방 비즈니스 플로우

### 4.1 모임방 개설 플로우
```
회원이 [+] 모임방 개설 클릭
  → 모임방 이름 입력 (20자 이내)
  → 로고 선택 (기본 8종 / 텍스트 한글자 / 업로드)
  → 공개 여부 선택 (공개/비공개)
  → 운영장비 선택 (스카이/사다리/둘다)
  → 신규회원 모집 (모집중/모집종료)
  → 가입조건, 활동지역, 소개 (선택 입력)
  → [모임방 개설하기] 클릭
  → Group INSERT + GroupMember INSERT (방장, role:"leader")
  → GroupMatchingRule INSERT (기본값)
```

### 4.2 모임방 가입 플로우
```
비회원이 전체 모임방에서 [가입하기] 클릭
  → 가입 신청 팝업 (장비/톤수/가입인사 입력)
  → GroupJoinRequest INSERT (status:"pending")
  → 방장/운영자에게 알림 발송

방장/운영자가 가입승인 대기 목록에서 [승인] 클릭
  → GroupJoinRequest UPDATE (status:"approved")
  → GroupMember INSERT (role:"member")
  → Group UPDATE (memberCount += 1)
  → 신청자에게 승인 알림 발송
```

### 4.3 점호 플로우
```
회원이 점호/위치 설정 바텀시트 열기
  → 모임방별 점호 상태 선택 (하루작업/오전작업/휴무 등)
  → [일괄 전송] 또는 [개별 전송]
  → GroupAttendance UPSERT (해당 날짜 점호 기록)
  → 모임방 회원 명단에 점호 상태 반영
```

### 4.4 순위/점수 플로우
```
매칭기간 시작 시
  → GroupRanking 초기화 (이전 기간 데이터 아카이브)
  → 발주/수주 발생 시마다 점수 갱신

방장/운영자가 점수 조정
  → GroupScoreAdjustment INSERT
  → GroupRanking UPDATE (adjustmentScore += 조정값)
```

---

## 5. 인덱스 권장사항

| 테이블 | 인덱스 | 용도 |
|--------|--------|------|
| Member | `kakaoId` (UNIQUE) | 카카오 SNS ID로 회원 조회 |
| Member | `naverId` (UNIQUE) | 네이버 SNS ID로 회원 조회 |
| Member | `memberId` (UNIQUE) | 장비고 ID로 회원 조회 |
| Member | `phone` (UNIQUE) | **전화번호로 회원 통합 조회** (핵심) |
| Member | `role` | 관리자 목록 조회 |
| SnsAccount | `(provider, snsId)` (UNIQUE) | SNS 로그인 시 회원 조회 |
| SnsAccount | `memberId` | 회원의 연결된 SNS 목록 |
| Job/RegisteredOrder | `ordererId` | 내가 발주한 목록 |
| Job/RegisteredOrder | `matchingStatus` | 매칭 상태별 필터 |
| Job/RegisteredOrder | `workDate` | 작업일 기준 정렬 |
| MyOrder | `status` | 작업 상태별 필터 |
| CashTransaction | `userId, date` | 회원별 거래 내역 조회 |
| CashTransaction | `type` | 거래 유형별 필터 |
| HeldCash | `userId, status, holdType` | 회원별 활성 홀드 조회 (수주홀드/발주홀드 분리) |
| HeldCash | `orderId` | 발주별 홀드 조회 |
| HeldCash | `holdType` | 홀드 유형별 필터 (contractor / orderer) |
| Notification | `recipientId, isRead` | 안 읽은 알림 조회 |
| DepositRequest | `status` | 대기 중인 입금 요청 조회 |
| Group | `isPublic, isRecruiting` | 공개 모집중 모임방 목록 |
| Group | `leaderId` | 내가 방장인 모임방 조회 |
| GroupMember | `(groupId, memberId)` UNIQUE | 모임방별 회원 조회 |
| GroupMember | `memberId` | 내가 가입한 모임방 목록 |
| GroupMember | `groupId, role` | 모임방 관리자 목록 |
| GroupMember | `groupId, equipment, tonnage` | 장비/톤수별 회원 필터 |
| GroupAnnouncement | `groupId, isPinned, createdAt` | 공지사항 목록 (고정 우선) |
| MemberScoreRecord | `(memberId, scope, month)` UNIQUE | 회원+범위+월별 점수 조회 |
| MemberScoreRecord | `scope, month` | 모임방별/월별 순위 목록 |
| GroupAttendance | `(groupId, memberId, date)` UNIQUE | 일별 점호 기록 |
| GroupJoinRequest | `groupId, status` | 모임방별 대기 신청 목록 |
| GroupMemberLocation | `groupId, isSharing` | 위치 공유 중인 회원 |
| GroupOrderHistory | `groupId, memberId, date` | 회원별 수발주 이력 |
| GroupEventAlert | `groupId, createdAt` | 모임방 이벤트 알림 최신순 |
