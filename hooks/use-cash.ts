"use client"

import useSWR from "swr"
import { apiPost } from "@/lib/api/client"
import { useAuthStore } from "@/lib/auth-store"

// ==================== Response Types ====================

interface CashBalance {
  totalCash: number
  heldCash: number
  availableCash: number
}

interface CashTransaction {
  id: string
  userId: string
  type: string
  amount: number
  balance: number
  status: string
  description: string | null
  createdAt: string
}

// ==================== Read Hooks ====================

export function useCashBalance() {
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn)
  const { data, error, isLoading, mutate } = useSWR<{ balance: CashBalance }>(
    isLoggedIn ? "/api/cash/balance" : null
  )
  return {
    balance: data?.balance ?? { totalCash: 0, heldCash: 0, availableCash: 0 },
    isLoading,
    error,
    mutate,
  }
}

export function useCashTransactions() {
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn)
  const { data, error, isLoading, mutate } = useSWR<{ transactions: CashTransaction[] }>(
    isLoggedIn ? "/api/cash/transactions" : null
  )
  return {
    transactions: data?.transactions ?? [],
    isLoading,
    error,
    mutate,
  }
}

// ==================== Mutations ====================

export function useCashActions() {
  const { mutate: mutateBalance } = useCashBalance()
  const { mutate: mutateTransactions } = useCashTransactions()

  return {
    requestDeposit: async (amount: number, description?: string) => {
      await apiPost("/api/cash/deposit-request", { amount, description })
      mutateBalance()
      mutateTransactions()
    },
    withdraw: async (amount: number) => {
      await apiPost("/api/cash/withdraw", { amount })
      mutateBalance()
      mutateTransactions()
    },
  }
}
