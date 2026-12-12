import { api } from '../../api/client'
import type { components } from '../../api/generated/openapi'

export type AdminUsage = components['schemas']['AdminUsageResponse']

export const fetchAdminUsage = () => api<AdminUsage>('/admin/usage')
