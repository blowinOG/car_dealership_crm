export interface VkProfileDto {
  vkId: string;
  fullName: string;
  phone: string;
}

export interface VkIncomingLeadDto {
  vkId: string;
  fullName: string;
  phone: string;
  message: string;
  vehicleVin?: string;
}

export const VK_LEAD_GATEWAY = Symbol('VK_LEAD_GATEWAY');

export interface IVkLeadGateway {
  verifyVkAuth(code: string): VkProfileDto;
  parseLeadEvent(payload: Record<string, unknown>): VkIncomingLeadDto;
  simulateIncomingLead(vehicleVin?: string): VkIncomingLeadDto;
}
