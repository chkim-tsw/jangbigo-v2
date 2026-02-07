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

export const useVehicleStore = create<VehicleStore>()(persist((set, get) => ({
  vehicles: [],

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
  version: 1,
},
))
