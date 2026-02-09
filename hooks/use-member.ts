"use client"

import useSWR from "swr"
import { useAuthStore } from "@/lib/auth-store"

// ==================== Response Types ====================

interface MemberProfile {
  id: string
  memberId: string
  name: string
  phone: string
  email: string | null
  provider: string
  role: string
  profileImage: string | null
  isPremiumMember: boolean
  business: {
    companyName: string
    registrationNumber: string
    representative: string
    address: string
  } | null
  bankAccount: {
    bankName: string
    accountNumber: string
    accountHolder: string
  } | null
}

// ==================== Hook ====================

export function useCurrentMember() {
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn)
  const { data, error, isLoading, mutate } = useSWR<{ user: MemberProfile }>(
    isLoggedIn ? "/api/auth/me" : null
  )
  return {
    member: data?.user ?? null,
    business: data?.user?.business ?? null,
    bankAccount: data?.user?.bankAccount ?? null,
    isLoading,
    error,
    mutate,
  }
}
