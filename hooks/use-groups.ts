"use client"

import useSWR from "swr"
import { apiPost, apiPut, apiDelete } from "@/lib/api/client"
import { useAuthStore } from "@/lib/auth-store"

// ==================== Types ====================

interface Group {
  id: string
  name: string
  logoType: string | null
  logoValue: string | null
  description: string | null
  isPublic: boolean
  isRecruiting: boolean
  equipment: string | null
  leaderId: string
  leaderName: string
  memberCount: number
  maxMembers: number
  createdAt: string
}

interface GroupMember {
  id: string
  groupId: string
  memberId: string
  memberName: string
  role: string
  equipment: string | null
  tonnage: string | null
  boomLength: number | null
  status: string
  joinedAt: string
}

interface GroupAnnouncement {
  id: string
  groupId: string
  authorId: string
  authorName: string
  title: string
  content: string
  isPinned: boolean
  createdAt: string
}

interface GroupJoinRequest {
  id: string
  groupId: string
  memberId: string
  memberName: string
  phone: string
  status: string
  message: string | null
  createdAt: string
}

interface GroupMatchingRule {
  id: string
  groupId: string
  rankingCriteria: string | null
  useAttendance: boolean
  useLocation: boolean
  matchingTimeoutMinutes: number
  feeRate: number | null
}

// ==================== Read Hooks ====================

export function usePublicGroups(recruiting?: boolean) {
  const query = recruiting ? "?recruiting=true" : ""
  const { data, error, isLoading, mutate } = useSWR<{ groups: Group[] }>(
    `/api/groups${query}`
  )
  return {
    groups: data?.groups ?? [],
    isLoading,
    error,
    mutate,
  }
}

export function useMyGroups() {
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn)
  const { data, error, isLoading, mutate } = useSWR<{ groups: Group[] }>(
    isLoggedIn ? "/api/groups/my" : null
  )
  return {
    groups: data?.groups ?? [],
    isLoading,
    error,
    mutate,
  }
}

export function useGroupDetail(groupId: string | null) {
  const { data, error, isLoading, mutate } = useSWR<{ group: Group }>(
    groupId ? `/api/groups/${groupId}` : null
  )
  return {
    group: data?.group ?? null,
    isLoading,
    error,
    mutate,
  }
}

export function useGroupMembers(groupId: string | null) {
  const { data, error, isLoading, mutate } = useSWR<{ members: GroupMember[] }>(
    groupId ? `/api/groups/${groupId}/members` : null
  )
  return {
    members: data?.members ?? [],
    isLoading,
    error,
    mutate,
  }
}

export function useGroupAnnouncements(groupId: string | null) {
  const { data, error, isLoading, mutate } = useSWR<{ announcements: GroupAnnouncement[] }>(
    groupId ? `/api/groups/${groupId}/announcements` : null
  )
  return {
    announcements: data?.announcements ?? [],
    isLoading,
    error,
    mutate,
  }
}

export function useGroupJoinRequests(groupId: string | null) {
  const { data, error, isLoading, mutate } = useSWR<{ joinRequests: GroupJoinRequest[] }>(
    groupId ? `/api/groups/${groupId}/join-requests` : null
  )
  return {
    joinRequests: data?.joinRequests ?? [],
    isLoading,
    error,
    mutate,
  }
}

export function useGroupMatchingRules(groupId: string | null) {
  const { data, error, isLoading, mutate } = useSWR<{ matchingRules: GroupMatchingRule }>(
    groupId ? `/api/groups/${groupId}/matching-rules` : null
  )
  return {
    matchingRules: data?.matchingRules ?? null,
    isLoading,
    error,
    mutate,
  }
}

// ==================== Mutation Hook ====================

export function useGroupActions() {
  const { mutate: mutatePublicGroups } = usePublicGroups()
  const { mutate: mutateMyGroups } = useMyGroups()

  return {
    createGroup: async (data: Record<string, unknown>) => {
      const result = await apiPost<{ group: Group }>("/api/groups", data)
      mutatePublicGroups()
      mutateMyGroups()
      return result.group
    },

    updateGroup: async (groupId: string, data: Record<string, unknown>) => {
      const result = await apiPut<{ group: Group }>(`/api/groups/${groupId}`, data)
      mutatePublicGroups()
      mutateMyGroups()
      return result.group
    },

    deleteGroup: async (groupId: string) => {
      await apiDelete(`/api/groups/${groupId}`)
      mutatePublicGroups()
      mutateMyGroups()
    },

    // Members
    addMember: async (groupId: string, data: Record<string, unknown>) => {
      await apiPost(`/api/groups/${groupId}/members`, data)
      mutateMyGroups()
    },

    updateMember: async (groupId: string, memberId: string, data: Record<string, unknown>) => {
      await apiPut(`/api/groups/${groupId}/members/${memberId}`, data)
    },

    removeMember: async (groupId: string, memberId: string) => {
      await apiDelete(`/api/groups/${groupId}/members/${memberId}`)
      mutateMyGroups()
    },

    // Join requests
    submitJoinRequest: async (groupId: string, data: Record<string, unknown>) => {
      await apiPost(`/api/groups/${groupId}/join-requests`, data)
    },

    processJoinRequest: async (groupId: string, requestId: string, action: "approve" | "reject") => {
      await apiPut(`/api/groups/${groupId}/join-requests/${requestId}`, { action })
      mutateMyGroups()
    },

    // Matching rules
    updateMatchingRules: async (groupId: string, data: Record<string, unknown>) => {
      await apiPut(`/api/groups/${groupId}/matching-rules`, data)
    },

    // Announcements
    createAnnouncement: async (groupId: string, data: Record<string, unknown>) => {
      await apiPost(`/api/groups/${groupId}/announcements`, data)
    },

    updateAnnouncement: async (groupId: string, announcementId: string, data: Record<string, unknown>) => {
      await apiPut(`/api/groups/${groupId}/announcements/${announcementId}`, data)
    },

    deleteAnnouncement: async (groupId: string, announcementId: string) => {
      await apiDelete(`/api/groups/${groupId}/announcements/${announcementId}`)
    },

    // Attendance
    updateAttendance: async (groupId: string, status: string) => {
      await apiPost(`/api/groups/${groupId}/attendance`, { status })
    },

    // Fee calculation
    calculateGroupFee: async (groupId: string, amount: number) => {
      return apiPost<{ fee: number }>(`/api/groups/${groupId}/fee`, { amount })
    },
  }
}
