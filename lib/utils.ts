import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * 날짜 포맷팅 유틸리티
 */
export function formatDate(date: Date | string, format: 'short' | 'long' | 'iso' = 'short'): string {
  const d = typeof date === 'string' ? new Date(date) : date
  
  if (format === 'iso') {
    return d.toISOString().split('T')[0]
  }
  
  if (format === 'long') {
    return d.toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'short'
    })
  }
  
  // short format: MM/DD(요일)
  const month = d.getMonth() + 1
  const day = d.getDate()
  const weekday = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()]
  return `${month}/${day}(${weekday})`
}

/**
 * 금액 포맷팅 (천 단위 콤마)
 */
export function formatCurrency(amount: number, unit: 'won' | 'man' = 'won'): string {
  if (unit === 'man') {
    return `${amount.toLocaleString()}만원`
  }
  return `${amount.toLocaleString()}원`
}

/**
 * 원 단위 금액을 만원 단위로 변환하여 표시
 * @param amountInWon 원 단위 금액
 * @returns "XX만원" 또는 "XX.X만원" 형식의 문자열
 */
export function formatWonToMan(amountInWon: number): string {
  const amountInMan = amountInWon / 10000
  // 정수면 정수로, 소수점 있으면 소수점 첫째자리까지
  if (Number.isInteger(amountInMan)) {
    return `${amountInMan.toLocaleString()}만원`
  }
  return `${amountInMan.toLocaleString(undefined, { maximumFractionDigits: 1 })}만원`
}

/**
 * ID 생성 유틸리티
 */
export function generateId(prefix: string = 'id'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
}

/**
 * 현재 시간 ISO 문자열
 */
export function getCurrentDateTime(): string {
  return new Date().toISOString()
}
