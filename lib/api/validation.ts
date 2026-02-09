import { z } from "zod"

// ==================== Auth ====================

export const oauthLoginSchema = z.object({
  code: z.string().min(1),
  redirectUri: z.string().url(),
})

// ==================== Prices ====================

export const calculatePriceSchema = z.object({
  equipmentType: z.enum(["sky", "ladder"]),
  // Sky fields
  equipment: z.string().optional(),
  length: z.number().optional(),
  workDuration: z.string().optional(),
  arrivalTime: z.string().optional(),
  // Ladder onsite fields
  floor: z.number().optional(),
  // Ladder moving fields
  tonnage: z.string().optional(),
  isLoadAndUnload: z.boolean().optional(),
})

export const gradeSchema = z.object({
  equipment: z.string(),
  length: z.number(),
  hours: z.number(),
  priceInWon: z.number(),
  arrivalTime: z.string().optional(),
})

export const feeSchema = z.object({
  amountInWon: z.number().positive(),
  equipmentType: z.enum(["sky", "ladder"]),
  // Public fee
  equipment: z.string().optional(),
  length: z.number().optional(),
  hours: z.number().optional(),
  arrivalTime: z.string().optional(),
  workType: z.enum(["onsite", "moving"]).optional(),
  // Group fee
  groupId: z.string().optional(),
})

// ==================== Orders ====================

export const createOrderSchema = z.object({
  equipmentType: z.enum(["sky", "ladder"]),
  equipmentSubType: z.enum(["moving", "site"]).optional(),
  tonnage: z.string(),
  length: z.string().optional(),
  workFloors: z.string().optional(),
  equipmentOptions: z.array(z.string()).optional(),
  workDate: z.string(),
  workDay: z.string().optional(),
  arrivalTime: z.string(),
  workDuration: z.string(),
  workContent: z.string().optional(),
  location: z.string(),
  district: z.string().optional(),
  price: z.number().int().positive(),
  priceTier: z.string(),
  paymentType: z.string(),
  fee: z.number().optional(),
  contactPhone: z.string().optional(),
  ordererPhone: z.string().optional(),
  sitePhone: z.string().optional(),
  notes: z.string().optional(),
  dispatchType: z.string(),
  orderType: z.string().optional(),
  isDesignated: z.boolean().optional(),
  designatedTo: z.string().optional(),
  designatedUser: z.string().optional(),
  groupId: z.string().optional(),
  groupName: z.string().optional(),
  isGroupOrder: z.boolean().optional(),
  acceptDeadline: z.number().optional(),
})

export const updateOrderSchema = createOrderSchema.partial()

export const matchSchema = z.object({
  contractorName: z.string().optional(),
})

export const cancelSchema = z.object({
  type: z.enum(["direct", "request"]),
})

export const respondSchema = z.object({
  response: z.enum(["approve", "reject", "auto_reorder"]),
})

export const forwardAllianceSchema = z.object({
  targetGroupId: z.string(),
  targetGroupName: z.string(),
})

// ==================== Work Days ====================

export const addWorkDaySchema = z.object({
  unitPrice: z.number().int().positive(),
  nightExtension: z.number().int().optional(),
  date: z.string().optional(),
  workContent: z.string().optional(),
})

export const updateWorkDaySchema = z.object({
  workContent: z.string().optional(),
  workTime: z.string().optional(),
  unitPrice: z.number().optional(),
  nightExtension: z.number().optional(),
  date: z.string().optional(),
  status: z.string().optional(),
  workRecord: z.string().optional(),
})

export const confirmationSchema = z.object({
  signatureImage: z.string(),
  companyName: z.string(),
  phone: z.string(),
})

export const photosSchema = z.object({
  photos: z.array(
    z.object({
      type: z.enum(["arrival", "work"]),
      url: z.string(),
    })
  ),
})

// ==================== Groups ====================

export const createGroupSchema = z.object({
  name: z.string().min(1).max(50),
  logoType: z.string(),
  logoValue: z.string(),
  isPublic: z.boolean().optional(),
  equipment: z.enum(["sky", "ladder", "both"]),
  isRecruiting: z.boolean().optional(),
  joinCondition: z.string().optional(),
  region: z.string().optional(),
  description: z.string().optional(),
  joinFee: z.string().optional(),
  monthlyFee: z.string().optional(),
})

export const updateGroupSchema = createGroupSchema.partial()

export const addGroupMemberSchema = z.object({
  memberId: z.string(),
  nickname: z.string(),
  name: z.string(),
  role: z.enum(["leader", "manager", "member"]).optional(),
  equipment: z.string(),
  tonnage: z.string(),
  garage: z.string().optional(),
  phone: z.string().optional(),
})

export const updateGroupMemberSchema = z.object({
  role: z.enum(["leader", "manager", "member"]).optional(),
  nickname: z.string().optional(),
  attendanceStatus: z.string().optional(),
  isLocationSharing: z.boolean().optional(),
})

export const joinRequestSchema = z.object({
  applicantName: z.string(),
  applicantPhone: z.string(),
  equipment: z.string(),
  tonnage: z.string(),
  vehicles: z.array(z.object({
    plateNumber: z.string(),
    equipmentType: z.string(),
    equipmentLabel: z.string(),
    tonnage: z.string(),
  })).optional(),
  message: z.string().optional(),
})

export const processJoinRequestSchema = z.object({
  action: z.enum(["approve", "reject"]),
})

export const updateMatchingRulesSchema = z.object({
  matchingMethod: z.string().optional(),
  matchingPeriod: z.string().optional(),
  customPeriodDays: z.number().optional(),
  priorityRecoveryDays: z.number().optional(),
  matchingTimeNormal: z.number().optional(),
  matchingTimeUrgent: z.number().optional(),
  designatedDispatch: z.boolean().optional(),
  middlePriceAllowed: z.boolean().optional(),
  oldPriceAllowed: z.boolean().optional(),
  multiVehicleLimit: z.number().optional(),
  useCashPoint: z.boolean().optional(),
  feeTable: z.object({
    ratePercent: z.number().optional(),
    fixedAmount: z.number().optional(),
  }).optional(),
})

export const createAnnouncementSchema = z.object({
  title: z.string().min(1),
  content: z.string().optional(),
  isPinned: z.boolean().optional(),
})

export const updateAnnouncementSchema = createAnnouncementSchema.partial()

export const attendanceSchema = z.object({
  status: z.enum(["full_day", "morning", "afternoon"]),
})

// ==================== Cash ====================

export const depositRequestSchema = z.object({
  amount: z.number().int().positive(),
  description: z.string().optional(),
})

export const withdrawSchema = z.object({
  amount: z.number().int().positive(),
})

export const groupFeeSchema = z.object({
  amountInWon: z.number().positive(),
})
