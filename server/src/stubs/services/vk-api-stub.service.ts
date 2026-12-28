import { Injectable, Logger } from '@nestjs/common';
import {
  IVkLeadGateway,
  VkIncomingLeadDto,
  VkProfileDto,
} from '../interfaces/vk-lead-gateway.interface';

@Injectable()
export class VkApiStubService implements IVkLeadGateway {
  private readonly logger = new Logger(VkApiStubService.name);

  private readonly mockProfiles: Record<string, VkProfileDto> = {
    demo_vk_code: {
      vkId: 'vk_demo_1001',
      fullName: 'Иванов Иван Сергеевич',
      phone: '+79001234567',
    },
    new_vk_code: {
      vkId: 'vk_demo_2002',
      fullName: 'Соколова Анна Викторовна',
      phone: '+79055551234',
    },
  };

  private readonly sampleNames = [
    'Алексеев Андрей Павлович',
    'Морозова Елена Сергеевна',
    'Волков Кирилл Дмитриевич',
    'Новикова Ольга Игоревна',
  ];

  verifyVkAuth(code: string): VkProfileDto {
    const clean = (code || '').trim();
    const matched = this.mockProfiles[clean];
    if (matched) {
      this.logger.log(`[VkApiStub] Авторизация VK ID для ${matched.vkId}`);
      return matched;
    }
    const suffix = clean.replace(/\W/g, '').slice(-4) || '9000';
    return {
      vkId: `vk_stub_${suffix}`,
      fullName: 'Пользователь VK ID',
      phone: `+7999000${suffix.padStart(4, '0')}`,
    };
  }

  parseLeadEvent(payload: Record<string, unknown>): VkIncomingLeadDto {
    const fullName =
      typeof payload.fullName === 'string' && payload.fullName.trim()
        ? payload.fullName.trim()
        : 'Лид из сообщества VK';
    const phone =
      typeof payload.phone === 'string' && payload.phone.trim()
        ? payload.phone.trim()
        : '+79009998877';
    const vkId =
      typeof payload.vkId === 'string' && payload.vkId.trim()
        ? payload.vkId.trim()
        : `vk_${Date.now()}`;
    const message =
      typeof payload.message === 'string' && payload.message.trim()
        ? payload.message.trim()
        : 'Здравствуйте! Интересует покупка автомобиля из каталога.';
    const vehicleVin =
      typeof payload.vehicleVin === 'string' && payload.vehicleVin.trim().length === 17
        ? payload.vehicleVin.trim().toUpperCase()
        : undefined;

    return { vkId, fullName, phone, message, vehicleVin };
  }

  simulateIncomingLead(vehicleVin?: string): VkIncomingLeadDto {
    const idx = Math.floor(Math.random() * this.sampleNames.length);
    const randDigits = String(Math.floor(1000 + Math.random() * 9000));
    const lead: VkIncomingLeadDto = {
      vkId: `vk_sim_${randDigits}`,
      fullName: this.sampleNames[idx],
      phone: `+7912555${randDigits}`,
      message: 'Добрый день! Хочу записаться на тест-драйв и узнать условия брони.',
      vehicleVin: vehicleVin || 'Z94K241BBNR098765',
    };
    this.logger.log(`[VkApiStub] Смоделирован входящий лид из VK: ${lead.fullName} (${lead.phone})`);
    return lead;
  }
}
