"use client"

import { create } from "zustand"
import { persist } from "zustand/middleware"

export interface Vehicle {
  id: string
  ownerId: string // 로그인한 유저 ID
  plateNumber: string
  verified: boolean
  equipmentType: "고소작업차" | "사다리차"
  tonnage: string
  // 고소작업차
  maxBoomLength?: string
  skyType?: "직진" | "굴절"
  // 사다리차
  maxFloor?: string
  ladderWorkType?: "이삿짐" | "현장" | "둘다"
  canLoadUnload?: boolean
  // 공통 선택
  maxHeight?: string
  manufacturer?: string
  garage?: string
  year?: number
  options?: string[]
  photos?: string[]
  createdAt: string
}

interface VehicleStore {
  vehicles: Vehicle[]
  addVehicle: (vehicle: Omit<Vehicle, "id" | "createdAt">) => string
  removeVehicle: (vehicleId: string) => void
  updateVehicle: (vehicleId: string, updates: Partial<Vehicle>) => void
  getVehiclesByOwner: (ownerId: string) => Vehicle[]
  getVehicleById: (vehicleId: string) => Vehicle | undefined
}

// 김철형(user-001)의 시드 차량 데이터 (5대: 스카이 3 + 사다리 2)
const seedVehicles: Vehicle[] = [
  {
    id: "veh-seed-001",
    ownerId: "user-001",
    plateNumber: "서울78라1234",
    verified: true,
    equipmentType: "고소작업차",
    tonnage: "1톤",
    maxBoomLength: "27m",
    skyType: "직진",
    manufacturer: "한국특장",
    garage: "서울 강남",
    year: 2021,
    options: [],
    photos: [],
    createdAt: "2024-06-20T09:00:00.000Z",
  },
  {
    id: "veh-seed-002",
    ownerId: "user-001",
    plateNumber: "서울90마5678",
    verified: true,
    equipmentType: "고소작업차",
    tonnage: "2톤",
    maxBoomLength: "35m",
    skyType: "굴절",
    manufacturer: "진성특장",
    garage: "서울 강남",
    year: 2023,
    options: [],
    photos: [],
    createdAt: "2024-09-15T10:00:00.000Z",
  },
  {
    id: "veh-seed-003",
    ownerId: "user-001",
    plateNumber: "13나2345",
    verified: true,
    equipmentType: "고소작업차",
    tonnage: "3.5톤",
    maxBoomLength: "45m",
    skyType: "직진",
    manufacturer: "한국특장",
    garage: "서울 강남",
    year: 2022,
    options: [],
    photos: [],
    createdAt: "2024-10-10T09:00:00.000Z",
  },
  {
    id: "veh-seed-004",
    ownerId: "user-001",
    plateNumber: "12나3452",
    verified: true,
    equipmentType: "사다리차",
    tonnage: "1.4톤",
    maxFloor: "14층",
    ladderWorkType: "둘다",
    manufacturer: "삼성특장",
    garage: "서울 강남",
    year: 2020,
    options: [],
    photos: [],
    createdAt: "2024-11-05T09:00:00.000Z",
  },
  {
    id: "veh-seed-005",
    ownerId: "user-001",
    plateNumber: "31아2434",
    verified: true,
    equipmentType: "사다리차",
    tonnage: "1.4톤",
    maxFloor: "14층",
    ladderWorkType: "현장",
    manufacturer: "동양특장",
    garage: "서울 강남",
    year: 2021,
    options: [],
    photos: [],
    createdAt: "2024-12-01T09:00:00.000Z",
  },
]

export const useVehicleStore = create<VehicleStore>()(persist((set, get) => ({
  vehicles: seedVehicles,

  addVehicle: (vehicleData) => {
    const id = `veh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    const vehicle: Vehicle = {
      ...vehicleData,
      id,
      createdAt: new Date().toISOString(),
    }
    set((state) => ({
      vehicles: [...state.vehicles, vehicle],
    }))
    return id
  },

  removeVehicle: (vehicleId) => {
    set((state) => ({
      vehicles: state.vehicles.filter((v) => v.id !== vehicleId),
    }))
  },

  updateVehicle: (vehicleId, updates) => {
    set((state) => ({
      vehicles: state.vehicles.map((v) =>
        v.id === vehicleId ? { ...v, ...updates } : v
      ),
    }))
  },

  getVehiclesByOwner: (ownerId) => {
    return get().vehicles.filter((v) => v.ownerId === ownerId)
  },

  getVehicleById: (vehicleId) => {
    return get().vehicles.find((v) => v.id === vehicleId)
  },
}),
{
  name: "vehicle-store",
  version: 3,
  migrate: (persistedState: unknown, version: number) => {
    const state = persistedState as Record<string, unknown>
    if (version < 3) {
      // v3: 시드 차량 5대로 확장 (스카이 3 + 사다리 2)
      state.vehicles = seedVehicles
    }
    return state
  },
},
))
