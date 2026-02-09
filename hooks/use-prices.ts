"use client"

import useSWR from "swr"
import { apiPost } from "@/lib/api/client"

// ==================== Response Types ====================

interface SkyPriceRow {
  id: string
  equipment: string
  lengths: number[]
  basic: number
  halfDay: number
  hour5: number
  fullDay: number
  extraHour: number
  monthly: number
  gradeBasicMaxOld: number
  gradeBasicMaxMid: number
  gradeHalfdayMaxOld: number
  gradeHalfdayMaxMid: number
  gradeHour5MaxOld: number
  gradeHour5MaxMid: number
  gradeFulldayMaxOld: number
  gradeFulldayMaxMid: number
  sortOrder: number
}

interface LadderPriceRow {
  id: string
  floor: string
  floorMin: number
  floorMax: number
  height: number | null
  onsiteHour1: number
  onsiteHour4: number
  onsiteHour8: number
  onsiteExtraHour: number
  moving1Ton: number
  moving2_5Ton: number
  moving3_5Ton: number
  moving5Ton: number
  moving8Ton: number
  moving11Ton: number
  moving15Ton: number
  moving18Ton: number
  moving20Ton: number
  sortOrder: number
}

// ==================== Read Hooks ====================

export function useSkyPrices() {
  const { data, error, isLoading } = useSWR<{ prices: SkyPriceRow[] }>(
    "/api/prices/sky",
    { revalidateIfStale: false }
  )
  return {
    skyPrices: data?.prices ?? [],
    isLoading,
    error,
  }
}

export function useLadderPrices() {
  const { data, error, isLoading } = useSWR<{ prices: LadderPriceRow[] }>(
    "/api/prices/ladder",
    { revalidateIfStale: false }
  )
  return {
    ladderPrices: data?.prices ?? [],
    isLoading,
    error,
  }
}

// ==================== Mutation Functions ====================

export async function calculatePrice(params: {
  equipmentType: "sky" | "ladder"
  equipment?: string
  length?: number
  duration?: string
  floor?: number
  subType?: string
  tonnage?: string
}) {
  return apiPost<{ price: { basePrice: number; totalPrice: number } }>("/api/prices/calculate", params)
}

export async function determineGrade(params: {
  equipment: string
  duration: string
  price: number
}) {
  return apiPost<{ grade: string }>("/api/prices/grade", params)
}

export async function calculateFee(params: {
  type: "public" | "group"
  totalPrice: number
  equipmentType: "sky" | "ladder"
  priceTier?: string
  skyWorkType?: string
  ladderSubType?: string
  groupFeeRate?: number
}) {
  return apiPost<{ fee: { totalFee: number; breakdown: Record<string, number> } }>("/api/prices/fee", params)
}
